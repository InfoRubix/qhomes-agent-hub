'use client';
// Business card and baju orders.
//   requests/{id}         { kind:'card', who, whoName, team, name, ren, phone, email, tag, tpl, qty (boxes of printed cards),
//                           status:'pending'|'approved', at }   one record per request, so leaders and HQ see the history.
//                           (Older cards used the id card-{gmail}; they still show.) An agent may change a card
//                           only while it waits; an approved card stays as it was.
//   requests/{id}         { kind:'baju', who, whoName, team, shirt (option id), shirtName, price?, size, qty, name, st: 0-4, at }
//   org/settings.shirts   [{ id, name, pic (photo id), sizes: [..], price (RM, 0 = free) }]   HQ sets the shirt options
// The agent sends; their team leader approves the card and approves / sends baju to Media;
// HQ (Media) moves baju to Printing and Ready to collect. Rules: firestore.rules.
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from './firebase';

export const TPL = { navy: 'Navy Classic', gold: 'Gold Premium', white: 'Clean White' };
export const BAJU_STEPS = ['Submitted', 'Manager approved', 'Sent to Media', 'Printing', 'Ready to collect'];
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'];
// Used when HQ has not added any shirt options yet.
export const DEFAULT_SHIRT = { id: 'jersey', name: 'QHomes Official Jersey', pic: '', sizes: SIZES, price: 0, desc: 'Navy and gold' };
export const shirtsOf = (org) => (org && Array.isArray(org.shirts) && org.shirts.length ? org.shirts : [DEFAULT_SHIRT]);
export const CARD_BOXES = [1, 2, 3, 4, 5];
// The card in use: the newest approved one (else the newest of any).
export const byNewest = (a, b) => (b.at || 0) - (a.at || 0);
export const currentCard = (cards) => [...cards].sort(byNewest).find((c) => c.status === 'approved') || null;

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

const newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// A new card request, or (id given) a change to one that is still waiting.
export const sendCard = (user, c, id) => setDoc(doc(db, 'requests', id || newId('card')), {
  kind: 'card', who: user.email, whoName: user.name, team: user.team || '',
  name: c.name.trim(), ren: c.ren.trim(), phone: c.phone.trim(), email: c.email.trim(), tag: c.tag.trim(), tpl: c.tpl,
  qty: Math.max(1, Math.min(5, Math.round(+c.qty || 1))), status: 'pending', at: Date.now(),
});
// HQ: every card request (history).
export function useAllCards() {
  const [list, setList] = useState(null);
  useEffect(() => listen(query(collection(db, 'requests'), where('kind', '==', 'card')), (l) => setList(l.sort(byNewest))), []);
  return list;
}
export const approveCard = (r) => updateDoc(doc(db, 'requests', r.id), { status: 'approved' });

export function orderBaju(user, { shirt, size, qty, name }) {
  const id = newId('b');
  const sh = shirt || DEFAULT_SHIRT;
  return setDoc(doc(db, 'requests', id), { kind: 'baju', who: user.email, whoName: user.name, team: user.team || '',
    shirt: sh.id, shirtName: sh.name, price: +sh.price || 0, size, qty, name, st: 0, at: Date.now() });
}
export const shirtLabel = (b) => b.shirtName || DEFAULT_SHIRT.name;
// HQ: save the shirt options (org/settings.shirts).
export const saveShirts = (shirts) => setDoc(doc(db, 'org', 'settings'), { shirts }, { merge: true });
export const bajuStep = (r, st) => updateDoc(doc(db, 'requests', r.id), { st });

export function vcardOf(c, url) {
  return ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + c.name, 'ORG:QHomes Realty', 'TITLE:Real Estate Negotiator' + (c.ren ? ' (' + c.ren + ')' : ''),
    c.phone ? 'TEL;TYPE=CELL:' + c.phone : '', c.email ? 'EMAIL:' + c.email : '', url ? 'URL:' + url : '', 'END:VCARD'].filter(Boolean).join('\n');
}
