'use client';
// One-time copy of the Academy from the OLD app (everything in app/live) into the new collections.
// Uses the same ids, so running it again just copies the same things again (nothing is doubled).
// HQ only. Remove after stage 7, when all data has been moved.
import { collection, doc, getDoc, getDocs, writeBatch } from 'firebase/firestore';
import { db } from './firebase';

// The old app's shared 'X' part (Takwim programs, rooms, bookings).
export async function readLegacyX() {
  const snap = await getDoc(doc(db, 'app', 'live'));
  if (!snap.exists() || !snap.data().json) return null;
  return JSON.parse(snap.data().json).X || null;
}

export async function readLegacy() {
  const snap = await getDoc(doc(db, 'app', 'live'));
  if (!snap.exists() || !snap.data().json) return null;
  return JSON.parse(snap.data().json).S || null;
}

export async function copyAcademyFromLegacy() {
  const S = await readLegacy();
  if (!S || !Array.isArray(S.lessons) || !S.lessons.length) return { subjects: 0, lessons: 0, people: 0, skipped: [] };

  // People are stored by name in the old app; the new one uses their Gmail.
  const users = await getDocs(collection(db, 'users'));
  const emailOf = new Map(users.docs.map((d) => [String(d.data().name || '').trim().toLowerCase(), d.id]));

  const subjects = Array.isArray(S.subjects) && S.subjects.length ? S.subjects : [{ id: 'S1', name: 'General', order: true }];
  const known = new Set(subjects.map((s) => s.id));
  const writes = [];
  subjects.forEach((s, i) => writes.push(['subjects', s.id, {
    name: s.name, desc: s.desc || '', order: !!s.order, pos: i + 1, ...(s.pl ? { pl: s.pl } : {}),
  }]));
  const posIn = {};
  S.lessons.forEach((l) => {
    const sub = known.has(l.sub) ? l.sub : subjects[0].id;
    posIn[sub] = (posIn[sub] || 0) + 1;
    const q = Array.isArray(l.q) && l.q[0] ? { question: l.q[0], answers: l.q[1], correct: l.q[2] } : null;
    writes.push(['lessons', l.id, {
      t: l.t, d: l.d || '', sub, pos: posIn[sub], quiz: !!l.quiz, q,
      ...(l.yt ? { yt: l.yt } : {}), ...(l.url ? { url: l.url } : {}), ...(l.secs ? { secs: l.secs } : {}),
    }]);
  });
  const skipped = [];
  let people = 0;
  Object.entries(S.people || {}).forEach(([name, p]) => {
    if (!p || !p.lessons || !Object.keys(p.lessons).length) return;
    const email = emailOf.get(name.trim().toLowerCase());
    if (!email) { skipped.push(name); return; }
    people++;
    writes.push(['progress', email, { lessons: p.lessons, ...(p.current ? { current: p.current } : {}) }, true]);
  });

  // Firestore takes at most 500 writes at once.
  for (let i = 0; i < writes.length; i += 450) {
    const b = writeBatch(db);
    writes.slice(i, i + 450).forEach(([col, id, data, merge]) => b.set(doc(db, col, id), data, merge ? { merge: true } : {}));
    await b.commit();
  }
  return { subjects: subjects.length, lessons: S.lessons.length, people, skipped };
}
