'use client';
// /admin/qr (HQ): the rotating venue QR for today's events (Monday circle, Takwim programs).
import { useMemo, useState } from 'react';
import VenueQr from '@/components/VenueQr';
import { useAuth } from '@/lib/auth';
import { usePrograms } from '@/lib/takwim';
import { eventVenues, todaysEvents } from '@/lib/attendance';

export default function Page() {
  const { user } = useAuth();
  const { list: programs } = usePrograms();
  const [sel, setSel] = useState(0);
  const [vi, setVi] = useState(0);
  const evs = useMemo(() => todaysEvents(programs, user), [programs, user]);
  if (!programs) return <div className="card"><p className="muted" style={{ margin: 0 }}>Loading…</p></div>;
  if (!evs.length) return <div className="card"><h3>No events today</h3><p className="muted" style={{ margin: '6px 0 0' }}>The venue QR is for the day of an event. Add QHomes programs in the Takwim; on the day they show here with the check-in list. The Monday circle shows every Monday.</p></div>;
  const ev = evs[Math.min(sel, evs.length - 1)];
  const venues = eventVenues(ev), v = Math.min(vi, venues.length - 1);
  return (
    <>
      {evs.length > 1 && <div className="tabs">{evs.map((x, i) => <button type="button" key={x.eid} className={'tab' + (x.eid === ev.eid ? ' on' : '')} data-qrsel={i} onClick={() => { setSel(i); setVi(0); }}>{x.t}</button>)}</div>}
      {venues.length > 1 && (
        <div className="tabs" id="qrVenues" aria-label="Venue">
          <span className="small muted" style={{ alignSelf: 'center', marginRight: 4 }}>Venue:</span>
          {venues.map((n, i) => <button type="button" key={i} className={'tab' + (i === v ? ' on' : '')} data-qrv={i} onClick={() => setVi(i)}>{n}</button>)}
        </div>
      )}
      {venues.length > 1 && <p className="small muted" style={{ margin: 0 }}>Open this page on a screen at each venue and pick that venue. Each venue has its own QR, so check-ins record where the agent was.</p>}
      <VenueQr key={ev.eid + '@' + v} user={user} ev={ev} vi={v} />
    </>
  );
}
