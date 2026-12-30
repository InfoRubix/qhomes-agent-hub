'use client';
// Leads (buyers who contacted an agent).
//   leads/{id} { agent (gmail), agentName, d (date), s (source), l (about), who (name), ph (phone), m (their message),
//                st (status), fu (follow-up date), notes: [{ d, t }], at }
// The agent, their team leader and HQ can see a lead; only the agent changes it (firestore.rules).
// Enquiries from the public page land in public/{slug}/enq; pullEnquiries() turns them into leads.
import { useEffect, useMemo, useState } from 'react';
import { collection, doc, getDocs, onSnapshot, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { dayOf, today } from './dates';

export const LEAD_ST = ['New', 'Contacted', 'Viewing', 'Negotiating', 'Closed', 'Lost'];
export const LEAD_CH = { New: 'info', Contacted: 'navy', Viewing: 'gold', Negotiating: 'warn', Closed: 'good', Lost: 'grey' };
export const LEAD_SOURCES = ['WhatsApp', 'Phone call', 'Walk-in', 'Facebook', 'Instagram', 'TikTok', 'Referral', 'Enquiry form', 'Other'];
export const leadSt = (l) => l.st || 'New';
export const leadOpen = (l) => !['Closed', 'Lost'].includes(leadSt(l));
export const sourceChip = (s) => (s === 'WhatsApp' ? 'good' : s === 'Enquiry form' ? 'info' : 'navy');
const byNewest = (a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : (b.at || 0) - (a.at || 0));

const live = (q, set) => onSnapshot(q, (s) => set(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort(byNewest)),
  (e) => { console.error(e); set([]); });

export function useMyLeads(email) {
  const [rows, setRows] = useState(null);
  useEffect(() => (email ? live(query(collection(db, 'leads'), where('agent', '==', email)), setRows) : undefined), [email]);
  return rows;
}
// HQ: every lead.
export function useAllLeads() {
  const [rows, setRows] = useState(null);
  useEffect(() => live(collection(db, 'leads'), setRows), []);
  return rows;
}

// Follow-ups due today or earlier.
export const followUps = (leads) => (leads || [])
  .filter((l) => leadOpen(l) && l.fu && l.fu <= today()).sort((a, b) => (a.fu < b.fu ? -1 : 1));

export function addLead(user, f) {
  const id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  return setDoc(doc(db, 'leads', id), {
    agent: user.email, agentName: user.name, d: today(), s: f.s, l: f.l || 'General enquiry', who: f.who, ph: f.ph || '',
    m: '', st: 'New', fu: f.fu || '', notes: f.note ? [{ d: today(), t: f.note }] : [], at: Date.now(),
  });
}

export function updateLead(l, st, fu, note) {
  const open = !['Closed', 'Lost'].includes(st);
  return updateDoc(doc(db, 'leads', l.id), {
    st, fu: open ? (fu || '') : '', notes: note ? [...(l.notes || []), { d: today(), t: note }] : (l.notes || []), at: Date.now(),
  });
}

// Moves new enquiries from my public page into my leads. Returns how many arrived.
export async function pullEnquiries(user) {
  if (!user || user.role === 'hq' || !user.slug) return 0;
  const qs = await getDocs(collection(db, 'public', user.slug, 'enq'));
  if (!qs.docs.length) return 0;
  const b = writeBatch(db);
  qs.docs.forEach((d) => {
    const e = d.data(), at = +e.at || Date.now();
    b.set(doc(db, 'leads', 'enq-' + d.id), {
      agent: user.email, agentName: user.name, d: dayOf(at), s: e.k === 'wa' ? 'WhatsApp' : 'Enquiry form',
      l: String(e.l || 'QHomeProp page').slice(0, 120), who: String(e.n || (e.k === 'wa' ? 'WhatsApp visitor' : e.k === 'sell' ? 'Owner' : 'Buyer')).slice(0, 80),
      ph: String(e.p || '').slice(0, 30), m: String(e.m || '').slice(0, 800), st: 'New', fu: '', notes: [], at,
    });
    b.delete(d.ref);
  });
  await b.commit();
  return qs.docs.length;
}
