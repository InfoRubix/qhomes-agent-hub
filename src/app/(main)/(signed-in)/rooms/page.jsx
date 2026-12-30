'use client';
// /rooms: book an office meeting room for today or tomorrow. HQ adds and removes rooms.
import { useState } from 'react';
import Modal from '@/components/Modal';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { fmtDate, today } from '@/lib/dates';
import { HOURS, addRoom, book, cancelBooking, checkIn, clashes, hourLabel, removeRoom, useBookings, useRooms } from '@/lib/rooms';

const addDays = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const failMsg = (e) => (e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message);

function ManageRooms({ rooms, toast }) {
  const [n, setN] = useState('');
  const [cap, setCap] = useState('6');
  const [gone, setGone] = useState(null);
  const add = async () => {
    const name = n.trim(), c = Math.round(+cap);
    if (!name || !(c >= 1 && c <= 100)) { toast('Give the room a name and 1 to 100 people.'); return; }
    try { await addRoom(name, c); setN(''); toast(name + ' added.'); } catch (e) { toast(failMsg(e)); }
  };
  return (
    <div className="card">
      <div className="hd"><h3>Rooms</h3><span className="small muted">Only HQ sees this</span></div>
      <ul className="list-reset">
        {rooms.map((r) => (
          <li className="task" key={r.id}>
            <span className="tname"><b style={{ fontWeight: 600 }}>{r.n}</b><div className="small muted">{r.cap} people</div></span>
            <button type="button" className="btn sm dangerline" data-rmdel={r.id} onClick={() => setGone(r)}>Remove</button>
          </li>
        ))}
        {!rooms.length && <li className="small muted">No rooms yet.</li>}
      </ul>
      <div className="accform" style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,.6fr) auto', marginTop: 12 }}>
        <label className="field" htmlFor="rmN">Room name<input id="rmN" maxLength={60} value={n} onChange={(e) => setN(e.target.value)} placeholder="e.g. Bilik Mesyuarat A" /></label>
        <label className="field" htmlFor="rmC">People<input id="rmC" type="number" min="1" max="100" value={cap} onChange={(e) => setCap(e.target.value)} /></label>
        <button type="button" className="btn primary" id="rmAdd" onClick={add}>Add room</button>
      </div>
      <Modal open={!!gone} onClose={() => setGone(null)} label="Remove room">
        <h3>Remove {gone ? gone.n : ''}?</h3>
        <p className="small muted" style={{ margin: 0 }}>Agents can no longer book it. Existing bookings stay in people&apos;s lists until they pass.</p>
        <div className="row"><button type="button" className="btn" data-close>Cancel</button>
          <button type="button" className="btn danger" id="rmDelOk" onClick={async () => { try { await removeRoom(gone); toast('Room removed.'); } catch (e) { toast(failMsg(e)); } setGone(null); }}>Remove</button></div>
      </Modal>
    </div>
  );
}

function BookModal({ slot, date, dayName, bookings, user, onClose, toast }) {
  const [len, setLen] = useState('1');
  const [why, setWhy] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (!slot) return null;
  const { room, h } = slot;
  const save = async () => {
    const L = +len, w = why.trim();
    if (!w) { setErr('Add a purpose, so others know what the room is for.'); return; }
    if (h + L > 18) { setErr('Rooms close at 6 pm. Pick a shorter booking.'); return; }
    if (clashes(bookings, date, room.id, h, L)) { setErr('That time overlaps another booking. Pick a shorter booking or another slot.'); return; }
    setBusy(true);
    try { await book(user, { date, room: room.id, h, len: L, why: w }); toast(room.n + ' booked.'); onClose(); } catch (e) { setErr(failMsg(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} label="Book room">
      <h3>Book {room.n}</h3>
      <p className="muted small" style={{ margin: 0 }}>{dayName} · from {hourLabel(h)} · up to {room.cap} people</p>
      <label className="field" htmlFor="bkLen">How long
        <select id="bkLen" value={len} onChange={(e) => setLen(e.target.value)}><option value="1">1 hour</option><option value="2">2 hours</option><option value="3">3 hours</option></select>
      </label>
      <label className="field" htmlFor="bkWhy">Purpose<input id="bkWhy" maxLength={120} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="e.g. Client meeting, Taman Seri Putra" /></label>
      <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>{err}</p>
      <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn primary" id="bkOk" disabled={busy} onClick={save}>Book room</button></div>
    </Modal>
  );
}

export default function RoomsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const t0 = today();
  const { rooms, error } = useRooms();
  const bookings = useBookings(t0);
  const [day, setDay] = useState(0);
  const [slot, setSlot] = useState(null);
  const isHQ = user.role === 'hq';

  if (error) return <div className="card"><h3>Could not open the meeting rooms</h3><p className="muted">{error.code === 'permission-denied' ? 'No permission. The newest firestore.rules must be published in Firebase.' : error.message}</p></div>;
  if (!rooms || !bookings) return <div className="muted" style={{ padding: 24 }}>Loading…</div>;

  const manage = isHQ ? <ManageRooms rooms={rooms} toast={toast} /> : null;
  if (!rooms.length) {
    return (<>{manage}<div className="card"><h3>No meeting rooms yet</h3><p className="muted" style={{ margin: '6px 0 0' }}>{isHQ ? 'Add the office rooms above. Agents can then book them here.' : 'HQ hasn\'t added the office meeting rooms yet.'}</p></div></>);
  }

  const date = addDays(t0, day);
  const bk = bookings.filter((b) => b.date === date);
  const cells = [<div key="corner" className="rg-h" style={{ gridColumn: 1, gridRow: 1 }} />];
  rooms.forEach((r, ci) => cells.push(<div key={'h' + r.id} className="rg-h" style={{ gridColumn: ci + 2, gridRow: 1 }}><b>{r.n}</b><span className="small muted">{r.cap} people</span></div>));
  HOURS.forEach((h, hi) => {
    cells.push(<div key={'t' + h} className="rg-t num" style={{ gridColumn: 1, gridRow: hi + 2 }}>{hourLabel(h)}</div>);
    rooms.forEach((r, ci) => {
      const b = bk.find((x) => x.room === r.id && h >= x.h && h < x.h + x.len);
      if (b && b.h !== h) return;
      const pos = { gridColumn: ci + 2, gridRow: b ? `${hi + 2} / span ${Math.min(b.len, 18 - b.h)}` : hi + 2 };
      cells.push(b
        ? <div key={r.id + h} className={'slot taken ' + (b.who === user.email ? 'mine' : '')} style={pos}><b>{b.whoName}</b><span>{b.why}</span><span className="num">{hourLabel(b.h)} to {hourLabel(b.h + b.len)}</span></div>
        : <button type="button" key={r.id + h} className="slot free" style={pos} data-book={r.id + '|' + h} aria-label={`Book ${r.n} at ${hourLabel(h)}`} onClick={() => setSlot({ room: r, h })}>+ Book</button>);
    });
  });
  const mine = bookings.filter((b) => b.who === user.email).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.h - b.h));
  const when = (d) => (d === t0 ? 'Today' : d === addDays(t0, 1) ? 'Tomorrow' : fmtDate(d));

  return (<>
    {manage}
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <div className="tabs" style={{ flex: 1, minWidth: 0 }}>
        {['Today', 'Tomorrow'].map((d, i) => <button type="button" key={d} className={'tab ' + (day === i ? 'on' : '')} data-day={i} onClick={() => setDay(i)}>{d}</button>)}
      </div>
      <span className="small muted">Tap a free slot to book. Check in when you arrive.</span>
    </div>
    <div className="split">
      <div className="card rg-wrap"><div className="rg">{cells}</div></div>
      <div className="card">
        <div className="hd"><h3>My bookings</h3></div>
        <ul className="list-reset" id="myBookings">
          {mine.map((b) => {
            const r = rooms.find((x) => x.id === b.room) || { n: 'Room removed' };
            return (
              <li className="task" key={b.id}>
                <span className="tname"><b style={{ fontWeight: 600 }}>{r.n}</b><div className="small muted">{when(b.date)} · {hourLabel(b.h)} to {hourLabel(b.h + b.len)} · {b.why}</div></span>
                {b.in ? <span className="chip good">Checked in</span>
                  : b.date === t0 ? <button type="button" className="btn sm primary" data-bkin={b.id} onClick={async () => { try { await checkIn(b); toast('Checked in. The room is held for you.'); } catch (e) { toast(failMsg(e)); } }}>Check in</button> : null}
                <button type="button" className="btn sm ghost" data-bkx={b.id} onClick={async () => { try { await cancelBooking(b); toast('Booking cancelled. The slot is free again.'); } catch (e) { toast(failMsg(e)); } }}>Cancel</button>
              </li>
            );
          })}
          {!mine.length && <li className="small muted">No bookings yet.</li>}
        </ul>
      </div>
    </div>
    <BookModal key={slot ? slot.room.id + slot.h + day : 'none'} slot={slot} date={date} dayName={day ? 'Tomorrow' : 'Today'} bookings={bookings} user={user} onClose={() => setSlot(null)} toast={toast} />
  </>);
}
