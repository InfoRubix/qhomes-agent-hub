'use client';
// Listings data.
//   listings/{id}               { agent (gmail), agentName, status, date, hue, title, area, type, rent, price,
//                                 beds, baths, sqft, land, tenure, furn, mfee, cpark, floor, desc, cob,
//                                 ph: [photo ids], ttl, bumi, occ, facing, why? (HQ's reason when declined),
//                                 cat: 'Buy' | 'Sell' | 'Project' | 'Other' (older listings have none: counted as Sell),
//                                 grade: one of org/settings.grades (HQ sets the options; '' = not graded) }
//   listings/{id}/private/owner { name, phone }  the property owner. Only the listing agent and HQ can read it.
// Status: a new listing is 'Active' at once (no HQ approval, the client's choice, 2026-12-31).
//         Active ↔ Booked ↔ Sold are set by the agent. Older listings may still be 'Pending approval' or
//         'Rejected': HQ can still approve / decline those, and saving one makes it Active.
import { useEffect, useMemo, useState } from 'react';
import {
  collection, deleteDoc, doc, getDoc, onSnapshot, query, serverTimestamp, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { today } from './dates';

export const LTYPES = ['Terrace', '2-storey terrace', 'Townhouse', 'Condominium', 'Apartment', 'Flat', 'Semi-D', 'Bungalow', 'Shoplot', 'Office suite', 'Factory', 'Warehouse', 'Land', 'Other'];
export const NOROOMS = /Land|Factory|Warehouse|Shoplot|Office/;
export const LXTRA = [
  ['ttl', 'Title', ['', 'Strata title', 'Individual title', 'Master title', 'Not issued yet']],
  ['bumi', 'Bumi status', ['', 'Non-Bumi', 'Bumi lot']],
  ['occ', 'Occupancy', ['', 'Vacant', 'Tenanted', 'Owner-occupied']],
  ['facing', 'Facing', ['', 'North', 'North-east', 'East', 'South-east', 'South', 'South-west', 'West', 'North-west']],
];
export const LCATS = ['Buy', 'Sell', 'Project', 'Other'];
export const LCAT_CHIP = { Buy: 'info', Sell: 'navy', Project: 'gold', Other: 'grey' };
export const catOf = (l) => (LCATS.includes(l.cat) ? l.cat : 'Sell');
// Grades are not confirmed by the client yet: HQ edits the options (Branches & teams page).
export const GRADES0 = ['A', 'B', 'C'];
export const gradesOf = (org) => (org && Array.isArray(org.grades) && org.grades.length ? org.grades : GRADES0);
export const LIST_STATUSES = ['All', 'Active', 'Pending approval', 'Booked', 'Sold', 'Rejected'];
export const LIVE_STATUSES = ['Active', 'Booked', 'Sold'];
export const STATUS_CHIP = { Active: 'good', 'Pending approval': 'warn', Booked: 'gold', Sold: 'info', Rejected: 'bad' };

export const rm = (n, rent) => 'RM' + (+n || 0).toLocaleString('en-MY') + (rent ? '/mo' : '');
export const rmTxt = (n) => 'RM' + Math.round(+n || 0).toLocaleString('en-MY');
export const psfOf = (l) => (!l.rent && +l.sqft && +l.price ? Math.round(l.price / l.sqft) : 0);

// Every listing, live, newest first.
export function useListings() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => onSnapshot(collection(db, 'listings'),
    (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (e) => { console.error(e); setError(e); setRows([]); }), []);
  return useMemo(() => ({
    loading: rows === null,
    error,
    listings: (rows || []).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.at || 0) - (a.at || 0)),
  }), [rows, error]);
}

// Listings waiting for HQ, live.
export function usePendingListings() {
  const [rows, setRows] = useState(null);
  useEffect(() => onSnapshot(query(collection(db, 'listings'), where('status', '==', 'Pending approval')),
    (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (e) => { console.error(e); setRows([]); }), []);
  return rows;
}

// The property owner's name and phone (listing agent and HQ only).
export async function getOwnerContact(id) {
  const s = await getDoc(doc(db, 'listings', id, 'private', 'owner'));
  return s.exists() ? s.data() : { name: '', phone: '' };
}

export const newListingId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// A new listing is live straight away (no HQ approval).
export async function createListing(user, data, contact) {
  const id = newListingId();
  const b = writeBatch(db);
  b.set(doc(db, 'listings', id), {
    ...data, agent: user.email, agentName: user.name, status: 'Active', okAt: serverTimestamp(), date: today(),
    hue: Math.floor(Math.random() * 360), at: Date.now(),
  });
  b.set(doc(db, 'listings', id, 'private', 'owner'), contact);
  await b.commit();
  return id;
}

// Saves changes. `status` is the new status (an older waiting or declined listing becomes 'Active').
export async function updateListing(l, data, contact, status) {
  const b = writeBatch(db);
  b.update(doc(db, 'listings', l.id), { ...data, status, why: l.status === 'Rejected' || l.status === 'Pending approval' ? '' : (l.why || ''), at: Date.now() });
  b.set(doc(db, 'listings', l.id, 'private', 'owner'), contact);
  await b.commit();
}

export async function deleteListing(l) {
  await deleteDoc(doc(db, 'listings', l.id, 'private', 'owner')).catch(() => {});
  await deleteDoc(doc(db, 'listings', l.id));
}

// HQ
export const approveListing = (l) => updateDoc(doc(db, 'listings', l.id), { status: 'Active', why: '', okAt: serverTimestamp() });
export const declineListing = (l, why) => updateDoc(doc(db, 'listings', l.id), { status: 'Rejected', why: why || '' });

