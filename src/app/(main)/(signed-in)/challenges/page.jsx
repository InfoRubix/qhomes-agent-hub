'use client';
// /challenges: the agent's live challenges, tasks and office leaderboard. ("Branch" in the data = office.)
// Venue QR: scan at the event. Leader verify: show my QR to my leader. Photo / link: HQ reviews it.
// Automatic: ticked when the database shows it is done (runAutoPoints).
import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import Modal from '@/components/Modal';
import Photo from '@/components/Photo';
import PosterDownload from '@/components/challenge/PosterDownload';
import Announcements from '@/components/challenge/Announcements';
import QrCanvas from '@/components/QrCanvas';
import ScanModal from '@/components/ScanModal';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { useDirectory } from '@/lib/profile';
import { fmtDate, today } from '@/lib/dates';
import { saveFile } from '@/lib/files';
import { agentLink, checkInQR, parseCode } from '@/lib/attendance';
import {
  TYPE, askVerify, boardFor, covers, dayN, hasPoint, liveFor, keyOf, mustChip, viewFor, whoText, runAutoPoints, sendProof,
  useChallenges, useMySubs, useMyVerifs, usePoints,
} from '@/lib/challenges';

// Icon and one-line "how to" for each kind of task.
const TICON = { venue: 'qr', leader: 'userok', auto: 'checkc', upload: 'page', link: 'link' };
const HOW = {
  venue: 'Scan the QR at the event',
  leader: 'Show your QR to your team leader',
  auto: 'Ticked for you when it is done',
  upload: 'Upload a photo or file, HQ reviews it',
  link: 'Paste the link to your post, HQ reviews it',
};
const initials = (n) => (n || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

function BoardRow({ r, k, me, pic }) {
  return (
    <div className={'rank' + (me ? ' me-row' : '') + (k < 3 && r.pts > 0 ? ' lbtop t' + (k + 1) : '')}>
      <span className="pos num">{k + 1}</span>
      <div className="avatar lbav">{pic ? <Photo id={pic} thumb alt="" /> : initials(r.name)}</div>
      <div className="lbwho"><b>{r.name}{me && <span className="chip gold lbyou">You</span>}</b><div className="small muted">{r.team}</div></div>
      <span className="pts num">{r.pts}<small> pts</small></span>
    </div>
  );
}

const failMsg = (e) => (e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message);

function ProofModal({ open, c, ti, user, onClose, toast }) {
  const t = c && c.tasks[ti];
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const file = useRef(null);
  useEffect(() => { if (open) { setUrl(''); setNote(''); setErr(''); setBusy(false); } }, [open]);
  if (!t) return null;
  const isLink = t.type === 'link';
  const send = async () => {
    let val, fid = null;
    if (isLink) {
      val = url.trim();
      if (!/^https?:\/\/\S+\.\S+/.test(val)) { setErr('Paste the full link, starting with https://'); return; }
    } else {
      const f = file.current && file.current.files[0];
      if (!f) { setErr('Choose a photo or file first.'); return; }
      val = f.name;
      setBusy(true);
      try { fid = await saveFile(f, user.name); } catch (e) { setErr(e.message); setBusy(false); return; }
    }
    setBusy(true);
    try { await sendProof(user, c, ti, { val, file: fid, note: note.trim() }); onClose(); toast('Sent. HQ will review it, usually within a day.'); } catch (e) { setErr(failMsg(e)); setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} label={isLink ? 'Submit link' : 'Upload proof'}>
      <h3>{isLink ? 'Submit link' : 'Upload proof'}</h3>
      <p className="muted small" style={{ margin: 0 }}>{t.t} · +{t.pts} points after HQ approves</p>
      {isLink
        ? <label className="field" htmlFor="pUrl">Link to your post<input id="pUrl" type="url" inputMode="url" placeholder="https://www.tiktok.com/@you/video/..." value={url} onChange={(e) => setUrl(e.target.value)} /></label>
        : <label className="field" htmlFor="pFile">Photo or file<input id="pFile" type="file" accept="image/*,application/pdf" ref={file} /></label>}
      <label className="field" htmlFor="pNote">Note for HQ (optional)<input id="pNote" maxLength={200} placeholder="e.g. Roadshow at IOI Mall, Saturday" value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <p className="small" id="pErr" style={{ margin: 0, color: 'var(--bad)' }}>{err}</p>
      <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn primary" id="pSend" disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Send for review'}</button></div>
    </Modal>
  );
}

export default function Page() {
  const { user } = useAuth();
  const toast = useToast();
  const all = useChallenges();
  const points = usePoints();
  const subs = useMySubs(user.email);
  const verifs = useMyVerifs(user.email);
  const people = useDirectory();
  const [sel, setSel] = useState(0);
  const [proof, setProof] = useState(null);
  const [scan, setScan] = useState(false);
  const [myQr, setMyQr] = useState(false);
  const mine = useMemo(() => liveFor(all, user), [all, user]);
  const live = useMemo(() => viewFor(all, user), [all, user]); // mine first, then view-only ones
  const liveKey = mine.map((c) => c.id + ':' + (c.tasks || []).length).join(',');

  // Ticks automatic and venue tasks the database shows are done.
  useEffect(() => {
    if (!liveKey) return;
    runAutoPoints(user).then((n) => { if (n) toast(`+${n} challenge points for tasks you have done.`); }).catch((e) => console.warn(e));
  }, [liveKey, user, toast]);

  if (!all || !points || !subs || !verifs) return <div className="card"><p className="muted" style={{ margin: 0 }}>Loading…</p></div>;
  if (!live.length) return <><Announcements list={all} user={user} /><div className="card"><h3>No live challenges</h3><p className="muted">HQ hasn&apos;t started a challenge yet.</p></div></>;
  const c = live[Math.min(sel, live.length - 1)];
  const canJoin = covers(c, user); // false: view only (the challenge is for another branch, team or picked agents)
  const tasks = c.tasks || [];
  const isDone = (ti) => hasPoint(points, c.id, ti, user.email);
  const done = tasks.filter((t, ti) => isDone(ti)).length;
  const total = dayN(c.start, c.end), day = Math.max(0, Math.min(total, dayN(c.start, today())));
  const board = boardFor(user.branch, people, points, all);
  const pics = new Map((people || []).map((p) => [p.id || p.email, p.pic || '']));
  const myIdx = board.findIndex((r) => r.email === user.email);
  const myPts = (points || []).filter((p) => p.c === c.id && p.a === user.email).reduce((n, p) => n + (+p.p || 0), 0);
  const allPts = tasks.reduce((n, t) => n + (+t.pts || 0), 0);
  const left = Math.max(0, dayN(today(), c.end) - 1); // full days after today
  const startsIn = dayN(today(), c.start) - 1;
  const status = startsIn > 0 ? ['Starts in ' + startsIn + (startsIn === 1 ? ' day' : ' days'), 'soon']
    : left === 0 ? ['Last day today', 'last'] : [`Day ${day} of ${total} · ${left} ${left === 1 ? 'day' : 'days'} left`, 'on'];
  const hasVenue = tasks.some((t) => t.type === 'venue'), hasLeader = tasks.some((t) => t.type === 'leader' || t.type === 'venue');

  const ask = async (ti) => {
    try { await askVerify(user, c, ti); toast('Sent to your team leader. They will verify it when they see you.'); } catch (e) { toast(failMsg(e)); }
  };
  const action = (t, ti) => {
    if (isDone(ti) || !canJoin) return null;
    const k = keyOf(c.id, ti, user.email);
    if (t.type === 'leader' || t.type === 'venue') {
      const v = verifs.find((x) => x.id === k && x.st === 'pending');
      return v ? <span className="chip warn">Waiting for your leader</span>
        : <button type="button" className="btn sm" data-askv={ti} onClick={() => ask(ti)}>Ask leader to verify</button>;
    }
    if (t.type === 'link' || t.type === 'upload') {
      const s = subs.find((x) => x.id === k);
      if (s && s.state === 'pending') return <span className="chip warn">Under review</span>;
      if (s && s.state === 'approved') return <span className="chip good">Approved</span>;
      const rej = s && s.state === 'rejected';
      return (
        <>
          {rej && <span className="chip bad" title={s.why || ''}>Rejected{s.why ? ': ' + s.why : ''}</span>}
          <button type="button" className={'btn sm' + (rej ? '' : ' primary')} data-proof={ti} onClick={() => setProof(ti)}>{rej ? 'Resubmit' : t.type === 'link' ? 'Submit link' : 'Upload proof'}</button>
        </>
      );
    }
    return null;
  };
  const onScan = async (txt) => {
    const p = parseCode(txt);
    if (!p || p.kind !== 'ci') return 'That is not a QHomes check-in QR.';
    try {
      const r = await checkInQR(user, p);
      if (!r.ok) return r.msg;
      setScan(false);
      const n = await runAutoPoints(user).catch(() => 0);
      toast(r.msg + (n ? ` +${n} challenge points.` : ''));
      return '';
    } catch (e) { return failMsg(e); }
  };

  return (
    <>
      <Announcements list={all} user={user} />
      {live.length > 1 && <div className="tabs chtabs">{live.map((x, i) => { const v = !covers(x, user); return <button type="button" key={x.id} className={'tab' + (x.id === c.id ? ' on' : '')} data-ch={i} data-viewonly={v ? '1' : undefined} onClick={() => setSel(i)}>{v ? <span className="chip navy">View only</span> : x.must && <span className="chip bad">Mandatory</span>}<span className="chtab-name">{x.name}</span></button>; })}</div>}
      <section className={'card chx' + (c.poster ? ' has' : '')}>
        {!canJoin && <div className="chx-ro" id="chViewOnly"><span className="chx-roic"><Icon name="lock" /></span><span><b>View only.</b> This challenge is for {whoText(c)}, so you can see it but not take part.</span></div>}
        <div className="chx-main">
          {c.poster && <div className="chposter chx-poster" id="chPoster"><Photo id={c.poster} alt={c.name + ' poster'} /><PosterDownload id={c.poster} name={c.name} /></div>}
          <div className="chx-info">
            <div className="chx-chips"><span className={'chip ' + mustChip(c)[1]} id="chMust">{mustChip(c)[0]}</span><span className="chip chx-who" id="chWho">{whoText(c)}</span><span className={'chx-status ' + status[1]} id="chStatus"><Icon name="clock" />{status[0]}</span></div>
            <h2 id="chName">{c.name}</h2>
            <div className="chx-dates"><Icon name="cal" />{fmtDate(c.start)} – {fmtDate(c.end)}</div>
            <div className="chx-time"><div className="bar gold"><i style={{ width: (day / total * 100) + '%' }} /></div><span>{startsIn > 0 ? 'Not started yet' : Math.round(day / total * 100) + '% of the time gone'}</span></div>
            {c.reward && <div className="chx-reward" id="chReward"><span className="chx-rwic"><Icon name="trophy" /></span><span><small>Reward</small><b>{c.reward}</b></span></div>}
            {canJoin && (hasVenue || hasLeader) && (
              <div className="chx-acts">
                {hasVenue && <button type="button" className="btn gold" id="scanBtn" onClick={() => setScan(true)}><Icon name="qr" /> Scan venue QR</button>}
                {hasLeader && <button type="button" className="btn chx-ghost" id="myQrBtn" onClick={() => setMyQr(true)}><Icon name="idcard" /> Show my QR</button>}
              </div>
            )}
          </div>
        </div>
        <div className={'chx-stats' + (canJoin ? '' : ' n3')}>
          {canJoin ? <>
            <div className="chx-stat"><small>My points</small><b className="num" id="chMyPts">{myPts}<i> / {allPts}</i></b></div>
            <div className="chx-stat"><small>Tasks done</small><b className="num">{done}<i> / {tasks.length}</i></b></div>
            <div className="chx-stat"><small>My rank</small><b className="num" id="chRank">{myIdx >= 0 && board[myIdx].pts > 0 ? '#' + (myIdx + 1) : '–'}{myIdx >= 0 && <i> of {board.length}</i>}</b></div>
          </> : <>
            <div className="chx-stat"><small>Tasks</small><b className="num">{tasks.length}</b></div>
            <div className="chx-stat"><small>Points to win</small><b className="num">{allPts}</b></div>
          </>}
          <div className="chx-stat"><small>{startsIn > 0 ? 'Starts in' : 'Days left'}</small><b className="num">{startsIn > 0 ? startsIn : left}<i> {(startsIn > 0 ? startsIn : left) === 1 ? 'day' : 'days'}</i></b></div>
        </div>
      </section>
      <div className="split chsplit">
        <div className="card">
          <div className="hd"><h3>Tasks</h3>{canJoin ? <span className="chip navy num" id="chDone">{done} / {tasks.length} done</span> : <span className="chip navy">View only</span>}</div>
          {canJoin && tasks.length > 0 && <div className="chprog"><div className="bar"><i style={{ width: (allPts ? myPts / allPts * 100 : 0) + '%' }} /></div><span className="small muted num">{myPts} of {allPts} points</span></div>}
          <ul className="list-reset ctasks" id="chTasks">
            {tasks.map((t, ti) => {
              const ty = TYPE[t.type] ? t.type : 'link';
              return (
                <li key={ti} className={'task ctask' + (isDone(ti) ? ' done' : '')} data-ti={ti}>
                  <span className={'ctic ' + ty}>{isDone(ti) ? <Icon name="check" /> : <Icon name={TICON[ty]} />}</span>
                  <span className="ctbody">
                    <span className="tname">{t.t}</span>
                    <span className="cthow"><span className={'chip ' + TYPE[ty][1]}>{TYPE[ty][0]}</span><span className="small muted">{isDone(ti) ? 'Done, points added' : HOW[ty]}</span></span>
                  </span>
                  <span className="ctside">
                    <span className="pts num">+{t.pts}</span>
                    <span className="meta">{isDone(ti) ? <span className="chip good">Done</span> : action(t, ti)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          {!tasks.length && <p className="muted small">HQ hasn&apos;t added tasks yet.</p>}
        </div>
        <div className="card lb">
          <div className="hd"><h3>Leaderboard</h3><span className="small muted">{user.branch ? user.branch + ' office' : 'No office'} · live challenge points</span></div>
          <div id="chBoard">
            {board.some((r) => r.pts > 0) ? <>
              {board.slice(0, 20).map((r, k) => <BoardRow key={r.email} r={r} k={k} me={r.email === user.email} pic={pics.get(r.email)} />)}
              {myIdx >= 20 && <><div className="lbgap">…</div><BoardRow r={board[myIdx]} k={myIdx} me pic={pics.get(user.email)} /></>}
            </> : (
              <div className="lbempty"><span><Icon name="trophy" /></span><b>No one has points yet</b><p className="small muted">{canJoin ? 'Finish a task to be first on the board.' : 'Points show here once agents finish tasks.'}</p></div>
            )}
          </div>
        </div>
      </div>
      <ProofModal open={proof != null} c={c} ti={proof} user={user} toast={toast} onClose={() => setProof(null)} />
      <ScanModal open={scan} title="Scan venue QR" hint="Point the camera at the QR on the event screen." onText={onScan} onClose={() => setScan(false)} />
      <Modal open={myQr} onClose={() => setMyQr(false)} label="My QR">
        <h3>My QR</h3>
        <p className="muted small" style={{ margin: 0 }}>Show this to your team leader. They scan it, then tick the task you did.</p>
        <div style={{ textAlign: 'center' }}><div className="qrbox"><QrCanvas id="myQr" text={agentLink(user.email)} size={220} label="Your personal QR code" /></div><p style={{ margin: '10px 0 0' }}><b>{user.name}</b></p></div>
        <div className="row"><button type="button" className="btn primary" data-close>Done</button></div>
      </Modal>
    </>
  );
}
