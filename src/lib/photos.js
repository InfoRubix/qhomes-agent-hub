'use client';
// Photos (listing photos, profile photos) live in Firestore photos/{id} as small JPEG data,
// with a smaller copy in photos/{id}-t for lists. Anyone can view them, because they show on
// the public QHomeProp pages. Only invited people can upload; only the uploader or HQ can delete.
import { useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';

// Shrinks an image file to at most `max` pixels on its longest side. Returns a data: URL.
export function shrinkImg(file, max, quality) {
  return new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      ok(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => no(new Error('That photo could not be read.'));
    img.src = URL.createObjectURL(file);
  });
}

const cache = {};
const waiting = {};

// Saves a photo and its thumbnail. Returns the photo id.
export async function savePhoto(file, byName, max = 1280) {
  let full = await shrinkImg(file, max, 0.72);
  if (full.length > 800000) full = await shrinkImg(file, 1000, 0.6);
  const thumb = await shrinkImg(file, 480, 0.68);
  const id = 'ph' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const meta = { by: byName || '', at: Date.now(), u: auth.currentUser ? auth.currentUser.uid : '' };
  try {
    await setDoc(doc(db, 'photos', id), { d: full, ...meta });
    await setDoc(doc(db, 'photos', id + '-t'), { d: thumb, ...meta });
  } catch (e) {
    throw new Error(e.code === 'permission-denied'
      ? 'Photo uploads are not switched on yet. HQ needs to publish the new firestore.rules.'
      : 'Upload failed: ' + e.message);
  }
  cache[id] = full;
  cache[id + '-t'] = thumb;
  return id;
}

// The data: URL of a photo, or null while loading / if missing.
export function usePhoto(id) {
  const [src, setSrc] = useState(id && cache[id] ? cache[id] : null);
  useEffect(() => {
    if (!id) { setSrc(null); return undefined; }
    if (id in cache) { setSrc(cache[id]); return undefined; }
    let live = true;
    (waiting[id] ||= getDoc(doc(db, 'photos', id))
      .then((s) => { const d = s.exists() ? s.data().d : null; cache[id] = d; return d; })
      .catch(() => { delete waiting[id]; return null; }))
      .then((d) => { if (live) setSrc(d); });
    return () => { live = false; };
  }, [id]);
  return src;
}
