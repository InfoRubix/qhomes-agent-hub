'use client';
// Closed deals (they count toward the yearly awards).
//   deals/{id} { agent (gmail), agentName, t (property), cat, price, d (date signed), comm (commission),
//                cw (co-broke partner's gmail), cwName, share (agent's %), lid (listing id) }
// The agent, their co-broke partner, the agent's team leader and HQ can see a deal;
// the agent (or HQ) changes it (firestore.rules).
import { useEffect, useMemo, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from './firebase';

export const DEAL_CAT = ['Subsale', 'Project', 'Rental'];

export function useMyDeals(email) {
  const [mine, setMine] = useState(null);
  const [part, setPart] = useState(null);
  useEffect(() => {
    if (!email) return undefined;
    const map = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
    const u1 = onSnapshot(query(collection(db, 'deals'), where('agent', '==', email)), (s) => setMine(map(s)), (e) => { console.error(e); setMine([]); });
    const u2 = onSnapshot(query(collection(db, 'deals'), where('cw', '==', email)), (s) => setPart(map(s)), (e) => { console.error(e); setPart([]); });
    return () => { u1(); u2(); };
  }, [email]);
  return useMemo(() => (mine === null || part === null ? null
    : [...mine, ...part.filter((d) => d.agent !== email)].sort((a, b) => (a.d < b.d ? 1 : -1))), [mine, part, email]);
}

// My % of a deal.
export const shareOf = (d, email) => (d.agent === email ? (d.cw ? d.share : 100) : 100 - d.share);

export function saveDeal(user, d, o) {
  if (d) return updateDoc(doc(db, 'deals', d.id), o);
  const id = 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  return setDoc(doc(db, 'deals', id), { ...o, agent: user.email, agentName: user.name, at: Date.now() });
}
export const deleteDeal = (d) => deleteDoc(doc(db, 'deals', d.id));
