'use client';
// The rotating venue QR for one event, and the people who checked in so far.
// While it is on screen it saves a new secret code every 30 s (venueCodes/{event}); the code before
// it still works for one more turn, so a scan just as it changes is not lost.
import { useEffect, useState } from 'react';
import FileView from './FileView';
import Icon from './Icon';
import QrCanvas from './QrCanvas';
import { ensureEvent, eventVenues, rotateCode, useEventCheckins, venueLink } from '@/lib/attendance';

// vi: which venue of the event this screen is at (0 for a single venue). Each venue has its own code.
export default function VenueQr({ user, ev, sub, vi = 0 }) {
  const [eid, setEid] = useState('');
  const [code, setCode] = useState('');
  const [left, setLeft] = useState(30);
  const [err, setErr] = useState('');
  const [view, setView] = useState(null);
  const all = useEventCheckins(eid, user.role === 'hq' ? '' : user.team);
  const venues = eventVenues(ev), many = venues.length > 1;
  const ins = all && (many ? all.filter((x) => (x.vi || 0) === vi) : all);

  useEffect(() => {
    let live = true, timer = null, last = '', next = 0;
    setErr(''); setCode(''); setEid('');
    const turn = async (id) => {
      next = Date.now() + 30000;
      try { last = await rotateCode(id, last, vi); if (live) setCode(last); } catch (e) { if (live) setErr(e.code === 'permission-denied' ? 'Not allowed to show this QR. The newest firestore.rules must be published.' : e.message); }
    };
    ensureEvent(user, ev).then(async (id) => {
      if (!live) return;
      setEid(id);
      await turn(id);
      timer = setInterval(() => {
        const s = Math.max(0, Math.ceil((next - Date.now()) / 1000));
        if (live) setLeft(s);
        if (s <= 0) turn(id);
      }, 1000);
    }).catch((e) => setErr(e.code === 'permission-denied' ? 'Not allowed to open this event. The newest firestore.rules must be published.' : e.message));
    return () => { live = false; clearInterval(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.email, ev.eid, vi]);

  return (
    <div className="split">
      <div className="card" style={{ textAlign: 'center' }}>
        <h3>{ev.t}{many ? ' · ' + venues[vi] : ev.v ? ' · ' + ev.v : ''}</h3>
        <p className="small muted">{sub || 'Today'}{ev.time ? ' · ' + ev.time : ''}{ev.team ? ' · ' + ev.team : ''}</p>
        <div className="qrbox">{code ? <QrCanvas id="venueQr" text={venueLink(eid, code, vi)} size={232} label="Rotating venue QR code" /> : <div style={{ width: 232, height: 232, display: 'grid', placeItems: 'center' }} className="muted small">{err ? '' : 'Preparing…'}</div>}</div>
        {err ? <p className="small" style={{ color: 'var(--bad)' }} id="qrErr">{err}</p>
          : <p className="num" style={{ margin: '12px 0 0' }}>New code in <b id="qrCount">{left}</b>s</p>}
        <p className="small muted" style={{ margin: '4px 0 0' }}>Show this on the event screen. Agents tap <b>Scan QR</b> in Events &amp; attendance, or scan it with the phone camera.</p>
      </div>
      <div className="card">
        <div className="hd"><h3>Check-ins so far{many ? ' at this venue' : ''}</h3><span className="chip navy num" id="insN">{ins ? ins.filter((x) => x.m === 'P' || x.m === 'L').length : 0}</span></div>
        <ul className="list-reset" style={{ marginTop: 8 }} id="insList">
          {ins && ins.filter((x) => x.m === 'P' || x.m === 'L').length ? ins.filter((x) => x.m === 'P' || x.m === 'L').map((x) => (
            <li key={x.id} className="task">
              <span className="tick" style={{ background: 'var(--good)', borderColor: 'var(--good)' }}><Icon name="check" /></span>
              <span className="tname">{x.whoName}<div className="small muted">{x.wteam ? x.wteam + ' · ' : ''}{x.leadName ? 'Leader ' + x.leadName + ' · ' : ''}{x.how}{x.pic && <> · <a href="#" onClick={(e) => { e.preventDefault(); setView(x); }}>See selfie</a></>}</div></span>
            </li>
          )) : <li className="small muted">Nobody has checked in yet.</li>}
        </ul>
      </div>
      <FileView id={view && view.pic} title={view ? view.whoName + ' · selfie' : ''} onClose={() => setView(null)} />
    </div>
  );
}
