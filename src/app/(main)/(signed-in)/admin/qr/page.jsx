'use client';
// /admin/qr (HQ): the rotating venue QR for today's events (Monday circle, Takwim programs).
import { useMemo, useState } from 'react';
import VenueQr from '@/components/VenueQr';
import { useAuth } from '@/lib/auth';
import { usePrograms } from '@/lib/takwim';
import { todaysEvents } from '@/lib/attendance';

export default function Page() {
  const { user } = useAuth();
  const { list: programs } = usePrograms();
  const [sel, setSel] = useState(0);
  const evs = useMemo(() => todaysEvents(programs, user), [programs, user]);
  if (!programs) return <div className="card"><p className="muted" style={{ margin: 0 }}>Loading…</p></div>;
  if (!evs.length) return <div className="card"><h3>No events today</h3><p className="muted" style={{ margin: '6px 0 0' }}>The venue QR is for the day of an event. Add QHomes programs in the Takwim; on the day they show here with the check-in list. The Monday circle shows every Monday.</p></div>;
  const ev = evs[Math.min(sel, evs.length - 1)];
  return (
    <>
      {evs.length > 1 && <div className="tabs">{evs.map((x, i) => <button type="button" key={x.eid} className={'tab' + (x.eid === ev.eid ? ' on' : '')} data-qrsel={i} onClick={() => setSel(i)}>{x.t}</button>)}</div>}
      <VenueQr key={ev.eid} user={user} ev={ev} />
    </>
  );
}
