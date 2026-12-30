'use client';
// Business card and baju orders.
//   requests/card-{gmail} { kind:'card', who, whoName, team, name, ren, phone, email, tag, tpl, status:'pending'|'approved', at }
//   requests/{id}         { kind:'baju', who, whoName, team, size, qty, name, st: 0-4, at }
// The agent sends; their team leader approves the card and approves / sends baju to Media;
// HQ (Media) moves baju to Printing and Ready to collect. Rules: firestore.rules.
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from './firebase';

export const TPL = { navy: 'Navy Classic', gold: 'Gold Premium', white: 'Clean White' };
export const BAJU_STEPS = ['Submitted', 'Manager approved', 'Sent to Media', 'Printing', 'Ready to collect'];
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'];

const listen = (q, set) => onSnapshot(q, (s) => set(s.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => { console.error(e); set([]); });

export function useMyRequests(email) {
  const [list, setList] = useState(null);
  useEffect(() => (email ? listen(query(collection(db, 'requests'), where('who', '==', email)), setList) : undefined), [email]);
  return list;
}
export function useTeamRequests(team) {
  const [list, setList] = useState(null);
  useEffect(() => (team ? listen(query(collection(db, 'requests'), where('team', '==', team)), setList) : undefined), [team]);
  return list;
}
// HQ: baju orders the leaders have sent to Media.
export function useMediaBaju() {
  const [list, setList] = useState(null);
  // one filter only, so no extra Firestore index is needed
  useEffect(() => listen(query(collection(db, 'requests'), where('kind', '==', 'baju')), setList), []);
  return list && list.filter((r) => r.st >= 2);
}

export const sendCard = (user, c) => setDoc(doc(db, 'requests', 'card-' + user.email), {
  kind: 'card', who: user.email, whoName: user.name, team: user.team || '',
  name: c.name.trim(), ren: c.ren.trim(), phone: c.phone.trim(), email: c.email.trim(), tag: c.tag.trim(), tpl: c.tpl,
  status: 'pending', at: Date.now(),
});
export const approveCard = (r) => updateDoc(doc(db, 'requests', r.id), { status: 'approved' });

export function orderBaju(user, { size, qty, name }) {
  const id = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  return setDoc(doc(db, 'requests', id), { kind: 'baju', who: user.email, whoName: user.name, team: user.team || '', size, qty, name, st: 0, at: Date.now() });
}
export const bajuStep = (r, st) => updateDoc(doc(db, 'requests', r.id), { st });

export function vcardOf(c, url) {
  return ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + c.name, 'ORG:QHomes Realty', 'TITLE:Real Estate Negotiator' + (c.ren ? ' (' + c.ren + ')' : ''),
    c.phone ? 'TEL;TYPE=CELL:' + c.phone : '', c.email ? 'EMAIL:' + c.email : '', url ? 'URL:' + url : '', 'END:VCARD'].filter(Boolean).join('\n');
}
