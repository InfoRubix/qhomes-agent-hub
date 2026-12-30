'use client';
// In-app reminders (no email or WhatsApp yet).
//   1. Inactive agents: no activity for INACTIVE_DAYS days. HQ sees them with their team leader,
//      so HQ can ask the leader why.
//   2. Academy: no lesson watched for ACADEMY_DAYS days. The agent sees it on their dashboard; HQ sees a list.
//   reminders/{kind}__{gmail} { kind: 'inactive' | 'academy', who, last, by, at }   HQ only (firestore.rules)
//      "Handled" by HQ. It stays handled while the agent's last activity date is still `last`;
//      once they are active again and later fall inactive again, the reminder comes back.
//
import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, getDocs, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { daysBetween, today } from './dates';

// THE RULES (not confirmed by the client yet). Change the numbers or what counts here, and only here.
export const INACTIVE_DAYS = 60;
export const ACADEMY_DAYS = 30;
// Active = signed in, checked in (present or late), or recorded a listing, lead, deal or lesson.
// Each source gives the latest 'YYYY-MM-DD' date for one person.
export const ACTIVITY = {
  'Signed in': (d, email) => (d.profiles.find((p) => p.id === email) || {}).seen,
  'Checked in': (d, email) => latest(d.att.filter((a) => a.who === email && (a.m === 'P' || a.m === 'L')).map((a) => a.d)),
  'Listing': (d, email) => latest(d.listings.filter((l) => l.agent === email).map((l) => l.date)),
  'Lead': (d, email) => latest(d.leads.filter((l) => l.agent === email).map((l) => l.d)),
  'Deal': (d, email) => latest(d.deals.filter((x) => x.agent === email).map((x) => x.d)),
  'Lesson': (d, email) => lastLesson(d.progress.find((p) => p.id === email)),
};


const latest = (list) => list.filter((x) => typeof x === 'string' && x).sort().pop() || '';
// The last day this person watched any Academy lesson ('' if never).
export const lastLesson = (prog) => latest(Object.values((prog && prog.lessons) || {}).map((r) => r && r.w));

// Who reminders are about: agents who can sign in (not HQ, not team leaders, not suspended).
const counted = (u) => u.role === 'agent' && u.status !== 'Suspended' && u.status !== 'Inactive';
const leaderOfTeam = (users, team) => (team ? users.find((u) => u.role === 'leader' && u.team === team) : null);
const since = (d, t0) => (d ? Math.max(0, daysBetween(d, t0)) : null);

// Last activity for one person: { last, what } ('' when nothing was ever recorded).
export function lastActivity(d, email) {
  let last = '', what = '';
  Object.entries(ACTIVITY).forEach(([k, f]) => { const x = f(d, email) || ''; if (x > last) { last = x; what = k; } });
  return { last, what };
}

// Is this agent's Academy idle? For the agent's own dashboard. Returns days since the last lesson
// (or since joining, if they never watched one), or null when there is no reminder.
export function academyIdleDays(user, progress, t0 = today()) {
  const last = lastLesson(progress) || user.joined || '';
  const n = since(last, t0);
  return n != null && n >= ACADEMY_DAYS ? n : null;
}

// Every reminder for HQ. d = { users, profiles, att, listings, leads, deals, progress, handled, hasLessons }
export function buildReminders(d, t0 = today()) {
  const out = [];
  const handled = new Map((d.handled || []).map((h) => [h.id, h]));
  d.users.filter(counted).forEach((u) => {
    const ld = leaderOfTeam(d.users, u.team);
    const base = { email: u.email, name: u.name || u.email, team: u.team || '', branch: u.branch || '', leader: ld ? ld.name || ld.email : '', leaderEmail: ld ? ld.email : '' };
    // 1. inactive
    const a = lastActivity(d, u.email);
    const ref1 = a.last || u.joined || '';
    const n1 = since(ref1, t0);
    if (n1 != null && n1 >= INACTIVE_DAYS) out.push({ ...base, kind: 'inactive', id: 'inactive__' + u.email, last: a.last, what: a.what, days: n1 });
    // 2. Academy
    if (d.hasLessons) {
      const l = lastLesson(d.progress.find((p) => p.id === u.email));
      const n2 = since(l || u.joined || '', t0);
      if (n2 != null && n2 >= ACADEMY_DAYS) out.push({ ...base, kind: 'academy', id: 'academy__' + u.email, last: l, what: 'Lesson', days: n2 });
    }
  });
  out.forEach((r) => { const h = handled.get(r.id); r.handled = h && h.last === (r.last || '') ? h : null; });
  return out.sort((x, y) => y.days - x.days || x.name.localeCompare(y.name));
}

/* ---------- HQ: load once, share between the menu badge and the reminders page ---------- */
const map = (s) => s.docs.map((x) => ({ id: x.id, ...x.data() }));
const all = (col) => getDocs(collection(db, col)).then(map).catch((e) => { console.warn(col, e.code || e.message); return []; });
let store = null, loadedAt = 0, loading = null;
const subs = new Set();
async function load() {
  if (loading) return loading;
  loading = (async () => {
    const [usersRaw, profiles, att, listings, leads, deals, progress, handled, lessons] = await Promise.all(
      ['users', 'profiles', 'attendance', 'listings', 'leads', 'deals', 'progress', 'reminders', 'lessons'].map(all));
    const users = usersRaw.map((u) => ({ email: u.id, ...u }));
    store = buildReminders({ users, profiles, att, listings, leads, deals, progress, handled, hasLessons: lessons.length > 0 });
    loadedAt = Date.now();
    subs.forEach((f) => f(store));
  })().finally(() => { loading = null; });
  return loading;
}
// on: only HQ loads them. Refreshes when older than 10 minutes.
export function useHqReminders(on) {
  const [list, setList] = useState(on ? store : null);
  useEffect(() => {
    if (!on) return undefined;
    subs.add(setList);
    if (!store || Date.now() - loadedAt > 10 * 60000) load(); else setList(store);
    return () => { subs.delete(setList); };
  }, [on]);
  return { list, refresh: load };
}
export const openReminders = (list) => (list || []).filter((r) => !r.handled);

export async function markHandled(me, r) {
  await setDoc(doc(db, 'reminders', r.id), { kind: r.kind, who: r.email, last: r.last || '', by: me.email, byName: me.name || '', at: Date.now(), d: today() });
  await load();
}
export async function undoHandled(r) {
  await deleteDoc(doc(db, 'reminders', r.id));
  await load();
}
