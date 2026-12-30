'use client';
// /rooms: office meeting rooms, open 24 hours, bookable up to a week ahead. HQ adds rooms and sets each
// room's place. Everyone sees the rooms and bookings; only team leaders and HQ can book.
import { useState } from 'react';
import Modal from '@/components/Modal';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { fmtDate, today } from '@/lib/dates';
import {
  BOOK_DAYS, HOURS, MAX_LEN, addRoom, book, canBook, cancelBooking, checkIn, clashes, hourLabel, partOn, placesOf, removeRoom,
  setRoomPlace, useBookings, useRooms,
} from '@/lib/rooms';

const addDays = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const failMsg = (e) => (e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message);

function ManageRooms({ rooms, toast }) {
  const [n, setN] = useState('');
  const [cap, setCap] = useState('6');
  const [place, setPlace] = useState('');
  const [gone, setGone] = useState(null);
  const places = placesOf(rooms);
  const add = async () => {
    const name = n.trim(), c = Math.round(+cap);
    if (!name || !(c >= 1 && c <= 100)) { toast('Give the room a name and 1 to 100 people.'); return; }
    if (!place.trim()) { toast('Add the place, e.g. the branch office the room is in.'); return; }
    try { await addRoom(name, c, place.trim()); setN(''); toast(name + ' added.'); } catch (e) { toast(failMsg(e)); }
  };
  const movePlace = async (r, p) => { try { await setRoomPlace(r, p.trim()); toast(r.n + ': place saved.'); } catch (e) { toast(failMsg(e)); } };
  return (
    <div className="card">
      <div className="hd"><h3>Rooms</h3><span className="small muted">Only HQ sees this</span></div>
      <ul className="list-reset">
        {rooms.map((r) => (
          <li className="task" key={r.id}>
            <span className="tname"><b style={{ fontWeight: 600 }}>{r.n}</b><div className="small muted">{r.cap} people</div></span>
            <input className="rmplace" data-rmplace={r.id} list="rmPlaces" defaultValue={r.place || ''} placeholder="Place" aria-label={'Place of ' + r.n} maxLength={60} style={{ width: 150 }}
              onBlur={(e) => { if (e.target.value.trim() !== (r.place || '')) movePlace(r, e.target.value); }} />
            <button type="button" className="btn sm dangerline" data-rmdel={r.id} onClick={() => setGone(r)}>Remove</button>
          </li>
        ))}
        {!rooms.length && <li className="small muted">No rooms yet.</li>}
      </ul>
      <datalist id="rmPlaces">{places.map((p) => <option key={p} value={p} />)}</datalist>
      <div className="accform" style={{ gridTemplateColumns: 'minmax(0,1.2fr) minmax(0,1fr) minmax(0,.5fr) auto', marginTop: 12 }}>
        <label className="field" htmlFor="rmN">Room name<input id="rmN" maxLength={60} value={n} onChange={(e) => setN(e.target.value)} placeholder="e.g. Bilik Mesyuarat A" /></label>
        <label className="field" htmlFor="rmP">Place<input id="rmP" list="rmPlaces" maxLength={60} value={place} onChange={(e) => setPlace(e.target.value)} placeholder="e.g. Bangi office" /></label>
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
    if (clashes(bookings, date, room.id, h, L)) { setErr('That time overlaps another booking. Pick a shorter booking or another slot.'); return; }
    setBusy(true);
    try { await book(user, { date, room: room.id, h, len: L, why: w }); toast(room.n + ' booked.'); onClose(); } catch (e) { setErr(failMsg(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} label="Book room">
      <h3>Book {room.n}</h3>
      <p className="muted small" style={{ margin: 0 }}>{dayName} · from {hourLabel(h)} · up to {room.cap} people{room.place ? ' · ' + room.place : ''}</p>
      <label className="field" htmlFor="bkLen">How long
        <select id="bkLen" value={len} onChange={(e) => setLen(e.target.value)}>{Array.from({ length: MAX_LEN }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} hour{n > 1 ? 's' : ''} · until {hourLabel(h + n)}</option>)}</select>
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
  const bookings = useBookings(addDays(t0, -1)); // from yesterday: a late booking can run past midnight into today
  const [day, setDay] = useState(0);
  const [place, setPlace] = useState('all');
  const booker = canBook(user);
  const [slot, setSlot] = useState(null);
  const isHQ = user.role === 'hq';

  if (error) return <div className="card"><h3>Could not open the meeting rooms</h3><p className="muted">{error.code === 'permission-denied' ? 'No permission. The newest firestore.rules must be published in Firebase.' : error.message}</p></div>;
  if (!rooms || !bookings) return <div className="muted" style={{ padding: 24 }}>Loading…</div>;

  const manage = isHQ ? <ManageRooms rooms={rooms} toast={toast} /> : null;
  if (!rooms.length) {
    return (<>{manage}<div className="card"><h3>No meeting rooms yet</h3><p className="muted" style={{ margin: '6px 0 0' }}>{isHQ ? 'Add the office rooms above. Agents can then book them here.' : 'HQ hasn\'t added the office meeting rooms yet.'}</p></div></>);
  }

  const date = addDays(t0, day);
  const places = placesOf(rooms);
  const shownRooms = place === 'all' ? rooms : rooms.filter((r) => (r.place || '') === place);
  const nowH = new Date().getHours();
  const cells = [<div key="corner" className="rg-h" style={{ gridColumn: 1, gridRow: 1 }} />];
  shownRooms.forEach((r, ci) => cells.push(<div key={'h' + r.id} className="rg-h" style={{ gridColumn: ci + 2, gridRow: 1 }}><b>{r.n}</b><span className="small muted">{r.cap} people{r.place ? ' · ' + r.place : ''}</span></div>));
  HOURS.forEach((h, hi) => {
    cells.push(<div key={'t' + h} className="rg-t num" style={{ gridColumn: 1, gridRow: hi + 2 }}>{hourLabel(h)}</div>);
    shownRooms.forEach((r, ci) => {
      const hit = bookings.map((x) => [x, x.room === r.id && partOn(x, date)]).find(([, p]) => p && h >= p.from && h < p.to);
      if (hit && hit[1].from !== h) return;
      const pos = { gridColumn: ci + 2, gridRow: hit ? `${hi + 2} / span ${hit[1].to - hit[1].from}` : hi + 2 };
      const past = day === 0 && h < nowH;
      if (hit) {
        const b = hit[0];
        cells.push(<div key={r.id + h} className={'slot taken ' + (b.who === user.email ? 'mine' : '')} style={pos} data-taken={b.id}><b>{b.whoName}</b><span>{b.why}</span><span className="num">{b.date !== date ? 'From ' + (b.date < date ? 'the day before' : fmtDate(b.date)) + ', ' : ''}{hourLabel(b.h)} to {hourLabel(b.h + b.len)}</span></div>);
      } else if (booker && !past) {
        cells.push(<button type="button" key={r.id + h} className="slot free" style={pos} data-book={r.id + '|' + h} aria-label={`Book ${r.n} at ${hourLabel(h)}`} onClick={() => setSlot({ room: r, h })}>+ Book</button>);
      } else {
        cells.push(<div key={r.id + h} className="slot free off" style={pos} aria-hidden="true">{past ? '' : 'Free'}</div>);
      }
    });
  });
  const dayTabs = Array.from({ length: BOOK_DAYS }, (_, i) => addDays(t0, i));
  const mine = bookings.filter((b) => b.who === user.email).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.h - b.h));
  const when = (d) => (d === t0 ? 'Today' : d === addDays(t0, 1) ? 'Tomorrow' : fmtDate(d));

  return (<>
    {manage}
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <div className="tabs" style={{ flex: 1, minWidth: 0 }}>
        {dayTabs.map((d, i) => <button type="button" key={d} className={'tab ' + (day === i ? 'on' : '')} data-day={i} onClick={() => setDay(i)}>{i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : fmtDate(d)}</button>)}
      </div>
      {places.length > 0 && <select id="rmPlace" aria-label="Place" value={place} onChange={(e) => setPlace(e.target.value)}><option value="all">All places</option>{places.map((p) => <option key={p} value={p}>{p}</option>)}</select>}
    </div>
    <p className="small muted" style={{ margin: 0 }} id="rmNote">{booker ? 'Open 24 hours, every day. Tap a free slot to book, and check in when you arrive.' : 'You can see which rooms are free. Only team leaders and HQ can book a room: ask your team leader.'}</p>
    <div className="split">
      <div className="card rg-wrap"><div className="rg" style={{ gridTemplateColumns: `72px repeat(${Math.max(1, shownRooms.length)}, minmax(120px, 1fr))` }}>{cells}</div>{!shownRooms.length && <p className="small muted">No rooms at this place.</p>}</div>
      {(booker || mine.length > 0) && <div className="card">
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
      </div>}
    </div>
    <BookModal key={slot ? slot.room.id + slot.h + day : 'none'} slot={slot} date={date} dayName={day === 0 ? 'Today' : day === 1 ? 'Tomorrow' : fmtDate(date)} bookings={bookings} user={user} onClose={() => setSlot(null)} toast={toast} />
  </>);
}
