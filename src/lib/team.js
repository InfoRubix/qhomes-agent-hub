'use client';
// Data a team leader (or HQ) needs about several people at once: the team list, their leads,
// their Academy progress, and reminders (nudges).
//   nudges/{id} { to, toName, from, fromName, team, msg, d, at, seen }
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from './firebase';
import { today } from './dates';

const map = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));

// The people in one team (users/{gmail}); a leader may read their own team.
export function useTeamUsers(team) {
  const [list, setList] = useState(null);
  useEffect(() => (team ? onSnapshot(query(collection(db, 'users'), where('team', '==', team)),
    (s) => setList(s.docs.map((d) => ({ email: d.id, ...d.data() })).sort((a, b) => String(a.name).localeCompare(String(b.name)))),
    (e) => { console.error(e); setList([]); }) : undefined), [team]);
  return list;
}

// Several people's documents from one collection, by a field that equals their Gmail (one query each).
function useManyBy(col, field, emails) {
  const key = (emails || []).slice().sort().join(',');
  const [byEmail, setBy] = useState({});
  useEffect(() => {
    if (!key) { setBy({}); return undefined; }
    const subs = key.split(',').map((e) => onSnapshot(query(collection(db, col), where(field, '==', e)),
      (s) => setBy((m) => ({ ...m, [e]: map(s) })), (er) => { console.warn(col, e, er.code); setBy((m) => ({ ...m, [e]: [] })); }));
    return () => subs.forEach((u) => u());
  }, [col, field, key]);
  const all = key ? key.split(',') : [];
  return all.every((e) => byEmail[e]) ? all.flatMap((e) => byEmail[e]) : null;
}
export const useLeadsOf = (emails) => useManyBy('leads', 'agent', emails);
export const useDealsOf = (emails) => useManyBy('deals', 'agent', emails);

// Academy progress for several people: { gmail: progress }.
export function useProgressOf(emails) {
  const key = (emails || []).slice().sort().join(',');
  const [m, setM] = useState({});
  useEffect(() => {
    if (!key) { setM({}); return undefined; }
    const subs = key.split(',').map((e) => onSnapshot(doc(db, 'progress', e),
      (s) => setM((x) => ({ ...x, [e]: s.exists() ? s.data() : {} })), () => setM((x) => ({ ...x, [e]: {} }))));
    return () => subs.forEach((u) => u());
  }, [key]);
  const all = key ? key.split(',') : [];
  return all.every((e) => m[e]) ? m : null;
}
// HQ: everyone's Academy progress.
export function useAllProgress(on = true) {
  const [m, setM] = useState(null);
  useEffect(() => (on ? onSnapshot(collection(db, 'progress'), (s) => { const o = {}; s.docs.forEach((d) => { o[d.id] = d.data(); }); setM(o); }, () => setM({})) : undefined), [on]);
  return m;
}

/* ---------- reminders ---------- */
export function useMyNudges(email) {
  const [list, setList] = useState(null);
  useEffect(() => (email ? onSnapshot(query(collection(db, 'nudges'), where('to', '==', email)),
    (s) => setList(map(s).sort((a, b) => (b.at || 0) - (a.at || 0))), () => setList([])) : undefined), [email]);
  return list;
}
export function useSentNudges(email) {
  const [list, setList] = useState(null);
  useEffect(() => (email ? onSnapshot(query(collection(db, 'nudges'), where('from', '==', email)),
    (s) => setList(map(s)), () => setList([])) : undefined), [email]);
  return list;
}
export function sendNudge(me, to, msg) {
  const id = 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  return setDoc(doc(db, 'nudges', id), { to: to.email, toName: to.name || to.email, from: me.email, fromName: me.name, team: me.team || '', msg, d: today(), at: Date.now(), seen: false });
}
export const seenNudge = (n) => updateDoc(doc(db, 'nudges', n.id), { seen: true });
