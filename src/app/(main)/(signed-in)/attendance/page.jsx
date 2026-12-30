'use client';
/* eslint-disable @next/next/no-img-element */
// /attendance: the agent's attendance record, upcoming check-ins (venue QR or selfie) and recent history.
// Opening a venue QR link (…/attendance#ci=…) with the phone camera checks in straight away.
import { useEffect, useRef, useState } from 'react';
import Modal from '@/components/Modal';
import ScanModal from '@/components/ScanModal';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { useOrg } from '@/lib/org';
import { usePrograms, KCHIP, KNAME } from '@/lib/takwim';
import { fmtDate, today } from '@/lib/dates';
import { saveFile } from '@/lib/files';
import { runAutoPoints } from '@/lib/challenges';
import { ATT, RULES0, attStats, checkInQR, checkInSelfie, mondayMarks, parseCode, upcoming, useEvents, useMyAttendance, went } from '@/lib/attendance';

const failMsg = (e) => (e.code === 'permission-denied' ? 'Not allowed. Check-in is only for today\'s events, and the newest firestore.rules must be published.' : e.message);
const nowT = () => new Date().toLocaleTimeString('en-MY', { hour: 'numeric', minute: '2-digit' });

function SelfieModal({ e, user, onClose, toast }) {
  const [prev, setPrev] = useState('');
  const [busy, setBusy] = useState(false);
  const [vi, setVi] = useState(0);
  const file = useRef(null);
  useEffect(() => { setPrev(''); setBusy(false); setVi(0); }, [e]);
  const venues = e && e.vs && e.vs.length > 1 ? e.vs : null;
  const pick = (ev) => {
    const f = ev.target.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => setPrev(rd.result);
    rd.readAsDataURL(f);
  };
  const ok = async () => {
    const f = file.current && file.current.files[0];
    if (!f) { toast('Take a selfie first.'); return; }
    setBusy(true);
    try {
      const id = await saveFile(f, user.name);
      await checkInSelfie(user, e, id, vi);
      const n = await runAutoPoints(user).catch(() => 0);
      onClose();
      toast('Checked in with a selfie.' + (n ? ` +${n} challenge points.` : ''));
    } catch (er) { toast(failMsg(er)); setBusy(false); }
  };
  return (
    <Modal open={!!e} onClose={onClose} label="Selfie check-in">
      {e && <>
        <h3>Selfie check-in</h3>
        <p className="muted small" style={{ margin: 0 }}>{e.t} · {e.dl}{venues ? '' : ' · ' + e.v}</p>
        {venues && <label className="field" htmlFor="sfVenue">Which venue are you at?<select id="sfVenue" value={vi} onChange={(x) => setVi(+x.target.value)}>{venues.map((n, i) => <option key={i} value={i}>{n}</option>)}</select></label>}
        <label className="field" htmlFor="sfFile">Take a selfie<input type="file" id="sfFile" accept="image/*" capture="user" ref={file} onChange={pick} /></label>
        <div id="sfPrev" className="sfprev">{prev ? <img src={prev} alt="Your selfie" /> : <span className="muted small">Your photo shows here</span>}</div>
        <div className="small"><span className="chip info">Time</span> <span className="num">{nowT()}</span></div>
        <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn primary" id="sfOk" disabled={busy} onClick={ok}>{busy ? 'Saving…' : 'Check in'}</button></div>
      </>}
    </Modal>
  );
}

export default function Page() {
  const { user } = useAuth();
  const toast = useToast();
  const mine = useMyAttendance(user.email);
  const events = useEvents();
  const { list: programs } = usePrograms();
  const org = useOrg();
  const [scan, setScan] = useState(false);
  const [selfie, setSelfie] = useState(null);
  const hashDone = useRef(false);

  const doCheckin = async (p) => {
    const r = await checkInQR(user, p);
    if (!r.ok) return r.msg;
    const n = await runAutoPoints(user).catch(() => 0);
    toast(r.msg + (n ? ` +${n} challenge points.` : ''));
    return '';
  };
  // A venue QR opened with the phone camera: …/attendance#ci=<event>.<code>
  useEffect(() => {
    if (hashDone.current || typeof location === 'undefined') return;
    const p = parseCode(location.hash);
    if (!p || p.kind !== 'ci') return;
    hashDone.current = true;
    history.replaceState(null, '', location.pathname);
    doCheckin(p).then((err) => { if (err) toast(err); }).catch((e) => toast(failMsg(e)));
  });

  if (!mine || !events || !programs || !org) return <div className="card"><p className="muted" style={{ margin: 0 }}>Loading…</p></div>;
  const R = { ...RULES0, ...(org.rules || {}) };
  const yr = today().slice(0, 4);
  const mon = mondayMarks(user.email, mine, events, 12);
  const ms = attStats(mon.map((m) => ({ m })));
  const pct = ms.rate == null ? null : Math.round(ms.rate * 100);
  const heldIn = (k) => events.filter((e) => e.k === k && e.d.startsWith(yr) && e.d <= today() && (k !== 'Manager' || !e.team || e.team === user.team));
  const qhHeld = heldIn('QHomes'), mgHeld = heldIn('Manager');
  const wentTo = (list) => list.filter((e) => mine.some((r) => r.ev === e.id && went(r))).length;
  const qh = wentTo(qhHeld), mg = wentTo(mgHeld);
  const up = upcoming(programs, user, mine);
  const tile = (k, v, sub, st, id) => (
    <div className="card tile" id={id}><div className="k">{k}</div><div className="v num">{v}</div><div className="d"><span className={'chip ' + st[0]}>{st[1]}</span> <span className="muted">{sub}</span></div></div>
  );
  const onScan = async (txt) => {
    const p = parseCode(txt);
    if (!p || p.kind !== 'ci') return 'That is not a QHomes check-in QR.';
    try { const err = await doCheckin(p); if (!err) setScan(false); return err; } catch (e) { return failMsg(e); }
  };

  return (
    <>
      <div className="grid g3">
        {tile('Monday Full Time Circle', pct == null ? '—' : pct + '%', `last ${mon.length} weeks · rule ${R.mon}%`, pct == null ? ['grey', 'No sessions yet'] : pct >= R.mon ? ['good', 'On track'] : ['bad', 'Below ' + R.mon + '%'], 'tMon')}
        {tile('QHomes Programs ' + yr, qh + ' of ' + qhHeld.length, 'held this year · minimum ' + R.min, qh >= R.min ? ['good', 'Met'] : ['warn', (R.min - qh) + ' more needed'], 'tQh')}
        {tile("Manager's Programs " + yr, mg + ' of ' + mgHeld.length, 'attended', !mgHeld.length ? ['grey', 'None yet'] : mg / mgHeld.length >= 0.6 ? ['good', 'Good'] : ['warn', 'Low'], 'tMg')}
      </div>
      <div className="split">
        <div className="card">
          <div className="hd"><h3>Upcoming check-ins</h3></div>
          <ul className="list-reset" id="upList">
            {up.length ? up.map((e) => (
              <li key={e.eid} className="task" data-eid={e.eid}>
                <span className="tname"><b style={{ fontWeight: 600 }}>{e.t}</b><div className="small muted">{e.dl}{e.time ? ' · ' + e.time : ''} · {e.v}</div></span>
                <span className={'chip ' + KCHIP[e.k]}>{e.k === 'Monday' ? 'Weekly' : KNAME[e.k]}</span>
                {e.done ? <span className="chip good">Checked in · {e.done}</span>
                  : e.open ? <><button type="button" className="btn sm primary" data-ckqr onClick={() => setScan(true)}>Scan QR</button><button type="button" className="btn sm" data-cksf onClick={() => setSelfie(e)}>Selfie</button></>
                    : <span className="chip grey">Opens on the day</span>}
              </li>
            )) : <li className="small muted">Nothing coming up in the next two weeks.</li>}
          </ul>
          <p className="small muted" style={{ margin: '10px 0 0' }}>No QR screen at the venue? Check in with a selfie. It saves the time, and your manager checks it.</p>
        </div>
        <div className="card">
          <div className="hd"><h3>Recent attendance</h3></div>
          <ul className="list-reset" id="recent">
            {mine.length ? mine.slice(0, 7).map((x) => (
              <li key={x.id} className="task"><span className="tname">{x.t}<div className="small muted">{fmtDate(x.d)}{x.how ? ' · ' + x.how : ''}</div></span><span className={'chip ' + (ATT[x.m] || ATT.P)[1]}>{(ATT[x.m] || ATT.P)[0]}</span></li>
            )) : <li className="small muted">No attendance records yet.</li>}
          </ul>
        </div>
      </div>
      <p className="small muted" style={{ margin: 0 }}>Late counts as attended; excused sessions are left out of the percentage. A Monday circle you missed counts once HQ or your leader has recorded that session.</p>
      <ScanModal open={scan} title="Scan venue QR" hint="Point the camera at the QR on the event screen." onText={onScan} onClose={() => setScan(false)} />
      <SelfieModal e={selfie} user={user} toast={toast} onClose={() => setSelfie(null)} />
    </>
  );
}
