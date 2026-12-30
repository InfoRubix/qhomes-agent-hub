'use client';
// Meeting rooms.
//   rooms/{id}    { n: name, cap: people }                          HQ adds and removes rooms
//   bookings/{id} { date, room, h: start hour 9-17, len: 1-3, who (gmail), whoName, why, in, at }
// Anyone invited can see bookings and book a free slot in their own name; only the person who
// booked (or HQ) can check in or cancel. Rules: firestore.rules.
import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from './firebase';

export const HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17];
export const hourLabel = (h) => `${h > 12 ? h - 12 : h}:00 ${h >= 12 ? 'pm' : 'am'}`;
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

export const addRoom = (n, cap) => setDoc(doc(db, 'rooms', newId('r')), { n, cap });
export const removeRoom = (r) => deleteDoc(doc(db, 'rooms', r.id));

export const clashes = (bookings, date, room, h, len) =>
  bookings.some((o) => o.date === date && o.room === room && h < o.h + o.len && o.h < h + len);

export function book(user, { date, room, h, len, why }) {
  return setDoc(doc(db, 'bookings', newId('b')), { date, room, h, len, why, who: user.email, whoName: user.name, in: false, at: Date.now() });
}
export const checkIn = (b) => updateDoc(doc(db, 'bookings', b.id), { in: true });
export const cancelBooking = (b) => deleteDoc(doc(db, 'bookings', b.id));
