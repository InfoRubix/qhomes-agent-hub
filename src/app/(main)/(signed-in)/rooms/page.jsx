'use client';
// /rooms: office meeting rooms, open 24 hours, bookable up to BOOK_DAYS (90) days ahead, once or repeating.
// Pick a day with the week strip (‹ › move a week) or the date box. Day hours show by default.
// HQ adds rooms and sets each
// room's place. Everyone sees the rooms and bookings; only team leaders and HQ can book.
import { useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import Modal from '@/components/Modal';
import MoreMenu from '@/components/MoreMenu';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { fmtDate, today } from '@/lib/dates';
import {
  BOOK_DAYS, DAY_FROM, DAY_TO, MAX_LEN, addRoom, book, canBook, cancelBooking, checkIn, clashes, hourLabel, partOn, placesOf, removeRoom,
  updateRoom, useBookings, useRooms,
} from '@/lib/rooms';

const addDays = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const failMsg = (e) => (e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message);

function ManageRooms({ rooms, toast }) {
  const [n, setN] = useState('');
  const [cap, setCap] = useState('6');
  const [place, setPlace] = useState('');
  const [gone, setGone] = useState(null);
  const [ed, setEd] = useState(null); // { r, n, cap, place, err, busy }
  const places = placesOf(rooms);
  const add = async () => {
    const name = n.trim(), c = Math.round(+cap);
    if (!name || !(c >= 1 && c <= 100)) { toast('Give the room a name and 1 to 100 people.'); return; }
    if (!place.trim()) { toast('Add the place, e.g. the office the room is in.'); return; }
    try { await addRoom(name, c, place.trim()); setN(''); toast(name + ' added.'); } catch (e) { toast(failMsg(e)); }
  };
  const saveEdit = async () => {
    const name = ed.n.trim(), c = Math.round(+ed.cap), p = ed.place.trim();
    if (!name || !(c >= 1 && c <= 100)) { setEd({ ...ed, err: 'Give the room a name and 1 to 100 people.' }); return; }
    if (!p) { setEd({ ...ed, err: 'Add the place, e.g. the office the room is in.' }); return; }
    setEd({ ...ed, busy: true, err: '' });
    try { await updateRoom(ed.r, { n: name, cap: c, place: p }); toast(name + ' saved.'); setEd(null); } catch (e) { setEd({ ...ed, busy: false, err: failMsg(e) }); }
  };
  return (
    <div className="card">
      <div className="hd"><h3>Rooms</h3><span className="small muted">Only HQ sees this</span></div>
      <ul className="list-reset">
        {rooms.map((r) => (
          <li className="task" key={r.id}>
            <span className="tname"><b style={{ fontWeight: 600 }}>{r.n}</b><div className="small muted">{r.cap} people{r.place ? ' · ' + r.place : ' · no place yet'}</div></span>
            <MoreMenu id={'r:' + r.id} label={'More for ' + r.n} items={[
              { label: 'Edit', act: 'edit', icon: 'edit', onClick: () => setEd({ r, n: r.n, cap: String(r.cap), place: r.place || '', err: '', busy: false }) },
              { label: 'Remove', act: 'remove', icon: 'trash', red: true, onClick: () => setGone(r) },
            ]} />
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
      <Modal open={!!ed} onClose={() => setEd(null)} label="Edit room">
        {ed && <>
          <h3>Edit {ed.r.n}</h3>
          <label className="field" htmlFor="rmEdN">Room name<input id="rmEdN" maxLength={60} value={ed.n} onChange={(e) => setEd({ ...ed, n: e.target.value, err: '' })} /></label>
          <div className="grid g2">
            <label className="field" htmlFor="rmEdP">Place<input id="rmEdP" list="rmPlaces" maxLength={60} value={ed.place} onChange={(e) => setEd({ ...ed, place: e.target.value, err: '' })} placeholder="e.g. Bangi office" /></label>
            <label className="field" htmlFor="rmEdC">People<input id="rmEdC" type="number" min="1" max="100" value={ed.cap} onChange={(e) => setEd({ ...ed, cap: e.target.value, err: '' })} /></label>
          </div>
          <p className="small muted" style={{ margin: 0 }}>Bookings for this room stay and show the new details.</p>
          <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>{ed.err}</p>
          <div className="row"><button type="button" className="btn" data-close>Cancel</button>
            <button type="button" className="btn primary" id="rmEdOk" disabled={ed.busy} onClick={saveEdit}>{ed.busy ? 'Saving…' : 'Save'}</button></div>
        </>}
      </Modal>
      <Modal open={!!gone} onClose={() => setGone(null)} label="Remove room">
        <h3>Remove {gone ? gone.n : ''}?</h3>
        <p className="small muted" style={{ margin: 0 }}>Nobody can book it any more. Existing bookings stay in people&apos;s lists until they pass.</p>
        <div className="row"><button type="button" className="btn" data-close>Cancel</button>
          <button type="button" className="btn danger" id="rmDelOk" onClick={async () => { try { await removeRoom(gone); toast('Room removed.'); } catch (e) { toast(failMsg(e)); } setGone(null); }}>Remove</button></div>
      </Modal>
    </div>
  );
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dow = (d) => DOW[new Date(d + 'T00:00:00').getDay()];
const mondayOf = (d) => { const n = new Date(d + 'T00:00:00').getDay(); return addDays(d, n === 0 ? -6 : 1 - n); };

// Book one slot, optionally repeating every day or every week. Dates that clash (or are too far ahead) are skipped.
function BookModal({ slot, date, last, bookings, user, onClose, toast }) {
  const [len, setLen] = useState('1');
  const [why, setWhy] = useState('');
  const [rep, setRep] = useState('none');
  const [times, setTimes] = useState('4');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (!slot) return null;
  const { room, h } = slot;
  const step = rep === 'day' ? 1 : 7;
  const dates = rep === 'none' ? [date] : Array.from({ length: +times }, (_, i) => addDays(date, i * step)).filter((d) => d <= last);
  const save = async () => {
    const L = +len, w = why.trim();
    if (!w) { setErr('Add a purpose, so others know what the room is for.'); return; }
    const free = dates.filter((d) => !clashes(bookings, d, room.id, h, L));
    const skipped = dates.filter((d) => !free.includes(d));
    if (!free.length) { setErr(rep === 'none' ? 'That time overlaps another booking. Pick a shorter booking or another slot.' : 'Every one of those times is already booked.'); return; }
    setBusy(true);
    try {
      for (const d of free) await book(user, { date: d, room: room.id, h, len: L, why: w });
      toast(rep === 'none' ? room.n + ' booked.' : `${room.n} booked ${free.length} time${free.length > 1 ? 's' : ''}` + (skipped.length ? ` · skipped ${skipped.map(fmtDate).join(', ')} (already booked)` : '') + '.');
      onClose();
    } catch (e) { setErr(failMsg(e)); setBusy(false); }
  };
  const maxTimes = rep === 'day' ? 14 : 12;
  return (
    <Modal open onClose={onClose} label="Book room">
      <h3>Book {room.n}</h3>
      <p className="muted small" style={{ margin: 0 }}>{dow(date)}, {fmtDate(date)} · from {hourLabel(h)} · up to {room.cap} people{room.place ? ' · ' + room.place : ''}</p>
      <label className="field" htmlFor="bkLen">How long
        <select id="bkLen" value={len} onChange={(e) => setLen(e.target.value)}>{Array.from({ length: MAX_LEN }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} hour{n > 1 ? 's' : ''} · until {hourLabel(h + n)}</option>)}</select>
      </label>
      <label className="field" htmlFor="bkWhy">Purpose<input id="bkWhy" maxLength={120} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="e.g. Client meeting, Taman Seri Putra" /></label>
      <div className="grid g2">
        <label className="field" htmlFor="bkRep">Repeat
          <select id="bkRep" value={rep} onChange={(e) => { setRep(e.target.value); setTimes(e.target.value === 'day' ? '5' : '4'); }}>
            <option value="none">Only this day</option>
            <option value="day">Every day</option>
            <option value="week">Every week ({dow(date)})</option>
          </select>
        </label>
        {rep !== 'none' && (
          <label className="field" htmlFor="bkTimes">How many {rep === 'day' ? 'days' : 'weeks'}
            <select id="bkTimes" value={times} onChange={(e) => setTimes(e.target.value)}>{Array.from({ length: maxTimes - 1 }, (_, i) => i + 2).map((n) => <option key={n} value={n}>{n} {rep === 'day' ? 'days' : 'weeks'}</option>)}</select>
          </label>
        )}
      </div>
      {rep !== 'none' && <p className="small muted" style={{ margin: 0 }} id="bkDates">{dates.length} booking{dates.length > 1 ? 's' : ''}: {fmtDate(dates[0])} to {fmtDate(dates[dates.length - 1])}. Any date already taken is skipped.</p>}
      <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>{err}</p>
      <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn primary" id="bkOk" disabled={busy} onClick={save}>{busy ? 'Booking…' : rep === 'none' ? 'Book room' : `Book ${dates.length} times`}</button></div>
    </Modal>
  );
}

export default function RoomsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const t0 = today();
  const last = addDays(t0, BOOK_DAYS - 1);
  const { rooms, error } = useRooms();
  const bookings = useBookings(addDays(t0, -1)); // from yesterday: a late booking can run past midnight into today
  const [date, setDate] = useState(t0);
  const [week, setWeek] = useState(mondayOf(t0));
  const [allHours, setAllHours] = useState(false);
  const [place, setPlace] = useState('all');
  const [roomId, setRoomId] = useState(null); // null = overview of all rooms; a room id = that room's hours
  const booker = canBook(user);
  const [slot, setSlot] = useState(null);
  const isHQ = user.role === 'hq';
  const busyDays = useMemo(() => new Set((bookings || []).map((b) => b.date)), [bookings]);

  if (error) return <div className="card"><h3>Could not open the meeting rooms</h3><p className="muted">{error.code === 'permission-denied' ? 'No permission. The newest firestore.rules must be published in Firebase.' : error.message}</p></div>;
  if (!rooms || !bookings) return <div className="muted" style={{ padding: 24 }}>Loading…</div>;

  const manage = isHQ ? <ManageRooms rooms={rooms} toast={toast} /> : null;
  if (!rooms.length) {
    return (<>{manage}<div className="card"><h3>No meeting rooms yet</h3><p className="muted" style={{ margin: '6px 0 0' }}>{isHQ ? 'Add the office rooms above. Team leaders can then book them here.' : 'HQ hasn\'t added the office meeting rooms yet.'}</p></div></>);
  }

  const go = (d) => { const x = d < t0 ? t0 : d > last ? last : d; setDate(x); setWeek(mondayOf(x)); };
  const isToday = date === t0;
  const places = placesOf(rooms);
  const shownRooms = place === 'all' ? rooms : rooms.filter((r) => (r.place || '') === place);
  const nowH = new Date().getHours();
  const partsOf = (r) => bookings.flatMap((b) => { const p = b.room === r.id && partOn(b, date); return p ? [{ b, ...p }] : []; }).sort((x, y) => x.from - y.from);
  const countText = (ps) => (ps.length ? `${ps.length} booking${ps.length > 1 ? 's' : ''} · ${ps.reduce((n, p) => n + p.to - p.from, 0)} h booked` : 'No bookings');
  // Overview when there is more than one room; a single room opens straight away.
  const canOverview = shownRooms.length > 1;
  const room = shownRooms.find((r) => r.id === roomId) || (canOverview ? null : shownRooms[0] || null);

  // One room card: who booked, how full the day is, free or in use now.
  const card = (r) => {
    const ps = partsOf(r);
    const a = Math.min(DAY_FROM, ...ps.map((p) => p.from)), z = Math.max(DAY_TO, ...ps.map((p) => p.to));
    const now = isToday ? ps.find((p) => nowH >= p.from && nowH < p.to) : null;
    const next = ps.find((p) => !isToday || p.from > nowH);
    const names = [...new Set(ps.map((p) => p.b.whoName))];
    return (
      <button type="button" key={r.id} className="card rmcard" data-room={r.id} onClick={() => setRoomId(r.id)}>
        <div className="rmcard-hd">
          <span className="rmicon" aria-hidden="true"><Icon name="door" /></span>
          <div className="rmcard-name"><b>{r.n}</b><span className="small muted">{r.cap} people{r.place ? ' · ' + r.place : ''}</span></div>
          {isToday && (now ? <span className="chip bad">In use now</span> : <span className="chip good">Free now</span>)}
        </div>
        <div className="rmbar" aria-hidden="true">
          {ps.map((p) => <i key={p.b.id} className={p.b.who === user.email ? 'mine' : ''} style={{ left: ((p.from - a) / (z - a)) * 100 + '%', width: ((p.to - p.from) / (z - a)) * 100 + '%' }} />)}
          {isToday && nowH >= a && nowH < z && <em style={{ left: ((nowH + new Date().getMinutes() / 60 - a) / (z - a)) * 100 + '%' }} />}
        </div>
        <div className="rmbar-l small muted"><span>{hourLabel(a).replace(':00', '')}</span><span>{hourLabel(z).replace(':00', '')}</span></div>
        <div className="rmcard-ft">
          <span className="rmcount" data-count={ps.length}><b>{countText(ps)}</b>{names.length ? <span className="small muted"> · {names.slice(0, 2).join(', ')}{names.length > 2 ? ` +${names.length - 2} more` : ''}</span> : null}</span>
          <span className="small muted">{now ? `Until ${hourLabel(now.to)}` : next ? `Next: ${hourLabel(next.from)}` : ''}</span>
        </div>
        <span className="rmcard-go small">{booker ? 'View hours & book ›' : 'View hours ›'}</span>
      </button>
    );
  };

  // The hour grid for the chosen room.
  const parts = room ? partsOf(room) : [];
  let lo = allHours ? 0 : Math.min(DAY_FROM, ...parts.map((p) => p.from));
  let hi = allHours ? 24 : Math.max(DAY_TO, ...parts.map((p) => p.to));
  const hidPast = isToday && !allHours && nowH > lo;
  if (hidPast) lo = Math.min(nowH, ...parts.filter((p) => p.to > nowH).map((p) => p.from));
  if (lo >= hi) hi = Math.min(24, lo + 1);
  const hours = Array.from({ length: hi - lo }, (_, i) => lo + i);
  const cells = [];
  if (room) {
    hours.forEach((h, hi2) => {
      cells.push(<div key={'t' + h} className="rg-t num" style={{ gridColumn: 1, gridRow: hi2 + 1 }}>{hourLabel(h)}</div>);
      const r = room;
      const hit = parts.find((p) => h >= p.from && h < p.to);
      const start = hit ? Math.max(hit.from, lo) : h;
      if (hit && start !== h) return;
      const span = hit ? Math.min(hit.to, hi) - start : 1;
      const pos = { gridColumn: 2, gridRow: hit ? `${hi2 + 1} / span ${span}` : hi2 + 1 };
      const past = isToday && h < nowH;
      if (hit) {
        const b = hit.b;
        cells.push(<div key={r.id + h} className={'slot taken ' + (b.who === user.email ? 'mine' : '')} style={pos} data-taken={b.id}><b>{b.whoName}</b><span>{b.why}</span><span className="num">{b.date !== date ? 'From ' + (b.date < date ? 'the day before' : fmtDate(b.date)) + ', ' : ''}{hourLabel(b.h)} to {hourLabel(b.h + b.len)}</span></div>);
      } else if (booker && !past) {
        cells.push(<button type="button" key={r.id + h} className="slot free" style={pos} data-book={r.id + '|' + h} aria-label={`Book ${r.n} at ${hourLabel(h)}`} onClick={() => setSlot({ room: r, h })}><span>+ Book</span></button>);
      } else {
        cells.push(<div key={r.id + h} className={'slot free off' + (past ? ' past' : '')} style={pos} aria-hidden="true" />);
      }
    });
  }
  const strip = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const mine = bookings.filter((b) => b.who === user.email).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.h - b.h));
  const when = (d) => (d === t0 ? 'Today' : d === addDays(t0, 1) ? 'Tomorrow' : dow(d) + ', ' + fmtDate(d));
  const side = booker || mine.length > 0;

  // Layout: HQ gets [Rooms | My bookings] on top; others get [day picker | My bookings]. Rooms below, full width.
  const navCard = (
    <div className="card rmnav">
      <div className="rmnav-top">
        <div className="rmnav-day">
          <span className="rmkick"><Icon name="cal" /> Choose a day</span>
          <b id="rmDay">{when(date)}</b>
          <span className="small muted">{isToday || date === addDays(t0, 1) ? dow(date) + ', ' + fmtDate(date) : ''}</span>
        </div>
        <div className="rmnav-tools">
          {!isToday && <button type="button" className="btn sm" id="rmToday" onClick={() => go(t0)}>Today</button>}
          <label className="rmdate" title="Pick a date">
            <span className="sr-only">Pick a date</span>
            <input type="date" id="rmDate" value={date} min={t0} max={last} onChange={(e) => e.target.value && go(e.target.value)} />
          </label>
          {places.length > 0 && <select id="rmPlace" aria-label="Place" value={place} onChange={(e) => setPlace(e.target.value)}><option value="all">All places</option>{places.map((p) => <option key={p} value={p}>{p}</option>)}</select>}
        </div>
      </div>
      <div className="rmweek">
        <button type="button" className="btn sm ghost rmarrow" id="rmPrev" aria-label="Previous week" disabled={week <= mondayOf(t0)} onClick={() => setWeek(addDays(week, -7))}>‹</button>
        <div className="rmdays">
          {strip.map((d) => {
            const off = d < t0 || d > last;
            return (
              <button type="button" key={d} className={'rmd' + (d === date ? ' on' : '') + (d === t0 ? ' today' : '')} disabled={off}
                data-date={d} data-day={off ? undefined : Math.round((Date.parse(d) - Date.parse(t0)) / 864e5)} onClick={() => setDate(d)}>
                <span>{dow(d)}</span><b>{+d.slice(8)}</b>{busyDays.has(d) && !off ? <i aria-label="has bookings" /> : <i className="no" />}
              </button>
            );
          })}
        </div>
        <button type="button" className="btn sm ghost rmarrow" id="rmNext" aria-label="Next week" disabled={addDays(week, 7) > last} onClick={() => setWeek(addDays(week, 7))}>›</button>
      </div>
      <p className="small muted" style={{ margin: 0 }} id="rmNote">{booker ? `Tap a free slot to book. You can book up to ${BOOK_DAYS} days ahead (until ${fmtDate(last)}), once or repeating, and check in when you arrive.` : 'You can see which rooms are free. Only team leaders and HQ can book a room: ask your team leader.'}</p>
    </div>
  );
  const myBox = (
    <div className="card rmmine">
        <div className="hd"><h3>My bookings</h3>{mine.length > 0 && <span className="chip navy num">{mine.length}</span>}</div>
        <ul className="list-reset" id="myBookings">
          {mine.map((b) => {
            const r = rooms.find((x) => x.id === b.room) || { n: 'Room removed' };
            return (
              <li className="task" key={b.id}>
                <span className="tname"><button type="button" className="linkbtn" data-bkgo={b.id} onClick={() => { go(b.date); setRoomId(b.room); }}><b style={{ fontWeight: 600 }}>{r.n}</b></button><div className="small muted">{when(b.date)} · {hourLabel(b.h)} to {hourLabel(b.h + b.len)} · {b.why}</div></span>
                {b.in ? <span className="chip good">Checked in</span>
                  : b.date === t0 ? <button type="button" className="btn sm primary" data-bkin={b.id} onClick={async () => { try { await checkIn(b); toast('Checked in. The room is held for you.'); } catch (e) { toast(failMsg(e)); } }}>Check in</button> : null}
                <button type="button" className="btn sm ghost" data-bkx={b.id} onClick={async () => { try { await cancelBooking(b); toast('Booking cancelled. The slot is free again.'); } catch (e) { toast(failMsg(e)); } }}>Cancel</button>
              </li>
            );
          })}
          {!mine.length && <li className="small muted">No bookings yet.</li>}
        </ul>
      </div>
  );
  return (<>
    {manage && (side ? <div className="split rmtop">{manage}{myBox}</div> : manage)}
    {!manage && side ? <div className="split rmtop">{navCard}{myBox}</div> : navCard}
    {room ? (
        <div className="card rg-wrap" id="rmDetail">
          <div className="rmhead">
            {canOverview && <button type="button" className="btn sm ghost" id="rmBack" onClick={() => setRoomId(null)}>‹ All rooms</button>}
            <div><b>{room.n}</b><span className="small muted">{room.cap} people{room.place ? ' · ' + room.place : ''} · {countText(partsOf(room))}</span></div>
          </div>
          <div className="rg" style={{ gridTemplateColumns: '68px minmax(0, 1fr)' }}>{cells}</div>
          <div className="rghours">
            <span className="small muted">{allHours ? 'Showing all 24 hours.' : `Showing ${hourLabel(lo)} to ${hourLabel(hi)}${hidPast ? ' (earlier hours today have passed)' : ''}.`}</span>
            <button type="button" className="btn sm ghost" id="rmHours" onClick={() => setAllHours(!allHours)}>{allHours ? 'Show day hours only' : 'Show all 24 hours'}</button>
          </div>
        </div>
      ) : (
        <div id="rmCards">
          <div className="rmsec"><Icon name="door" /><b>{isToday ? 'Rooms today' : date === addDays(t0, 1) ? 'Rooms tomorrow' : 'Rooms on ' + when(date)}</b><span className="small muted">{shownRooms.length} {shownRooms.length === 1 ? 'room' : 'rooms'} · tap one to see its hours</span></div>
          <div className="rmcards">{shownRooms.map(card)}</div>
          {!shownRooms.length && <div className="card"><p className="small muted" style={{ margin: 0 }}>No rooms at this place.</p></div>}
        </div>
      )}
    <BookModal key={slot ? slot.room.id + slot.h + date : 'none'} slot={slot} date={date} last={last} bookings={bookings} user={user} onClose={() => setSlot(null)} toast={toast} />
  </>);
}
