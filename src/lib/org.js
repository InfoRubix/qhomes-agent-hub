'use client';
// Branches, teams and the people who can sign in (HQ admin).
//   org/settings { branches: [name], teams: [{ name, branch }] }      everyone invited reads, HQ writes
//   users/{gmail} { name, role, branch, team, status, susp, addedBy, addedAt }   HQ writes (firestore.rules)
import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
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
