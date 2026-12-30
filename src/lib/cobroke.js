'use client';
// Co-broke requests between two agents.
//   cobroke/{id} { from (gmail), fromName, fromRen, lid, listing (title), owner (listing agent's gmail), ownerName,
//                  share (the requester's % of the commission), note, state, d }
// state: requested → approved | rejected | countered;  countered → approved | declined (by the requester).
// Only the two agents and HQ can see a request (firestore.rules).
import { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from './firebase';
import { today } from './dates';

// Requests I sent and requests on my listings, live.
export function useMyCobroke(email) {
  const [out, setOut] = useState(null);
  const [inc, setInc] = useState(null);
  useEffect(() => {
    if (!email) return undefined;
    const map = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
    const fail = (e) => console.error(e);
    const u1 = onSnapshot(query(collection(db, 'cobroke'), where('from', '==', email)), (s) => setOut(map(s)), (e) => { fail(e); setOut([]); });
    const u2 = onSnapshot(query(collection(db, 'cobroke'), where('owner', '==', email)), (s) => setInc(map(s)), (e) => { fail(e); setInc([]); });
    return () => { u1(); u2(); };
  }, [email]);
  return useMemo(() => {
    const byTime = (a, b) => (b.at || 0) - (a.at || 0);
    return { loading: out === null || inc === null, outgoing: [...(out || [])].sort(byTime), incoming: [...(inc || [])].sort(byTime) };
  }, [out, inc]);
}

// My latest request on a listing (or undefined).
export const myRequestOn = (outgoing, l) => outgoing.find((r) => r.lid === l.id);

// Shown to the listing agent: their share / the requester's share.
export const splitTxt = (r) => `${100 - r.share} / ${r.share} (you / them)`;

export function requestCobroke(user, ren, l, share, note) {
  const id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  return setDoc(doc(db, 'cobroke', id), {
    from: user.email, fromName: user.name, fromRen: ren || '', lid: l.id, listing: l.title,
    owner: l.agent, ownerName: l.agentName || '', share, note: note || '', state: 'requested', d: today(), at: Date.now(),
  });
}

// The listing agent answers: 'approved' | 'rejected', or a counter with the requester's new share.
export const answerCobroke = (r, state) => updateDoc(doc(db, 'cobroke', r.id), { state, at: Date.now() });
export const counterCobroke = (r, theirShare) => updateDoc(doc(db, 'cobroke', r.id), { state: 'countered', share: theirShare, at: Date.now() });
// The requester answers a counter: 'approved' | 'declined'.
export const answerCounter = (r, ok) => updateDoc(doc(db, 'cobroke', r.id), { state: ok ? 'approved' : 'declined', at: Date.now() });
