'use client';
// /admin/challenges/edit (HQ): make or change a challenge on its own page: details, tasks and poster.
//   ?id=<challenge>     edit that challenge
//   ?again=<challenge>  a fresh copy of an ended challenge ("Run again")
//   (nothing)           a new challenge
// Leaving the page without pressing a button keeps the work: a new or draft challenge is saved as a
// draft. A live challenge is never changed that way: leaving asks first.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AgentPicker from '@/components/challenge/AgentPicker';
import PosterEditor from '@/components/challenge/PosterEditor';
import Modal from '@/components/Modal';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { today } from '@/lib/dates';
import { useOrg, useUsers } from '@/lib/org';
import { removePhoto, savePhotoData } from '@/lib/photos';
import { DEFAULT_TPL, cleanSpec, finalText, posterImages, posterKey } from '@/lib/poster';
import { ST_CHIP, TRIGS, TYPE_OPTS, saveChallenge, scopeLabel, targeted, useChallenges } from '@/lib/challenges';

const BACK = '/admin/challenges';
const failMsg = (e) => (e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message);
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const dayCount = (c) => Math.max(1, Math.round((Date.parse(c.end) - Date.parse(c.start)) / 864e5));

function Builder({ c, org, me, people, toast }) {
  const router = useRouter();
  const isNew = !c || !c.id;
  const base = c || { name: '', start: today(), end: addDays(today(), 30), scope: 'All branches', reward: '', status: 'Draft', tasks: [{ t: 'Attend the kick-off meeting', type: 'venue', pts: 20 }, { t: 'Post a listing video on TikTok or Instagram', type: 'link', pts: 30 }] };
  const [f, setF] = useState({ name: base.name || '', start: base.start, end: base.end, scope: base.scope, reward: base.reward || '', status: base.status, tasks: base.tasks || [], agents: base.agents || [], must: !!base.must });
  const [who, setWho] = useState(targeted(base) ? 'some' : 'all');
  const [mode, setMode] = useState(c ? (c.posterSpec ? 'tpl' : c.poster ? 'own' : 'none') : 'tpl');
  const [spec, setSpec] = useState(c && c.posterSpec ? { kind: 'launch', ...c.posterSpec } : { kind: 'launch', tpl: DEFAULT_TPL });
  const [own, setOwnRaw] = useState(c && !c.posterSpec ? c.poster || '' : '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [leave, setLeave] = useState(null); // where to go after "Leave without saving"
  const fresh = useRef([]); // own posters uploaded on this page (removed again if not kept)
  const done = useRef(false); // saved or thrown away: nothing more to do when leaving
  const snap = () => JSON.stringify({ f, who, mode, spec: cleanSpec(spec), own });
  const start = useRef(null);
  if (start.current === null) start.current = snap();
  const startPoster = useRef(c && c.posterSpec ? posterKey(cleanSpec(c.posterSpec), finalText(cleanSpec(c.posterSpec), base)) : null);
  const setOwn = (id) => { if (id) fresh.current.push(id); setOwnRaw(id); };
  const track = (id) => { fresh.current.push(id); };
  const changed = snap() !== start.current;
  const draftable = base.status !== 'Live';
  useEffect(() => { if (err) document.getElementById('cErr')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [err]);

  const scopes = ['All branches', ...(org ? org.branches.map((b) => b + ' branch') : []), ...(org ? org.teams.map((t) => t.name) : [])];
  if (f.scope && !scopes.includes(f.scope)) scopes.push(f.scope);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setT = (i, k, v) => setF({ ...f, tasks: f.tasks.map((t, j) => (j === i ? { ...t, [k]: v } : t)) });
  const PICK = '__pick';
  const whoVal = who === 'some' ? PICK : f.scope;
  const pickWho = (v) => { if (v === PICK) { setWho('some'); setF({ ...f, scope: 'All branches' }); } else { setWho('all'); setF({ ...f, scope: v }); } };
  const whoLabel = (s) => (s === 'All branches' ? 'All agents' : scopeLabel(s) + ' only');
  const dropFresh = (...keep) => fresh.current.forEach((id) => { if (!keep.includes(id)) removePhoto(id); });

  // auto: saving because the page is being left (only the name is needed for a draft).
  const save = async (status, auto) => {
    const tasks = f.tasks.map((t) => ({ ...t, t: String(t.t || '').trim() })).filter((t) => t.t);
    const name = f.name.trim();
    if (!name) { setErr('Give the challenge a name.'); return; }
    if (!auto) {
      if (!tasks.length) { setErr('Add at least one task.'); return; }
      if (f.end < f.start) { setErr('The end date is before the start date.'); return; }
      if (who !== 'some' && !f.scope) { setErr('Choose who joins.'); return; }
      if (who === 'some' && !f.agents.length) { setErr('Pick at least one agent, or choose "All agents" in Who joins.'); return; }
    }
    setBusy(true); setErr('');
    done.current = true;
    try {
      const form = { ...f, name };
      let poster = '';
      const posterSpec = mode === 'tpl' ? cleanSpec(spec) : null;
      if (mode === 'tpl') {
        const text = finalText(posterSpec, form);
        if (base.poster && startPoster.current === posterKey(posterSpec, text)) poster = base.poster;
        else { const im = await posterImages(posterSpec, text, org && org.posterTpls); poster = await savePhotoData(im.full, im.thumb, me.name); }
      } else if (mode === 'own') poster = own;
      await saveChallenge(me, c, { ...form, scope: who === 'some' ? 'All branches' : f.scope, reward: f.reward.trim(), tasks, status, agents: who === 'some' ? f.agents : [], poster, posterSpec });
      if (base.poster && base.poster !== poster) removePhoto(base.poster);
      // (a replaced poster picture is left in place: a Run again copy may still use it)
      dropFresh(poster, posterSpec && posterSpec.pic);
      toast(status === 'Live' ? (draftable ? `${name} is live. Agents can see it now.` : `${name} saved.`) : auto ? `${name} was saved as a draft, so nothing is lost. Open it again from Challenges.` : `${name} saved as a draft.`);
      if (!auto) router.push(BACK);
    } catch (e) { done.current = false; setErr(failMsg(e)); setBusy(false); if (auto) toast('Could not save the draft: ' + failMsg(e)); }
  };

  // Leaving the page: a nameable draft saves itself; anything else asks first.
  const latest = useRef(null);
  latest.current = { changed, draftable, named: !!f.name.trim(), save };
  const mustAsk = () => { const L = latest.current; return !done.current && L.changed && !(L.draftable && L.named); };
  useEffect(() => {
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.target === '_blank' || a.origin !== window.location.origin) return;
      if (a.pathname === window.location.pathname) return;
      if (mustAsk()) { e.preventDefault(); e.stopPropagation(); setLeave(a.pathname + a.search); }
    };
    const onUnload = (e) => { const L = latest.current; if (!done.current && L.changed) { e.preventDefault(); e.returnValue = ''; } };
    document.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('beforeunload', onUnload);
      const L = latest.current;
      if (!done.current && L.changed && L.draftable && L.named) L.save('Draft', true);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const cancel = () => { if (changed) setLeave(BACK); else { done.current = true; dropFresh(''); router.push(BACK); } };
  const goAnyway = () => { done.current = true; dropFresh(''); const to = leave; setLeave(null); router.push(to); };

  return (
    <div className="cbpage">
      <div className="cbtop">
        <Link href={BACK} className="btn sm ghost" id="cBack">‹ All challenges</Link>
        <h2 id="cTitle">{isNew ? 'New challenge' : 'Edit challenge'}</h2>
        <span className={'chip ' + (ST_CHIP[base.status] || 'navy')}>{isNew ? 'New' : base.status}</span>
        <span className="small muted cbnote" id="cNote">{draftable ? 'Your work is kept as a draft if you leave this page.' : 'This challenge is live. Press Save changes to update it.'}</span>
      </div>
      <div className="cbgrid">
        <div className="cbmain">
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Details</h3>
            <div className="cbf">
              <label className="field cbname" htmlFor="cName">Challenge name<input id="cName" maxLength={80} value={f.name} onChange={set('name')} placeholder="e.g. December Listing Sprint" /></label>
              <label className="field" htmlFor="cStart">Starts<input id="cStart" type="date" value={f.start} onChange={set('start')} /></label>
              <label className="field" htmlFor="cEnd">Ends<input id="cEnd" type="date" value={f.end} onChange={set('end')} /></label>
              <label className="field" htmlFor="cScope">Who joins<select id="cScope" value={whoVal} onChange={(e) => pickWho(e.target.value)}>
                {scopes.map((x) => <option key={x} value={x}>{whoLabel(x)}</option>)}
                <option value={PICK}>Only agents I pick (by office, team or name)</option>
              </select></label>
              <label className="field" htmlFor="cMust">Optional or mandatory<select id="cMust" value={f.must ? 'm' : 'o'} onChange={(e) => setF({ ...f, must: e.target.value === 'm' })}><option value="o">Optional</option><option value="m">Mandatory</option></select></label>
              <label className="field cbreward" htmlFor="cReward">Reward<input id="cReward" maxLength={120} value={f.reward} onChange={set('reward')} placeholder="e.g. Top 10 win a Hatyai trip" /></label>
            </div>
            {who === 'some' && <div style={{ marginTop: 12 }}><AgentPicker people={people} scope="All branches" picked={f.agents} onChange={(agents) => setF({ ...f, agents })} /></div>}
            <p className="small muted" style={{ margin: '12px 0 0' }}>Everyone can see a live challenge. Only the agents in &quot;Who joins&quot; can take part; others see it as view only.</p>
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Tasks and how agents prove them</h3>
            <div id="tRows" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {f.tasks.map((t, i) => (
                <div className="trow" key={i}>
                  <input className="tn" maxLength={120} placeholder="e.g. Post a listing video on TikTok" value={t.t} aria-label="Task name" onChange={(e) => setT(i, 't', e.target.value)} />
                  <select className="tt" aria-label="How agents prove it" value={t.type} onChange={(e) => setT(i, 'type', e.target.value)}>{TYPE_OPTS.map((o) => <option key={o[0]} value={o[0]}>{o[1]}</option>)}</select>
                  <input className="tp num" type="number" min="5" step="5" value={t.pts} aria-label="Points" onChange={(e) => setT(i, 'pts', e.target.value)} />
                  <button type="button" className="btn sm ghost tx" aria-label="Remove task" onClick={() => f.tasks.length > 1 && setF({ ...f, tasks: f.tasks.filter((x, j) => j !== i) })}>✕</button>
                  {t.type === 'auto' && <select className="tg" aria-label="What ticks it automatically" value={t.trig || TRIGS[0]} onChange={(e) => setT(i, 'trig', e.target.value)}>{TRIGS.map((x) => <option key={x} value={x}>Ticks when: {x}</option>)}</select>}
                </div>
              ))}
            </div>
            <button type="button" className="btn sm" id="addT" style={{ marginTop: 10 }} onClick={() => setF({ ...f, tasks: [...f.tasks, { t: '', type: 'link', pts: 20 }] })}>+ Add task</button>
            <p className="small muted" style={{ margin: '12px 0 0' }}>Photo and link tasks go to &quot;Proof to review&quot; before points are given. Changing a task&apos;s name or order on a live challenge keeps the points already given.</p>
          </div>
        </div>
        <div className="cbside">
          <PosterEditor form={f} kinds={['launch', 'reminder']} track={track} mode={mode} setMode={setMode} spec={spec} setSpec={setSpec} own={own} setOwn={setOwn} mine={org && org.posterTpls} me={me} toast={toast} busy={busy} />
        </div>
      </div>
      <div className="cbbar">
        <p className="small" id="cErr" style={{ margin: 0, color: 'var(--bad)', flex: 1 }}>{err}</p>
        <button type="button" className="btn" id="cCancel" disabled={busy} onClick={cancel}>Cancel</button>
        {draftable && <button type="button" className="btn" id="cDraft" disabled={busy} onClick={() => save('Draft')}>Save draft</button>}
        <button type="button" className="btn primary" id="cPub" disabled={busy} onClick={() => save('Live')}>{busy ? 'Saving…' : draftable ? 'Publish to agents' : 'Save changes'}</button>
      </div>
      <Modal open={!!leave} onClose={() => setLeave(null)} label="Leave without saving">
        <h3>Leave without saving?</h3>
        <p style={{ margin: 0 }}>{!draftable ? 'Your changes to this live challenge will be lost. Press Save changes to keep them.' : 'This challenge has no name yet, so it cannot be kept as a draft. Your changes will be lost.'}</p>
        <div className="row"><button type="button" className="btn" data-close id="lvStay">Stay</button><button type="button" className="btn danger" id="lvGo" onClick={goAnyway}>Leave without saving</button></div>
      </Modal>
    </div>
  );
}

export default function Page() {
  const { user } = useAuth();
  const toast = useToast();
  const list = useChallenges();
  const org = useOrg();
  const { list: people } = useUsers();
  const [q, setQ] = useState(null);
  useEffect(() => { const p = new URLSearchParams(window.location.search); setQ({ id: p.get('id'), again: p.get('again') }); }, []);
  const frozen = useRef(undefined); // the challenge as it was when the page opened
  if (!q || !list || !org) return <div className="card"><p className="muted" style={{ margin: 0 }}>Loading…</p></div>;
  if (frozen.current === undefined) {
    if (q.id) frozen.current = list.find((x) => x.id === q.id) || false;
    else if (q.again) {
      const o = list.find((x) => x.id === q.again);
      frozen.current = o ? { ...o, id: undefined, poster: '', posterSpec: o.posterSpec ? { ...o.posterSpec, head: '' } : null, name: o.name + ' (again)', status: 'Draft', start: today(), end: addDays(today(), dayCount(o)) } : null;
    } else frozen.current = null;
  }
  const c = frozen.current;
  if (c === false) return <div className="card"><h3>Challenge not found</h3><p className="muted">It may have been removed.</p><Link href={BACK} className="btn">‹ All challenges</Link></div>;
  return <Builder c={c} org={org} me={user} people={people} toast={toast} />;
}
