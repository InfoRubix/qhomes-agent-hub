'use client';
// Branches, teams and the people who can sign in (HQ admin).
//   org/settings { branches: [name], teams: [{ name, branch }] }      everyone invited reads, HQ writes
//   users/{gmail} { name, role, branch, team, status, susp, addedBy, addedAt }   HQ writes (firestore.rules)
import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, getDocs, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { today } from './dates';

export const ROLES = [['agent', 'Agent'], ['leader', 'Team leader'], ['hq', 'HQ admin']];
export const roleLabel = (r) => (ROLES.find((x) => x[0] === r) || [0, r || '?'])[1];
const EMPTY = { branches: [], teams: [], rules: null, shirts: [], grades: [] };

export function useOrg() {
  const [org, setOrg] = useState(null);
  useEffect(() => onSnapshot(doc(db, 'org', 'settings'),
    (s) => setOrg(s.exists() ? { ...EMPTY, ...s.data() } : EMPTY),
    (e) => { console.error(e); setOrg(EMPTY); }), []);
  return org;
}
export const saveOrg = (org) => setDoc(doc(db, 'org', 'settings'), { branches: org.branches, teams: org.teams }, { merge: true });
export const saveGrades = (grades) => setDoc(doc(db, 'org', 'settings'), { grades }, { merge: true });
export const saveRules = (rules) => setDoc(doc(db, 'org', 'settings'), { rules }, { merge: true });

export function useUsers() {
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => onSnapshot(collection(db, 'users'),
    (s) => setList(s.docs.map((d) => ({ email: d.id, ...d.data() }))),
    (e) => { console.error(e); setError(e); setList([]); }), []);
  return { list, error };
}

// Add a person, or change their role / team. A corrected Gmail moves the record.
export async function savePerson(me, old, { email, name, role, branch, team }) {
  const data = { name, role, branch: role === 'hq' ? '' : branch, team: role === 'hq' ? '' : team };
  const moved = old && old.email !== email;
  if (!old || moved) Object.assign(data, { addedBy: me.email, addedAt: serverTimestamp(), joined: (old && old.joined) || today(), status: (old && old.status) || 'Active' });
  await setDoc(doc(db, 'users', email), data, { merge: true });
  if (moved) await deleteDoc(doc(db, 'users', old.email));
}
export const removePerson = (u) => deleteDoc(doc(db, 'users', u.email));
export const suspendPerson = (u, why) => updateDoc(doc(db, 'users', u.email), { status: 'Suspended', susp: { d: today(), why } });
export const reactivatePerson = (u) => updateDoc(doc(db, 'users', u.email), { status: 'Active', susp: null });

// Rename an office everywhere it is stored, in one go (all or nothing):
// the office list, its teams, the people in it (users + profiles) and challenges for "<office> only".
// Old attendance records keep the office name they were taken under (history).
export async function renameOffice(org, from, to) {
  const b = writeBatch(db);
  b.set(doc(db, 'org', 'settings'), {
    branches: org.branches.map((x) => (x === from ? to : x)),
    teams: org.teams.map((t) => (t.branch === from ? { ...t, branch: to } : t)),
  }, { merge: true });
  const [us, ps, cs] = await Promise.all([
    getDocs(query(collection(db, 'users'), where('branch', '==', from))),
    getDocs(query(collection(db, 'profiles'), where('branch', '==', from))),
    getDocs(query(collection(db, 'challenges'), where('scope', '==', from + ' branch'))),
  ]);
  us.forEach((d) => b.update(d.ref, { branch: to }));
  ps.forEach((d) => b.update(d.ref, { branch: to }));
  cs.forEach((d) => b.update(d.ref, { scope: to + ' branch' }));
  if (us.size + ps.size + cs.size > 480) throw new Error('Too many records to rename in one go.');
  await b.commit();
  return { people: us.size, challenges: cs.size };
}

// Rename a team and/or move it to another office, everywhere its name is stored, so its leader keeps
// access to the team's records. In parts of up to 400 writes; the office list is saved last, so if it
// stops halfway, saving again with the same names finishes the job.
// Not changed (the rules keep them as written, and they are only labels): points and leader reminders (nudges).
const TEAM_FIELDS = [
  ['users', 'team'], ['profiles', 'team'], ['requests', 'team'], ['verifications', 'team'], ['submissions', 'team'],
  ['programs', 'team'], ['events', 'team'], ['attendance', 'team'], ['attendance', 'wteam'],
];
export async function editTeam(org, from, { name, branch }) {
  const t = org.teams.find((x) => x.name === from);
  if (!t) throw new Error('That team is no longer there.');
  const moved = branch !== t.branch, renamed = name !== from;
  const writes = new Map(); // path -> { ref, data }
  const add = (d, data) => { const w = writes.get(d.ref.path) || { ref: d.ref, data: {} }; Object.assign(w.data, data); writes.set(d.ref.path, w); };
  if (renamed) {
    const snaps = await Promise.all(TEAM_FIELDS.map(([c, f]) => getDocs(query(collection(db, c), where(f, '==', from)))));
    snaps.forEach((s, i) => s.forEach((d) => add(d, { [TEAM_FIELDS[i][1]]: name })));
    (await getDocs(query(collection(db, 'challenges'), where('scope', '==', from)))).forEach((d) => add(d, { scope: name }));
  }
  if (moved) {
    for (const c of ['users', 'profiles']) (await getDocs(query(collection(db, c), where('team', '==', from)))).forEach((d) => add(d, { branch }));
  }
  const all = [...writes.values()];
  for (let i = 0; i < all.length; i += 400) {
    const b = writeBatch(db);
    all.slice(i, i + 400).forEach((w) => b.update(w.ref, w.data));
    await b.commit();
  }
  await setDoc(doc(db, 'org', 'settings'), { teams: org.teams.map((x) => (x.name === from ? { ...x, name, branch } : x)) }, { merge: true });
  return { records: all.length };
}
