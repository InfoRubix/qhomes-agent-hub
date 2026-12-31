'use client';
// Challenges, points, proof and leader verifications.
//   challenges/{id}   { name, start, end, scope ('All branches' | '<branch> branch' | team name), reward,
//                       status: 'Draft' | 'Live' | 'Ended', tasks: [{ t, type, pts, trig? }], by, at,
//                       agents: [gmail] (empty or missing = everyone in the scope; otherwise only these agents),
//                       must: true = Mandatory, false/missing = Optional, poster: photo id (photos/{id}) or '' }
//   points/{c}__{ti}__{gmail}        { a (gmail), aName, team, branch, c, ti, t, p, d, src, ref, at }
//   submissions/{c}__{ti}__{gmail}   { a, aName, team, c, cName, ti, t, kind: 'link'|'upload', val, file?, note, pts,
//                                      state: 'pending'|'approved'|'rejected', d, at }
//   verifications/{c}__{ti}__{gmail} { a, aName, team, c, ti, t, p, st: 'pending'|'verified', d, vd?, by? }
// One task gives points once: the points id is fixed per challenge, task and person.
// Points are only saved when the database can check them (firestore.rules):
//   upload / link  → HQ approves the proof;   leader → the team leader verifies;
//   venue          → the agent's own check-in record for an event inside the challenge dates (or the leader);
//   auto           → the lesson, listing, co-broke or deal it points to really is the agent's and done.
import { useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, onSnapshot, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { today } from './dates';

export const TYPE = { venue: ['Venue QR', 'good'], leader: ['Leader verify', 'gold'], auto: ['Automatic', 'navy'], upload: ['Photo / file', 'warn'], link: ['Link', 'info'] };
export const TYPE_OPTS = [['venue', 'Venue QR check-in'], ['leader', 'Leader verify (scans agent QR)'], ['auto', 'Automatic (system ticks it)'], ['upload', 'Photo or file upload'], ['link', 'Link submission']];
export const TRIGS = ['Lesson completed', 'Listing published', 'Co-broke approved', 'Deal closed'];
export const ST_CHIP = { Live: 'good', Draft: 'info', Ended: 'navy' };

export const keyOf = (c, ti, email) => `${c}__${ti}__${email}`;
export const dayN = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;
// Shown to people as offices: 'All branches' → 'All offices', 'Bangi branch' → 'Bangi office' (the stored values stay).
export const scopeLabel = (s) => (!s || s === 'All branches' ? 'All offices' : / branch$/.test(s) ? s.replace(/ branch$/, ' office') : s);
export const scopesFor = (u) => ['All branches', u.branch ? u.branch + ' branch' : null, u.team || null].filter(Boolean);
// Who a challenge is for: the scope (all / branch / team) and, if HQ picked agents, only those agents.
export const targeted = (c) => Array.isArray(c.agents) && c.agents.length > 0;
export const covers = (c, u) => scopesFor(u).includes(c.scope) && (!targeted(c) || c.agents.includes(u.email || u.id));
// Who can take part, in words.
export const whoText = (c) => (targeted(c) ? `${c.agents.length} picked agent${c.agents.length === 1 ? '' : 's'}` + (c.scope && c.scope !== 'All branches' ? ' · ' + scopeLabel(c.scope) : '')
  : !c.scope || c.scope === 'All branches' ? 'All agents' : scopeLabel(c.scope) + ' only');
export const MUST = { true: ['Mandatory', 'bad'], false: ['Optional', 'info'] };
export const mustChip = (c) => MUST[!!c.must];
// Mandatory first, then newest.
export const byMust = (a, b) => (b.must ? 1 : 0) - (a.must ? 1 : 0) || (b.at || 0) - (a.at || 0);
export const trigOf = (t) => t.trig || (/co-broke/i.test(t.t) ? 'Co-broke approved' : /lesson/i.test(t.t) ? 'Lesson completed' : /listing/i.test(t.t) ? 'Listing published' : /deal/i.test(t.t) ? 'Deal closed' : '');

const map = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
const listen = (q, set) => onSnapshot(q, (s) => set(map(s)), (e) => { console.error(e); set([]); });
const newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- reading ---------- */
export function useChallenges() {
  const [list, setList] = useState(null);
  useEffect(() => listen(collection(db, 'challenges'), (l) => setList(l.sort((a, b) => (b.at || 0) - (a.at || 0)))), []);
  return list;
}
// Points: everyone's (leaderboards, dashboards) or one person's.
export function usePoints(email) {
  const [list, setList] = useState(null);
  useEffect(() => listen(email ? query(collection(db, 'points'), where('a', '==', email)) : collection(db, 'points'), setList), [email]);
  return list;
}
export function useMySubs(email) {
  const [list, setList] = useState(null);
  useEffect(() => (email ? listen(query(collection(db, 'submissions'), where('a', '==', email)), setList) : undefined), [email]);
  return list;
}
export function usePendingSubs() {
  const [list, setList] = useState(null);
  useEffect(() => listen(query(collection(db, 'submissions'), where('state', '==', 'pending')), (l) => setList(l.sort((a, b) => (a.at || 0) - (b.at || 0)))), []);
  return list;
}
export function useMyVerifs(email) {
  const [list, setList] = useState(null);
  useEffect(() => (email ? listen(query(collection(db, 'verifications'), where('a', '==', email)), setList) : undefined), [email]);
  return list;
}
export function useTeamVerifs(team) {
  const [list, setList] = useState(null);
  useEffect(() => (team ? listen(query(collection(db, 'verifications'), where('team', '==', team)), setList) : undefined), [team]);
  return list;
}

export const liveFor = (list, u) => (list || []).filter((c) => c.status === 'Live' && covers(c, u)).sort(byMust);
// Everyone can look at every live challenge: the ones they can join first, then the others (view only).
export const viewFor = (list, u) => [...liveFor(list, u), ...(list || []).filter((c) => c.status === 'Live' && !covers(c, u)).sort(byMust)];
export const pointsIn = (pts, ids) => (pts || []).filter((p) => ids.includes(p.c)).reduce((s, p) => s + (p.p || 0), 0);
export const hasPoint = (pts, c, ti, email) => (pts || []).some((p) => p.c === c && p.ti === ti && p.a === email);

// Branch leaderboard: active agents in the branch who are in a live challenge, by live points.
export function boardFor(branch, people, points, challenges) {
  const live = (challenges || []).filter((c) => c.status === 'Live');
  const ids = live.map((c) => c.id);
  const sum = {};
  (points || []).forEach((p) => { if (ids.includes(p.c)) sum[p.a] = (sum[p.a] || 0) + (p.p || 0); });
  return (people || [])
    .filter((p) => p.branch === branch && p.role !== 'hq' && p.role !== 'leader' && live.some((c) => covers(c, p)))
    .map((p) => ({ email: p.id || p.email, name: p.name || p.id, team: p.team || '', pts: sum[p.id || p.email] || 0 }))
    .sort((x, y) => y.pts - x.pts || x.name.localeCompare(y.name));
}

/* ---------- HQ: challenges ---------- */
export function saveChallenge(me, c, data) {
  const id = c && c.id ? c.id : newId('c');
  const tasks = data.tasks.map((t) => { const o = { t: t.t, type: t.type, pts: Math.max(1, Math.round(+t.pts || 10)) }; if (t.type === 'auto') o.trig = t.trig || TRIGS[0]; return o; });
  const rec = { name: data.name, start: data.start, end: data.end, scope: data.scope, reward: data.reward || '', status: data.status, tasks,
    agents: Array.isArray(data.agents) ? data.agents : [], must: !!data.must, poster: data.poster || '', posterSpec: data.posterSpec || null };
  if (!c || !c.id) Object.assign(rec, { by: me.email, at: Date.now() });
  return setDoc(doc(db, 'challenges', id), rec, { merge: true });
}
export const setChallengeStatus = (c, status) => updateDoc(doc(db, 'challenges', c.id), { status });

/* ---------- winners ---------- */
// On the challenge: winners [{ email, name, team, pts }] in place order (1st first), and
// announce { at, upd, by, note, poster, posterSpec, key (what the poster shows, to know when to redraw it) }. Agents see it on their Challenges page.
export const announceWinners = (c, winners, announce) => updateDoc(doc(db, 'challenges', c.id), { winners, announce });
export const removeAnnouncement = (c) => updateDoc(doc(db, 'challenges', c.id), { winners: [], announce: null });
// Everyone's points in one challenge, highest first: [{ email, name, team, pts }].
export function standings(points, cid) {
  const m = new Map();
  (points || []).filter((p) => p.c === cid).forEach((p) => {
    const r = m.get(p.a) || { email: p.a, name: p.aName || p.a, team: p.team || '', pts: 0 };
    r.pts += +p.p || 0; m.set(p.a, r);
  });
  return [...m.values()].sort((a, b) => b.pts - a.pts || a.name.localeCompare(b.name));
}
// "Top 3 win…" → 3. Used to suggest how many winners.
export const winnersFromReward = (reward) => { const m = /top\s*(\d{1,2})/i.exec(reward || ''); return m ? Math.max(1, Math.min(20, +m[1])) : 3; };

/* ---------- points ---------- */
const pointRec = (who, c, ti, src, ref) => ({
  a: who.email, aName: who.name || who.email, team: who.team || '', branch: who.branch || '',
  c: c.id, ti, t: c.tasks[ti].t, p: c.tasks[ti].pts, d: today(), src, ref: ref || '', at: Date.now(),
});
export const givePoints = (who, c, ti, src, ref) => setDoc(doc(db, 'points', keyOf(c.id, ti, who.email)), pointRec(who, c, ti, src, ref));

/* ---------- agent: proof and verification ---------- */
export function sendProof(user, c, ti, { val, file, note }) {
  const t = c.tasks[ti];
  const rec = { a: user.email, aName: user.name, team: user.team || '', c: c.id, cName: c.name, ti, t: t.t, kind: t.type, val, note: note || '', pts: t.pts, state: 'pending', d: today(), at: Date.now() };
  if (file) rec.file = file;
  return setDoc(doc(db, 'submissions', keyOf(c.id, ti, user.email)), rec);
}
export const askVerify = (user, c, ti) => setDoc(doc(db, 'verifications', keyOf(c.id, ti, user.email)), {
  a: user.email, aName: user.name, team: user.team || '', c: c.id, ti, t: c.tasks[ti].t, p: c.tasks[ti].pts, st: 'pending', d: today(), at: Date.now(),
});

/* ---------- HQ: proof review ---------- */
export async function approveSub(s) {
  const cs = await getDoc(doc(db, 'challenges', s.c));
  if (!cs.exists()) throw new Error('That challenge was deleted.');
  const c = { id: cs.id, ...cs.data() };
  if (c.status !== 'Live') throw new Error('That challenge has ended, so no points can be given.');
  if (!c.tasks[s.ti] || c.tasks[s.ti].t !== s.t) throw new Error('That task was changed in the challenge. Ask the agent to send it again.');
  const prof = await getDoc(doc(db, 'profiles', s.a));
  const who = { email: s.a, name: s.aName, team: s.team, branch: prof.exists() ? prof.data().branch || '' : '' };
  const b = writeBatch(db);
  b.set(doc(db, 'points', keyOf(c.id, s.ti, s.a)), pointRec(who, c, s.ti, s.kind, s.id));
  b.update(doc(db, 'submissions', s.id), { state: 'approved' });
  await b.commit();
}
export const rejectSub = (s, why) => updateDoc(doc(db, 'submissions', s.id), { state: 'rejected', why: why || '' });

/* ---------- leader: verify ---------- */
export async function verifyTask(leader, v, member) {
  const cs = await getDoc(doc(db, 'challenges', v.c));
  if (!cs.exists()) throw new Error('That challenge was deleted.');
  const c = { id: cs.id, ...cs.data() };
  if (c.status !== 'Live') throw new Error('That challenge has ended.');
  if (!c.tasks[v.ti] || c.tasks[v.ti].t !== v.t) throw new Error('That task was changed in the challenge.');
  const who = { email: v.a, name: v.aName, team: v.team, branch: (member && member.branch) || '' };
  const b = writeBatch(db);
  b.set(doc(db, 'points', keyOf(c.id, v.ti, v.a)), pointRec(who, c, v.ti, 'leader', v.id));
  b.update(doc(db, 'verifications', v.id), { st: 'verified', vd: today(), by: leader.email });
  await b.commit();
}

/* ---------- agent: points the database can check (run when the agent opens the app) ---------- */
// Looks through my live challenges for automatic and venue tasks I have done but have no points for,
// and saves them. Returns the points added.
export async function runAutoPoints(user) {
  if (!user || user.role === 'hq') return 0;
  const [chs, mine] = await Promise.all([
    getDocs(query(collection(db, 'challenges'), where('status', '==', 'Live'))),
    getDocs(query(collection(db, 'points'), where('a', '==', user.email))),
  ]);
  const live = map(chs).filter((c) => covers(c, user));
  const todo = [];
  live.forEach((c) => (c.tasks || []).forEach((t, ti) => {
    if ((t.type === 'auto' || t.type === 'venue') && !hasPoint(map(mine), c.id, ti, user.email)) todo.push({ c, t, ti });
  }));
  if (!todo.length) return 0;
  const need = new Set(todo.map((x) => (x.t.type === 'venue' ? 'venue' : trigOf(x.t))));
  const q1 = (col, field) => getDocs(query(collection(db, col), where(field, '==', user.email))).then(map).catch(() => []);
  const [att, prog, listings, cobs, deals, lessons] = await Promise.all([
    need.has('venue') ? q1('attendance', 'who') : [],
    need.has('Lesson completed') ? getDoc(doc(db, 'progress', user.email)).then((s) => (s.exists() ? s.data() : {})).catch(() => ({})) : {},
    need.has('Listing published') ? q1('listings', 'agent') : [],
    need.has('Co-broke approved') ? q1('cobroke', 'from') : [],
    need.has('Deal closed') ? q1('deals', 'agent') : [],
    need.has('Lesson completed') ? Promise.all([getDocs(collection(db, 'subjects')), getDocs(collection(db, 'lessons'))]).then(([s, l]) => {
      const rank = new Map(map(s).sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0)).map((x, i) => [x.id, i]));
      return map(l).sort((a, b) => (rank.get(a.sub) ?? 1e9) - (rank.get(b.sub) ?? 1e9) || (a.pos ?? 0) - (b.pos ?? 0));
    }).catch(() => []) : [],
  ]);
  const used = new Set();
  let added = 0;
  for (const { c, t, ti } of todo) {
    const inC = (d) => !!d && d >= c.start && d <= c.end;
    let ref = null;
    if (t.type === 'venue') {
      const a = att.find((x) => (x.m === 'P' || x.m === 'L') && inC(x.d) && !used.has('att' + x.id + c.id));
      if (a) { ref = a.id; used.add('att' + a.id + c.id); }
    } else {
      const trig = trigOf(t);
      if (trig === 'Lesson completed') {
        const recs = (prog && prog.lessons) || {};
        const n = (t.t.match(/lesson (\d+)/i) || [])[1];
        const done = Object.keys(recs).filter((id) => recs[id].prog >= 90);
        if (n) { const l = lessons[+n - 1]; if (l && done.includes(l.id)) ref = l.id; } else ref = done[0] || null;
      }
      if (trig === 'Listing published') {
        const ok = listings.filter((l) => ['Active', 'Booked', 'Sold'].includes(l.status) && inC(l.date));
        const need2 = +((t.t.match(/(\d+) new listing/i) || [])[1] || 1);
        if (ok.length >= need2) ref = ok[0].id;
      }
      if (trig === 'Co-broke approved') { const r = cobs.find((x) => x.state === 'approved'); if (r) ref = r.id; }
      if (trig === 'Deal closed') { const r = deals.find((x) => inC(x.d)); if (r) ref = r.id; }
    }
    if (!ref) continue;
    try { await givePoints(user, c, ti, t.type === 'venue' ? 'venue' : 'auto', ref); added += t.pts; } catch (e) { console.warn('points not saved', c.id, ti, e.code || e.message); }
  }
  return added;
}
