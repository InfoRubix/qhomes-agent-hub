'use client';
// Events and attendance.
//   events/{eid}      { d, t, k: 'Monday'|'QHomes'|'Manager'|'Friday', team?, prog?, v?, vs?: [venue], time?, by, at }
//                     eid: Monday circle '{d}_monday' · Takwim program '{d}_p_{programId}' · Friday gathering
//                     '{d}_fri_{team}' · copied from the old app '{d}_x_{name}'
//   venueCodes/{eid}  { code, prev, at }  the code inside the venue QR, changed every 30 s by the screen
//                     showing it. Agents cannot read it: they can only check in by scanning the screen.
//                     A program at several venues has one code per venue: venue 0 is {eid}, venue n is {eid}@{n}.
//   attendance/{eid}__{gmail} { ev, d, t, k, team, who, whoName, wteam, wbranch, m: P|L|A|E, how, pic?, code?, by?, at,
//                     vi (venue number), vn (venue name), lead, leadName (the agent's team leader at the time) }
// Check-in (firestore.rules): the agent saves their own 'P' for an event today, with the current venue code
// (QR) or a selfie. A team leader marks their own team; HQ marks anyone.
import { useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, onSnapshot, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { today, daysBetween, fmtDate } from './dates';
import { DOW, venuesOf } from './takwim';

export const ATT = { P: ['Present', 'good'], L: ['Late', 'warn'], A: ['Absent', 'bad'], E: ['Excused', 'grey'] };
export const RULES0 = { turn: 15, min: 3, mon: 60 };
export const MONDAY = 'Monday Full Time Circle';
export const FRIDAY = 'Friday Part Time Gathering';
const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'x';

export const eidOf = (e) => (e.k === 'Monday' ? e.d + '_monday'
  : e.prog ? e.d + '_p_' + e.prog
  : e.k === 'Friday' ? e.d + '_fri_' + slug(e.team)
  : e.d + '_x_' + slug(e.t));
export const attId = (eid, email) => eid + '__' + email;

const addDays = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
export const dowOf = (d) => new Date(d + 'T00:00:00').getDay();
export function nextDow(dow, from) { let d = from || today(); while (dowOf(d) !== dow) d = addDays(d, 1); return d; }
export const shortDay = (d) => `${DOW[dowOf(d)]} ${+d.slice(8)} ${fmtDate(d).split(' ')[1]}`;

// Today's events: the Monday circle on a Monday, and Takwim programs dated today.
export function todaysEvents(programs, user) {
  const t0 = today(), out = [];
  if (dowOf(t0) === 1) out.push({ d: t0, t: MONDAY, k: 'Monday', v: 'Branch offices', time: '9:30 am' });
  (programs || []).filter((p) => p.d === t0 && (!user || user.role === 'hq' || p.k !== 'Manager' || !p.team || p.team === user.team))
    .forEach((p) => out.push({ d: t0, t: p.t, k: p.k, v: p.v, vs: venuesOf(p), time: p.time || '', team: p.team || '', prog: p.id }));
  return out.map((e) => ({ ...e, eid: eidOf(e) }));
}
// The next two weeks for an agent: next Monday circle, then Takwim programs. Open on the day.
export function upcoming(programs, user, mine) {
  const t0 = today(), end = addDays(t0, 14);
  const out = [{ d: nextDow(1), t: MONDAY, k: 'Monday', v: user.branch ? user.branch + ' office' : 'Branch office', time: '9:30 am' }];
  (programs || []).filter((p) => p.d >= t0 && p.d <= end && (p.k !== 'Manager' || !p.team || p.team === user.team))
    .forEach((p) => out.push({ d: p.d, t: p.t, k: p.k, v: p.v, vs: venuesOf(p), time: p.time || '', team: p.team || '', prog: p.id }));
  out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  return out.map((e) => {
    const eid = eidOf(e), r = (mine || []).find((x) => x.ev === eid);
    return { ...e, eid, dl: fmtDate(e.d) + (e.d === t0 ? ' (today)' : ''), done: r && (r.m === 'P' || r.m === 'L') ? (r.how || 'Checked in') : '', open: e.d === t0 };
  });
}

/* ---------- reading ---------- */
const map = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
const listen = (q, set) => onSnapshot(q, (s) => set(map(s)), (e) => { console.error(e); set([]); });
export function useMyAttendance(email) {
  const [list, setList] = useState(null);
  useEffect(() => (email ? listen(query(collection(db, 'attendance'), where('who', '==', email)), (l) => setList(l.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0)))) : undefined), [email]);
  return list;
}
export function useTeamAttendance(team) {
  const [list, setList] = useState(null);
  useEffect(() => (team ? listen(query(collection(db, 'attendance'), where('wteam', '==', team)), setList) : undefined), [team]);
  return list;
}
export function useAllAttendance(on = true) {
  const [list, setList] = useState(null);
  useEffect(() => (on ? listen(collection(db, 'attendance'), setList) : undefined), [on]);
  return list;
}
// team: a team leader may only list their own team's check-ins.
export function useEventCheckins(eid, team) {
  const [list, setList] = useState(null);
  useEffect(() => {
    if (!eid) return undefined;
    const q = team ? query(collection(db, 'attendance'), where('ev', '==', eid), where('wteam', '==', team)) : query(collection(db, 'attendance'), where('ev', '==', eid));
    return listen(q, (l) => setList(l.sort((a, b) => (a.at || 0) - (b.at || 0))));
  }, [eid, team]);
  return list;
}
export function useEvents() {
  const [list, setList] = useState(null);
  useEffect(() => listen(collection(db, 'events'), (l) => setList(l.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)))), []);
  return list;
}

/* ---------- writing ---------- */
// Makes sure the event record exists (the first check-in or the QR screen creates it).
export async function ensureEvent(user, e) {
  const eid = e.eid || eidOf(e);
  const ref = doc(db, 'events', eid);
  const s = await getDoc(ref);
  if (s.exists()) return eid;
  const rec = { d: e.d, t: e.t, k: e.k, by: user.email, at: Date.now() };
  if (e.team) rec.team = e.team;
  if (e.prog) rec.prog = e.prog;
  if (e.v) rec.v = e.v;
  if (e.vs && e.vs.length > 1) rec.vs = e.vs;
  if (e.time) rec.time = e.time;
  await setDoc(ref, rec);
  return eid;
}

const rid = () => Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 8);
// The screen showing the venue QR: a new code every 30 s; the previous one still works for one more turn.
export const codeId = (eid, vi) => (vi ? eid + '@' + vi : eid);
export async function rotateCode(eid, prev, vi = 0) {
  const code = rid();
  await setDoc(doc(db, 'venueCodes', codeId(eid, vi)), { code, prev: prev || '', at: Date.now() });
  return code;
}
export const venueLink = (eid, code, vi = 0) => `${typeof location !== 'undefined' ? location.origin : ''}/attendance#ci=${encodeURIComponent(eid)}.${code}${vi ? '.' + vi : ''}`;
// The venues of an event (one, unless the Takwim program has several).
export const eventVenues = (ev) => (ev && Array.isArray(ev.vs) && ev.vs.length ? ev.vs : [(ev && ev.v) || '']);
export const agentLink = (email) => `${typeof location !== 'undefined' ? location.origin : ''}/team#ag=${encodeURIComponent(email)}`;
// Reads a scanned QR. Returns { kind: 'ci', eid, code, vi } or { kind: 'ag', email } or null.
export function parseCode(text) {
  const s = String(text || '');
  let m = s.match(/#ci=([^.\s#]+)\.([a-z0-9]+)(?:\.(\d{1,2}))?/i);
  if (m) return { kind: 'ci', eid: decodeURIComponent(m[1]), code: m[2], vi: m[3] ? +m[3] : 0 };
  m = s.match(/#ag=([^\s#]+)/i);
  if (m) return { kind: 'ag', email: decodeURIComponent(m[1]).toLowerCase() };
  return null;
}

const whoOf = (u) => ({ who: u.email, whoName: u.name, wteam: u.team || '', wbranch: u.branch || '' });
// The team leader of a team, from the staff list (profiles). Remembered for the visit.
const leadCache = {};
export function leaderOf(team) {
  if (!team) return Promise.resolve(null);
  if (!(team in leadCache)) {
    leadCache[team] = getDocs(query(collection(db, 'profiles'), where('team', '==', team), where('role', '==', 'leader')))
      .then((s) => (s.empty ? null : { email: s.docs[0].id, name: s.docs[0].data().name || s.docs[0].id }))
      .catch(() => { delete leadCache[team]; return null; });
  }
  return leadCache[team];
}
const leadOf = async (team) => { const l = await leaderOf(team); return l ? { lead: l.email, leadName: l.name } : { lead: '', leadName: '' }; };
const venueOf = (ev, vi) => { const vs = eventVenues(ev); const i = vi >= 0 && vi < vs.length ? vi : 0; return { vi: i, vn: vs[i] || '' }; };
const evFields = (ev) => ({ ev: ev.eid || ev.id, d: ev.d, t: ev.t, k: ev.k, team: ev.team || '' });
const nowT = () => new Date().toLocaleTimeString('en-MY', { hour: 'numeric', minute: '2-digit' });

// Agent: check in by scanning the venue QR.
export async function checkInQR(user, p) {
  const es = await getDoc(doc(db, 'events', p.eid));
  if (!es.exists()) return { msg: 'That event is not open for check-in. Ask HQ to show the venue QR again.' };
  const ev = { eid: p.eid, ...es.data() };
  if (ev.d !== today()) return { msg: 'That QR is for ' + fmtDate(ev.d) + ', not today.' };
  const ref = doc(db, 'attendance', attId(p.eid, user.email));
  const old = await getDoc(ref).catch(() => null);
  if (old && old.exists()) return { ok: true, already: true, ev, msg: 'You are already checked in for ' + ev.t + '.' };
  try {
    await setDoc(ref, { ...evFields(ev), ...whoOf(user), ...venueOf(ev, p.vi || 0), ...(await leadOf(user.team)), m: 'P', how: 'Venue QR · ' + nowT(), code: p.code, at: Date.now() });
  } catch (e) {
    if (e.code === 'permission-denied') return { msg: 'This code has expired. Scan the code on the screen now. It changes every 30 seconds.' };
    throw e;
  }
  return { ok: true, ev, msg: 'Checked in for ' + ev.t + '.' };
}
// Agent: check in with a selfie (no QR screen at the venue).
export async function checkInSelfie(user, e, pic, vi = 0) {
  const eid = await ensureEvent(user, e);
  await setDoc(doc(db, 'attendance', attId(eid, user.email)), { ...evFields({ ...e, eid }), ...whoOf(user), ...venueOf(e, vi), ...(await leadOf(user.team)), m: 'P', how: 'Selfie · ' + nowT(), pic, at: Date.now() });
}
// Leader / HQ: mark several people at once. marks: { gmail: 'P'|'L'|'A'|'E' }, people: [{ email, name, team, branch }]
export async function takeAttendance(me, e, marks, people) {
  const eid = await ensureEvent(me, e);
  const rows = Object.entries(marks).map(([email, m]) => [people.find((x) => x.email === email), m]).filter(([p, m]) => p && m);
  const leads = {};
  for (const [p] of rows) {
    if (p.team in leads) continue;
    leads[p.team] = me.role === 'leader' && p.team === me.team ? { lead: me.email, leadName: me.name } : await leadOf(p.team);
  }
  const b = writeBatch(db);
  rows.forEach(([p, m]) => {
    b.set(doc(db, 'attendance', attId(eid, p.email)), { ...evFields({ ...e, eid }), ...whoOf(p), ...(leads[p.team] || {}), m, how: 'Marked by ' + me.first, by: me.email, at: Date.now() });
  });
  await b.commit();
  return eid;
}
export const setMark = (r, m) => updateDoc(doc(db, 'attendance', r.id), { m });

/* ---------- numbers ---------- */
// Rate = (present + late) / (present + late + absent); excused is left out.
export function attStats(recs) {
  const c = { P: 0, L: 0, A: 0, E: 0 };
  (recs || []).forEach((x) => { if (c[x.m] != null) c[x.m]++; });
  const base = c.P + c.L + c.A;
  return { ...c, total: (recs || []).length, rate: base ? (c.P + c.L) / base : null };
}
export const went = (x) => x.m === 'P' || x.m === 'L';

// One person's Monday record over the last n Mondays that were held (an event record exists):
// a held Monday without their check-in counts as absent, unless they joined after it.
export function mondayMarks(email, mine, events, n = 12, joined) {
  const held = (events || []).filter((e) => e.k === 'Monday' && e.d <= today() && (!joined || e.d >= joined)).map((e) => e.id || eidOf(e));
  const out = [];
  for (let i = held.length - 1; i >= 0 && out.length < n; i--) {
    const r = (mine || []).find((x) => x.ev === held[i] && x.who === email);
    if (r && r.m === 'E') continue;
    out.push(r ? r.m : 'A');
  }
  return out;
}
// At risk: Monday circle under the rule over the last 4+ held Mondays, or Academy slow during onboarding.
export function atRisk(members, att, events, rules, academyOf) {
  const R = { ...RULES0, ...(rules || {}) };
  return members.filter((m) => m.status !== 'Suspended' && m.status !== 'Inactive').map((m) => {
    const ms = mondayMarks(m.email, att, events, 8, m.joined);
    const ok = ms.filter((x) => x === 'P' || x === 'L').length;
    if (ms.length >= 4 && ok / ms.length < R.mon / 100) return { m, why: `Monday circle at ${Math.round(ok / ms.length * 100)}% over the last ${ms.length} weeks, under the ${R.mon}% rule` };
    const ac = academyOf ? academyOf(m.email) : null;
    const days = m.joined ? daysBetween(m.joined, today()) : 0;
    if (ac != null && ac < 50 && days > 21 && days < 120) return { m, why: `Academy at ${ac}% after ${days} days` };
    return null;
  }).filter(Boolean);
}
export const quarterStart = (t0 = today()) => `${t0.slice(0, 4)}-${String(Math.floor((+t0.slice(5, 7) - 1) / 3) * 3 + 1).padStart(2, '0')}-01`;
