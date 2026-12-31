'use client';
// Photos (listing photos, profile photos) live in Firestore photos/{id} as small JPEG data,
// with a smaller copy in photos/{id}-t for lists. Anyone can view them, because they show on
// the public QHomeProp pages. Only invited people can upload; only the uploader or HQ can delete.
import { useEffect, useState } from 'react';
import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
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
  return savePhotoData(full, thumb, byName);
}

// Saves a picture that is already a JPEG data: URL (e.g. a poster drawn from a template). Returns the photo id.
export async function savePhotoData(full, thumb, byName) {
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

// A challenge poster (HQ): JPG or PNG only, at most POSTER_MB before shrinking. Returns the photo id.
export const POSTER_MB = 8;
export function savePoster(file, byName) {
  if (!file || !/^image\/(jpeg|png)$/.test(file.type)) return Promise.reject(new Error('Choose a JPG or PNG picture.'));
  if (file.size > POSTER_MB * 1024 * 1024) return Promise.reject(new Error(`That picture is over ${POSTER_MB} MB. Choose a smaller one.`));
  return savePhoto(file, byName, 1400);
}
// Removes a photo and its thumbnail (uploader or HQ). Errors are ignored: a left-over photo is harmless.
export async function removePhoto(id) {
  if (!id) return;
  await Promise.all([deleteDoc(doc(db, 'photos', id)), deleteDoc(doc(db, 'photos', id + '-t'))]).catch(() => {});
  delete cache[id]; delete cache[id + '-t'];
}

// The data: URL of a photo (or null if missing), outside React.
export function getPhoto(id) {
  if (!id) return Promise.resolve(null);
  if (id in cache) return Promise.resolve(cache[id]);
  return (waiting[id] ||= getDoc(doc(db, 'photos', id))
    .then((s) => { const d = s.exists() ? s.data().d : null; cache[id] = d; return d; })
    .catch(() => { delete waiting[id]; return null; }));
}

// The data: URL of a photo, or null while loading / if missing.
export function usePhoto(id) {
  const [src, setSrc] = useState(id && cache[id] ? cache[id] : null);
  useEffect(() => {
    if (!id) { setSrc(null); return undefined; }
    if (id in cache) { setSrc(cache[id]); return undefined; }
    let live = true;
    getPhoto(id).then((d) => { if (live) setSrc(d); });
    return () => { live = false; };
  }, [id]);
  return src;
}
