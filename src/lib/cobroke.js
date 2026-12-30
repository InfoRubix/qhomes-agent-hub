'use client';
// Co-broke between two agents.
//   cobroke/{id} { from (co-agent's gmail), fromName, fromRen, lid, listing (title), owner (listing agent's gmail), ownerName,
//                  share (the co-agent's % of the commission), note, state, d, kind? }
// Open co-broke (since 30 Dec 2026): the listing agent ticks "Open for co-broke" and sets the split (listing.cobShare,
// the co-agent's %). Any other agent taps Accept and it is approved at once: cobroke/open_{listing id}
// { kind: 'open', state: 'approved' }. Only the first agent gets it (the rules refuse a second one), and everyone can
// see who took it. Older requests (state requested → approved | rejected | countered → approved | declined) stay as
// they were; only the two agents and HQ can see those.
import { useEffect, useMemo, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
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

// Open co-broke ------------------------------------------------------------
export const COB_SHARES = [30, 35, 40, 45, 50, 55, 60, 65, 70]; // the co-agent's %
export const cobShareOf = (l) => (COB_SHARES.includes(+l.cobShare) ? +l.cobShare : 50);
export const openId = (lid) => 'open_' + lid;
// Every open co-broke that was taken: Map(listing id → record). Everyone invited can read these.
export function useOpenCobroke(on = true) {
  const [map, setMap] = useState(null);
  useEffect(() => (on ? onSnapshot(query(collection(db, 'cobroke'), where('kind', '==', 'open')),
    (s) => setMap(new Map(s.docs.map((d) => [d.data().lid, { id: d.id, ...d.data() }]))),
    (e) => { console.error(e); setMap(new Map()); }) : undefined), [on]);
  return map;
}
// Accept an open listing: approved at once with the split the listing agent set.
export function acceptCobroke(user, ren, l) {
  return setDoc(doc(db, 'cobroke', openId(l.id)), {
    kind: 'open', from: user.email, fromName: user.name, fromRen: ren || '', lid: l.id, listing: l.title,
    owner: l.agent, ownerName: l.agentName || '', share: cobShareOf(l), note: '', state: 'approved', d: today(), at: Date.now(),
  });
}
// The listing agent (or HQ) removes the co-agent, so the listing is open again.
export const releaseCobroke = (r) => deleteDoc(doc(db, 'cobroke', r.id));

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
