'use client';
// Video Academy data.
//   subjects/{id}   { name, desc, order (watch in order?), pos, pl? (YouTube playlist id) }
//   lessons/{id}    { t (title), d (description), sub (subject id), pos, quiz, q?, yt? | url?, secs? }
//                   q = { question, answers: [3 texts], correct: 0-2 }
//   progress/{gmail} { lessons: { [lessonId]: { prog 0-100, quiz (passed), d (done date), w (last watched) } },
//                      current (lesson id) }
// Only HQ may change subjects and lessons; each person saves only their own progress (firestore.rules).
import { useEffect, useMemo, useState } from 'react';
import {
  collection, deleteDoc, deleteField, doc, onSnapshot, setDoc, updateDoc, writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { today } from './dates';
import { fmtLen } from './youtube';

export const newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- reading ---------- */

// Subjects and lessons, live. Lessons come sorted by subject order, then their position.
export function useAcademy() {
  const [subjects, setSubjects] = useState(null);
  const [lessons, setLessons] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    const fail = (e) => { console.error(e); setError(e); };
    const u1 = onSnapshot(collection(db, 'subjects'), (s) => setSubjects(s.docs.map((d) => ({ id: d.id, ...d.data() }))), fail);
    const u2 = onSnapshot(collection(db, 'lessons'), (s) => setLessons(s.docs.map((d) => ({ id: d.id, ...d.data() }))), fail);
    return () => { u1(); u2(); };
  }, []);
  return useMemo(() => {
    if (!subjects || !lessons) return { loading: !error, error, subjects: [], lessons: [] };
    const subs = [...subjects].sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0) || a.name.localeCompare(b.name));
    const rank = new Map(subs.map((s, i) => [s.id, i]));
    const ls = [...lessons].sort((a, b) =>
      (rank.get(a.sub) ?? 1e9) - (rank.get(b.sub) ?? 1e9) || (a.pos ?? 0) - (b.pos ?? 0));
    return { loading: false, error, subjects: subs, lessons: ls };
  }, [subjects, lessons, error]);
}

// One person's progress, live: { lessons: {...}, current }.
export function useProgress(email) {
  const [prog, setProg] = useState(null);
  useEffect(() => {
    if (!email) return undefined;
    return onSnapshot(doc(db, 'progress', email), (s) => setProg(s.exists() ? s.data() : {}),
      (e) => { console.error(e); setProg({}); });
  }, [email]);
  return prog;
}

/* ---------- rules for one lesson / subject ---------- */

export const lessonsIn = (lessons, sid) => lessons.filter((l) => l.sub === sid);
export const recOf = (progress, l) => (progress && progress.lessons && progress.lessons[l.id]) || null;
// Done = watched 90% or more, and quiz passed if it has one.
export const isDone = (l, r) => !!r && r.prog >= 90 && (!l.quiz || !!r.quiz);
export function firstOpenIn(lessons, sid, progress) {
  const ix = lessonsIn(lessons, sid);
  return ix.find((l) => !isDone(l, recOf(progress, l))) || ix[ix.length - 1] || null;
}
// In an "in order" subject, lessons after the first unfinished one are locked.
export function isLocked(l, subject, lessons, progress) {
  if (!subject || !subject.order) return false;
  const ix = lessonsIn(lessons, subject.id), first = firstOpenIn(lessons, subject.id, progress);
  return ix.indexOf(l) > ix.indexOf(first);
}
export const subjectLength = (lessons, sid) => {
  const sec = lessonsIn(lessons, sid).reduce((a, l) => a + (l.secs || 0), 0);
  return sec ? fmtLen(sec) : '';
};
export const lessonLength = (l, isHQ) => (l.secs ? fmtLen(l.secs) : l.url ? 'Website link' : l.yt && isHQ ? 'Measuring length…' : '');
export const sourceOf = (l) => (l.url ? { kind: 'url', url: l.url } : l.yt ? { kind: 'yt', id: l.yt } : null);
// % of all lessons this person has done
export const academyPercent = (lessons, progress) =>
  lessons.length ? Math.round(lessons.filter((l) => isDone(l, recOf(progress, l))).length / lessons.length * 100) : 0;

/* ---------- saving progress (the signed-in person only) ---------- */

// Saves part of one lesson's record; keeps the done date and the last-watched date up to date.
export function saveLessonProgress(email, lesson, oldRec, change, current) {
  const r = { prog: 0, quiz: false, ...(oldRec || {}), ...change };
  const done = isDone(lesson, r);
  if (done && !r.d) r.d = today();
  r.w = today();
  const data = { lessons: { [lesson.id]: r } };
  if (current) data.current = current;
  return setDoc(doc(db, 'progress', email), data, { merge: true });
}
export const saveCurrentLesson = (email, lessonId) =>
  setDoc(doc(db, 'progress', email), { current: lessonId }, { merge: true });

/* ---------- HQ: subjects ---------- */

export async function saveSubject(subjects, id, data) {
  if (id) return updateDoc(doc(db, 'subjects', id), data);
  const pos = subjects.reduce((m, s) => Math.max(m, s.pos ?? 0), 0) + 1;
  const sid = newId('S');
  await setDoc(doc(db, 'subjects', sid), { ...data, pos });
  return sid;
}
// Deletes a subject and its lessons. (Old progress records for them are simply no longer shown.)
export async function deleteSubject(subject, lessons) {
  const gone = lessonsIn(lessons, subject.id);
  const b = writeBatch(db);
  gone.forEach((l) => b.delete(doc(db, 'lessons', l.id)));
  b.delete(doc(db, 'subjects', subject.id));
  await b.commit();
}

/* ---------- HQ: lessons ---------- */

export async function saveLesson(lessons, id, data) {
  if (id) return updateDoc(doc(db, 'lessons', id), data);
  const pos = lessonsIn(lessons, data.sub).reduce((m, l) => Math.max(m, l.pos ?? 0), 0) + 1;
  const lid = newId('L');
  await setDoc(doc(db, 'lessons', lid), { ...data, pos });
  return lid;
}
export const removeVideo = (id) => updateDoc(doc(db, 'lessons', id), { yt: deleteField(), url: deleteField(), secs: deleteField() });
export const deleteLesson = (id) => deleteDoc(doc(db, 'lessons', id));
export const setLessonLength = (id, secs) => updateDoc(doc(db, 'lessons', id), { secs: Math.round(secs) });

// Swap the places of two lessons in the same subject.
export async function swapLessons(a, b) {
  const pa = a.pos ?? 0, pb = b.pos ?? 0;
  const batch = writeBatch(db);
  batch.update(doc(db, 'lessons', a.id), { pos: pb === pa ? pa + 1 : pb });
  batch.update(doc(db, 'lessons', b.id), { pos: pa });
  await batch.commit();
}

// Playlist import: ids in playlist order with titles. Videos already in the Academy are moved
// into this subject (keeping everyone's progress) instead of being added twice.
export async function importPlaylist({ subjects, lessons, into, name, order, list, ids, titles }) {
  let sid = into;
  const batch = writeBatch(db);
  if (!sid) {
    sid = newId('S');
    const pos = subjects.reduce((m, s) => Math.max(m, s.pos ?? 0), 0) + 1;
    batch.set(doc(db, 'subjects', sid), { name: name || 'New subject', desc: '', order, pl: list, pos });
  } else {
    batch.update(doc(db, 'subjects', sid), { order });
  }
  let added = 0, moved = 0;
  const others = lessonsIn(lessons, sid).filter((l) => !ids.includes(l.yt));
  ids.forEach((id, i) => {
    const ex = lessons.find((l) => l.yt === id);
    if (ex) {
      if (ex.sub !== sid) moved++;
      batch.update(doc(db, 'lessons', ex.id), { sub: sid, pos: i + 1 });
    } else {
      added++;
      batch.set(doc(db, 'lessons', newId('L') + i), { t: titles[i] || 'Video ' + (i + 1), d: '', sub: sid, pos: i + 1, quiz: false, yt: id });
    }
  });
  // lessons that were in the subject but not in the playlist go after it
  others.forEach((l, i) => batch.update(doc(db, 'lessons', l.id), { pos: ids.length + i + 1 }));
  await batch.commit();
  return { sid, added, moved };
}
