'use client';
// /admin/challenges/winners?id=<challenge> (HQ): announce a challenge's winners.
// The top agents by points are suggested; HQ sets how many, reorders or swaps them, adds a message and
// makes a winner poster. Agents then see a "Winners announced" card on their Challenges page.
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import PosterEditor from '@/components/challenge/PosterEditor';
import Modal from '@/components/Modal';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { fmtDate } from '@/lib/dates';
import { useOrg } from '@/lib/org';
import { removePhoto, savePhotoData } from '@/lib/photos';
import { DEFAULT_TPL, cleanSpec, finalText, posterImages, posterKey } from '@/lib/poster';
import { useDirectory } from '@/lib/profile';
import { announceWinners, removeAnnouncement, standings, useChallenges, usePoints, winnersFromReward } from '@/lib/challenges';

const BACK = '/admin/challenges';
const MAXW = 20;
const failMsg = (e) => (e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message);
const ORD = ['1st', '2nd', '3rd'];
const ordinal = (n) => ORD[n - 1] || n + 'th';

function Winners({ c, org, me, people, board, toast }) {
  const router = useRouter();
  const ann = c.announce || null;
  const suggest = (n) => board.slice(0, n).map((r) => r.email);
  const firstCount = c.winners && c.winners.length ? c.winners.length : Math.max(1, Math.min(winnersFromReward(c.reward), board.length || 1));
  const [picks, setPicks] = useState(c.winners && c.winners.length ? c.winners.map((w) => w.email) : (() => { const s = suggest(firstCount); while (s.length < firstCount) s.push(''); return s; })());
  const [note, setNote] = useState(ann ? ann.note || '' : '');
  const [mode, setMode] = useState(ann ? (ann.posterSpec ? 'tpl' : ann.poster ? 'own' : 'none') : 'tpl');
  const [spec, setSpec] = useState(ann && ann.posterSpec ? { ...ann.posterSpec, kind: 'winners' } : { kind: 'winners', tpl: (c.posterSpec && c.posterSpec.tpl) || DEFAULT_TPL });
  const [own, setOwnRaw] = useState(ann && !ann.posterSpec ? ann.poster || '' : '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [leave, setLeave] = useState(null);
  const [del, setDel] = useState(false);
  const fresh = useRef([]);
  const done = useRef(false);
  const snap = () => JSON.stringify({ picks, note, mode, spec: cleanSpec(spec, 'winners'), own });
  const start = useRef(null);
  if (start.current === null) start.current = snap();
  const changed = snap() !== start.current;
  const setOwn = (id) => { if (id) fresh.current.push(id); setOwnRaw(id); };
  const track = (id) => { fresh.current.push(id); };
  const dropFresh = (...keep) => fresh.current.forEach((id) => { if (!keep.includes(id)) removePhoto(id); });

  // Everyone who can be picked: agents with points first (best first), then the other agents and leaders.
  const byEmail = useMemo(() => new Map((people || []).map((p) => [p.email, p])), [people]);
  const options = useMemo(() => {
    const seen = new Set(board.map((r) => r.email));
    const rest = (people || []).filter((p) => p.role !== 'hq' && !seen.has(p.email)).map((p) => ({ email: p.email, name: p.name || p.email, team: p.team || '', pts: 0 }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return [...board, ...rest];
  }, [board, people]);
  const info = (email) => { const o = options.find((x) => x.email === email); const p = byEmail.get(email); return o ? { ...o, pic: p ? p.pic || '' : '' } : null; };
  const chosen = picks.filter(Boolean).map(info).filter(Boolean);

  const setCount = (n) => {
    n = Math.max(1, Math.min(MAXW, Math.round(+n || 1)));
    if (n <= picks.length) { setPicks(picks.slice(0, n)); return; }
    const next = [...picks];
    for (const r of board) { if (next.length >= n) break; if (!next.includes(r.email)) next.push(r.email); }
    while (next.length < n) next.push('');
    setPicks(next);
  };
  const setAt = (i, email) => setPicks(picks.map((e, j) => (j === i ? email : e === email && email ? picks[i] : e)));
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= picks.length) return; const n = [...picks]; [n[i], n[j]] = [n[j], n[i]]; setPicks(n); };

  const announce = async () => {
    if (!chosen.length) { setErr('Pick at least one winner.'); return; }
    if (picks.some((e) => !e)) { setErr('Some places are empty. Pick an agent for each place, or lower "How many winners".'); return; }
    setBusy(true); setErr(''); done.current = true;
    try {
      const winners = chosen.map((w) => ({ email: w.email, name: w.name, team: w.team || '', pts: w.pts || 0 }));
      const faces = chosen.map((w) => ({ name: w.name, team: w.team || '', pic: w.pic || '' }));
      let poster = '', key = '';
      const posterSpec = mode === 'tpl' ? cleanSpec(spec, 'winners') : null;
      if (mode === 'tpl') {
        const text = finalText(posterSpec, c, faces);
        key = posterKey(posterSpec, text, faces);
        if (ann && ann.poster && ann.key === key) poster = ann.poster;
        else { const im = await posterImages({ ...posterSpec, winners: faces }, text, org && org.posterTpls); poster = await savePhotoData(im.full, im.thumb, me.name); }
      } else if (mode === 'own') poster = own;
      await announceWinners(c, winners, { at: ann && ann.at ? ann.at : Date.now(), upd: Date.now(), by: me.email, note: note.trim(), poster, posterSpec, key });
      if (ann && ann.poster && ann.poster !== poster) removePhoto(ann.poster);
      dropFresh(poster, posterSpec && posterSpec.pic);
      toast(ann ? 'Winners announcement updated.' : `Winners announced. Agents see them on their Challenges page.`);
      router.push(BACK);
    } catch (e) { done.current = false; setErr(failMsg(e)); setBusy(false); }
  };
  const remove = async () => {
    setDel(false); setBusy(true); done.current = true;
    try {
      await removeAnnouncement(c);
      if (ann && ann.poster) removePhoto(ann.poster);
      dropFresh();
      toast('Announcement removed. Agents no longer see it.');
      router.push(BACK);
    } catch (e) { done.current = false; setErr(failMsg(e)); setBusy(false); }
  };

  // Leaving with changes asks first.
  const latest = useRef(false);
  latest.current = changed;
  useEffect(() => {
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.target === '_blank' || a.origin !== window.location.origin || a.pathname === window.location.pathname) return;
      if (!done.current && latest.current) { e.preventDefault(); e.stopPropagation(); setLeave(a.pathname + a.search); }
    };
    const onUnload = (e) => { if (!done.current && latest.current) { e.preventDefault(); e.returnValue = ''; } };
    document.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onUnload);
    return () => { document.removeEventListener('click', onClick, true); window.removeEventListener('beforeunload', onUnload); };
  }, []);
  const cancel = () => { if (changed) setLeave(BACK); else { done.current = true; dropFresh(); router.push(BACK); } };
  const goAnyway = () => { done.current = true; dropFresh(); const to = leave; setLeave(null); router.push(to); };

  return (
    <div className="cbpage">
      <div className="cbtop">
        <Link href={BACK} className="btn sm ghost" id="wBack">‹ All challenges</Link>
        <h2>Announce winners</h2>
        <span className="chip gold">{c.name}</span>
        {ann && <span className="chip good">Announced {fmtDate(new Date(ann.at).toISOString().slice(0, 10))}</span>}
      </div>
      <div className="cbgrid">
        <div className="cbmain">
          <div className="card" id="wBox">
            <div className="hd" style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <h3>Winners</h3>
              <label className="wcount" htmlFor="wCount">How many winners<input id="wCount" type="number" min="1" max={MAXW} value={picks.length} onChange={(e) => setCount(e.target.value)} /></label>
            </div>
            <p className="small muted" style={{ margin: '0 0 10px' }}>Suggested from the challenge points{board.length ? '' : ' (nobody has points yet, so pick the winners yourself)'}. Change any place, or move people up and down.</p>
            <ol className="list-reset wlist" id="wList">
              {picks.map((email, i) => {
                const w = email ? info(email) : null;
                return (
                  <li key={i} className="wrow" data-place={i + 1}>
                    <span className={'wplace' + (i < 3 ? ' p' + (i + 1) : '')}>{ordinal(i + 1)}</span>
                    <select aria-label={ordinal(i + 1) + ' place'} data-wsel={i} value={email} onChange={(e) => setAt(i, e.target.value)}>
                      <option value="">Choose an agent…</option>
                      {options.map((o) => <option key={o.email} value={o.email}>{o.name}{o.team ? ' · ' + o.team : ''}{o.pts ? ' · ' + o.pts + ' pts' : ''}</option>)}
                    </select>
                    <span className="small muted wpts num">{w && w.pts ? w.pts + ' pts' : ''}</span>
                    <span className="wmove">
                      <button type="button" className="btn sm ghost" aria-label="Move up" disabled={i === 0} data-wup={i} onClick={() => move(i, -1)}>↑</button>
                      <button type="button" className="btn sm ghost" aria-label="Move down" disabled={i === picks.length - 1} data-wdown={i} onClick={() => move(i, 1)}>↓</button>
                    </span>
                  </li>
                );
              })}
            </ol>
            {board.length > 0 && <button type="button" className="btn sm" id="wSuggest" style={{ marginTop: 10 }} onClick={() => { const s = suggest(picks.length); while (s.length < picks.length) s.push(''); setPicks(s); }}>Use the top {picks.length} by points again</button>}
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 10 }}>Message to agents</h3>
            <textarea id="wNote" rows={4} maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Congratulations to our winners! Prizes will be given at the Monday meeting." className="wnote" />
            <p className="small muted" style={{ margin: '8px 0 0' }}>Optional. Shown with the winners on every agent&apos;s Challenges page.</p>
          </div>
        </div>
        <div className="cbside">
          <PosterEditor form={c} kinds={['winners']} winners={chosen} track={track} mode={mode} setMode={setMode} spec={spec} setSpec={setSpec} own={own} setOwn={setOwn} mine={org && org.posterTpls} me={me} toast={toast} busy={busy} />
        </div>
      </div>
      <div className="cbbar">
        <p className="small" id="cErr" style={{ margin: 0, color: 'var(--bad)', flex: 1 }}>{err}</p>
        <button type="button" className="btn" id="wCancel" disabled={busy} onClick={cancel}>Cancel</button>
        {ann && <button type="button" className="btn ghost" id="wDel" disabled={busy} onClick={() => setDel(true)} style={{ color: 'var(--bad)' }}>Remove announcement</button>}
        <button type="button" className="btn primary" id="wGo" disabled={busy} onClick={announce}>{busy ? 'Saving…' : ann ? 'Update announcement' : 'Announce to agents'}</button>
      </div>
      <Modal open={!!leave} onClose={() => setLeave(null)} label="Leave without saving">
        <h3>Leave without saving?</h3>
        <p style={{ margin: 0 }}>Your changes to the winners announcement will be lost.</p>
        <div className="row"><button type="button" className="btn" data-close id="lvStay">Stay</button><button type="button" className="btn danger" id="lvGo" onClick={goAnyway}>Leave without saving</button></div>
      </Modal>
      <Modal open={del} onClose={() => setDel(false)} label="Remove announcement">
        <h3>Remove the announcement?</h3>
        <p style={{ margin: 0 }}>Agents will no longer see the winners of {c.name}. You can announce again later.</p>
        <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn danger" id="wDelOk" onClick={remove}>Remove</button></div>
      </Modal>
    </div>
  );
}

export default function Page() {
  const { user } = useAuth();
  const toast = useToast();
  const list = useChallenges();
  const org = useOrg();
  const points = usePoints();
  const people = useDirectory();
  const [id, setId] = useState(undefined);
  useEffect(() => { setId(new URLSearchParams(window.location.search).get('id')); }, []);
  const frozen = useRef(undefined);
  if (id === undefined || !list || !org || !points || !people) return <div className="card"><p className="muted" style={{ margin: 0 }}>Loading…</p></div>;
  if (frozen.current === undefined) frozen.current = list.find((x) => x.id === id) || false;
  const c = frozen.current;
  if (!c) return <div className="card"><h3>Challenge not found</h3><p className="muted">It may have been removed.</p><Link href={BACK} className="btn">‹ All challenges</Link></div>;
  return <Winners c={c} org={org} me={user} people={people} board={standings(points, c.id)} toast={toast} />;
}
