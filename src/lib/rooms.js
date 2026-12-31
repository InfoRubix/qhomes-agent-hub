'use client';
// Meeting rooms.
//   rooms/{id}    { n: name, cap: people, place }                   HQ adds, edits and removes rooms
//   bookings/{id} { date, room, h: start hour 0-23, len: 1-MAX_LEN hours, who (gmail), whoName, why, in, at }
//                 Open 24 hours, every day. A booking may run past midnight (h + len > 24).
// Everyone invited can see rooms and bookings. Only team leaders and HQ can book, in their own name;
// only the person who booked (or HQ) can check in or cancel. Rules: firestore.rules.
import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from './firebase';

export const HOURS = Array.from({ length: 24 }, (_, i) => i);
export const MAX_LEN = 8;
export const BOOK_DAYS = 90; // how many days ahead can be booked (today included)
export const DAY_FROM = 7, DAY_TO = 22; // hours shown by default (7am to 10pm); the rest behind "Show all 24 hours"
export const hourLabel = (h0) => { const h = ((h0 % 24) + 24) % 24; return `${h % 12 === 0 ? 12 : h % 12}:00 ${h >= 12 ? 'pm' : 'am'}${h0 >= 24 ? ' (next day)' : ''}`; };
export const canBook = (user) => user.role === 'hq' || user.role === 'leader';
export const placesOf = (rooms) => [...new Set((rooms || []).map((r) => r.place || '').filter(Boolean))].sort();
const newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function useRooms() {
  const [rooms, setRooms] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => onSnapshot(collection(db, 'rooms'),
    (s) => setRooms(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(a.n).localeCompare(String(b.n)))),
    (e) => { console.error(e); setError(e); setRooms([]); }), []);
  return { rooms, error };
}

// Bookings from a date onwards (today and later).
export function useBookings(from) {
  const [list, setList] = useState(null);
  useEffect(() => onSnapshot(query(collection(db, 'bookings'), where('date', '>=', from)),
    (s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (e) => { console.error(e); setList([]); }), [from]);
  return list;
}

export const addRoom = (n, cap, place) => setDoc(doc(db, 'rooms', newId('r')), { n, cap, place: place || '' });
export const setRoomPlace = (r, place) => updateDoc(doc(db, 'rooms', r.id), { place: place || '' });
// Bookings keep the room id, so a new name or place shows on them straight away.
export const updateRoom = (r, { n, cap, place }) => updateDoc(doc(db, 'rooms', r.id), { n, cap, place: place || '' });
export const removeRoom = (r) => deleteDoc(doc(db, 'rooms', r.id));

// Hours since a fixed day, so bookings on different days (and past midnight) can be compared.
const dayNo = (d) => Math.round(Date.parse(d + 'T00:00:00Z') / 864e5);
export const startOf = (b) => dayNo(b.date) * 24 + b.h;
export const clashes = (bookings, date, room, h, len) => {
  const a = dayNo(date) * 24 + h;
  return bookings.some((o) => o.room === room && a < startOf(o) + o.len && startOf(o) < a + len);
};
// The part of a booking that falls on one day: { from, to } hours of that day (0-24), or null.
export function partOn(b, date) {
  const d0 = dayNo(date) * 24, s = startOf(b), e = s + b.len;
  const from = Math.max(s, d0), to = Math.min(e, d0 + 24);
  return from < to ? { from: from - d0, to: to - d0 } : null;
}

export function book(user, { date, room, h, len, why }) {
  return setDoc(doc(db, 'bookings', newId('b')), { date, room, h, len, why, who: user.email, whoName: user.name, in: false, at: Date.now() });
}
export const checkIn = (b) => updateDoc(doc(db, 'bookings', b.id), { in: true });
export const cancelBooking = (b) => deleteDoc(doc(db, 'bookings', b.id));
