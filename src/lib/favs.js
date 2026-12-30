'use client';
// Favourite listings. Private: each agent sees and changes only their own (firestore.rules).
//   favs/{gmail} { ids: [listing id], at }
import { useEffect, useState } from 'react';
import { arrayRemove, arrayUnion, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from './firebase';

export function useFavs(email) {
  const [ids, setIds] = useState(null);
  useEffect(() => (email ? onSnapshot(doc(db, 'favs', email),
    (s) => setIds(s.exists() ? s.data().ids || [] : []), (e) => { console.error(e); setIds([]); }) : undefined), [email]);
  return ids;
}
export const toggleFav = (email, id, on) => setDoc(doc(db, 'favs', email), { ids: on ? arrayUnion(id) : arrayRemove(id), at: Date.now() }, { merge: true });
