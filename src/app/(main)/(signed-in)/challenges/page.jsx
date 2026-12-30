'use client';
// /challenges: the agent's live challenges, tasks and branch leaderboard.
// Venue QR: scan at the event. Leader verify: show my QR to my leader. Photo / link: HQ reviews it.
// Automatic: ticked when the database shows it is done (runAutoPoints).
import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import Modal from '@/components/Modal';
import Photo from '@/components/Photo';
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
  if (!live.length) return <div className="card"><h3>No live challenges</h3><p className="muted">HQ hasn&apos;t started a challenge yet.</p></div>;
  const c = live[Math.min(sel, live.length - 1)];
  const canJoin = covers(c, user); // false: view only (the challenge is for another branch, team or picked agents)
  const tasks = c.tasks || [];
  const isDone = (ti) => hasPoint(points, c.id, ti, user.email);
  const done = tasks.filter((t, ti) => isDone(ti)).length;
  const total = dayN(c.start, c.end), day = Math.max(0, Math.min(total, dayN(c.start, today())));
  const board = boardFor(user.branch, people, points, all);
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
      {live.length > 1 && <div className="tabs">{live.map((x, i) => { const v = !covers(x, user); return <button type="button" key={x.id} className={'tab' + (x.id === c.id ? ' on' : '')} data-ch={i} data-viewonly={v ? '1' : undefined} onClick={() => setSel(i)}>{v ? <span className="chip navy" style={{ marginRight: 6 }}>View only</span> : x.must && <span className="chip bad" style={{ marginRight: 6 }}>Mandatory</span>}{x.name}</button>; })}</div>}
      {!canJoin && <div className="card viewonly" id="chViewOnly"><b>View only.</b> This challenge is for {whoText(c)}, so you can see it but not take part.</div>}
      <div className="card chhero">
        {c.poster && <div className="chposter" id="chPoster"><Photo id={c.poster} alt={c.name + ' poster'} /></div>}
        <div style={{ flex: 1, minWidth: 240 }}>
          <span className={'chip ' + mustChip(c)[1]} id="chMust">{mustChip(c)[0]}</span> <span className="chip navy" id="chWho">{whoText(c)}</span>
          <h2 style={{ fontSize: 22, marginTop: 6 }} id="chName">{c.name}</h2>
          <div className="muted small">{day > 0 ? `Day ${day} of ${total}` : `Starts ${fmtDate(c.start)}`} · ends {fmtDate(c.end)}{c.reward ? ' · ' + c.reward : ''}</div>
          <div className="bar gold" style={{ marginTop: 10, maxWidth: 420 }}><i style={{ width: (day / total * 100) + '%' }} /></div>
        </div>
        {canJoin && hasVenue && <button type="button" className="btn primary" id="scanBtn" onClick={() => setScan(true)}><span style={{ width: 18, height: 18, display: 'block' }}><Icon name="qr" /></span> Scan venue QR</button>}
        {canJoin && hasLeader && <button type="button" className="btn" id="myQrBtn" onClick={() => setMyQr(true)}>Show my QR</button>}
      </div>
      <div className="split">
        <div className="card">
          <div className="hd"><h3>Tasks</h3>{canJoin ? <span className="chip navy num" id="chDone">{done} / {tasks.length} done</span> : <span className="chip navy">View only</span>}</div>
          <ul className="list-reset" id="chTasks">
            {tasks.map((t, ti) => (
              <li key={ti} className={'task ctask' + (isDone(ti) ? ' done' : '')} data-ti={ti}>
                <span className="tick">{isDone(ti) && <Icon name="check" />}</span>
                <span className="tname">{t.t}</span>
                <span className="meta"><span className={'chip ' + (TYPE[t.type] || TYPE.link)[1]}>{(TYPE[t.type] || TYPE.link)[0]}</span>{action(t, ti)}</span>
                <span className="pts num">+{t.pts}</span>
              </li>
            ))}
          </ul>
          <p className="small muted" style={{ margin: '12px 0 0' }}>Venue QR: scan at the event. Leader verify: show your QR to your leader. Photo or link: submit your proof and HQ reviews it. Automatic: the system ticks it for you.</p>
        </div>
        <div className="card lb">
          <div className="hd"><h3>Leaderboard</h3><span className="small muted">{user.branch || 'No'} branch · live challenge points</span></div>
          <div id="chBoard">
            {board.length ? board.slice(0, 20).map((r, k) => (
              <div key={r.email} className={'rank' + (r.email === user.email ? ' me-row' : '')}>
                <span className="pos num">{k + 1}</span>
                <div className="avatar" style={{ width: 30, height: 30, fontSize: 12 }}>{r.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</div>
                <div style={{ flex: 1 }}><b style={{ fontWeight: 600 }}>{r.name}</b><div className="small muted">{r.team}</div></div>
                <span className="pts num">{r.pts}</span>
              </div>
            )) : <p className="muted small">No one has points yet.</p>}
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
