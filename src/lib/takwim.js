'use client';
// Takwim (programs calendar).
//   programs/{id} { d: 'YYYY-MM-DD', t: name, k: 'QHomes' | 'Manager', v: venue, time, team (Manager only), by, at }
// QHomes Programs are added by HQ; a team leader adds Manager's Programs for their own team,
// which only that team (and HQ) sees. Rules: firestore.rules.
import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from './firebase';

export const KCHIP = { QHomes: 'navy', Manager: 'gold', Monday: 'info', Friday: 'warn' };
export const KNAME = { QHomes: 'QHomes Program', Manager: "Manager's Program", Monday: 'Monday Circle', Friday: 'Friday Gathering' };
export const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function usePrograms() {
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => onSnapshot(collection(db, 'programs'),
    (s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0))),
    (e) => { console.error(e); setError(e); setList([]); }), []);
  return { list, error };
}

// Who sees / adds / deletes what.
export const sees = (user, p) => user.role === 'hq' || p.k !== 'Manager' || !p.team || p.team === user.team;
export const canAdd = (user) => user.role === 'hq' || (user.role === 'leader' && !!user.team);
export const canDelete = (user, p) => user.role === 'hq' || (user.role === 'leader' && p.k === 'Manager' && p.team === user.team);

export function addProgram(user, { d, t, v, time }) {
  const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const k = user.role === 'hq' ? 'QHomes' : 'Manager';
  const p = { d, t, k, v: v || 'Venue to be confirmed', by: user.email, at: Date.now() };
  if (time) p.time = time;
  if (k === 'Manager') p.team = user.team;
  return setDoc(doc(db, 'programs', id), p);
}
export const deleteProgram = (p) => deleteDoc(doc(db, 'programs', p.id));
