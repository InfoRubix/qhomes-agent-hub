'use client';
// Private files: challenge proof and selfie check-ins, in Firestore files/{id} { d: data URL, n: name, by, at, u }.
// Only invited people can view them (unlike photos/, which are public for the QHomeProp pages).
import { useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { shrinkImg } from './photos';

const readAsDataUrl = (file) => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(r.result);
  r.onerror = () => no(new Error('That file could not be read.'));
  r.readAsDataURL(file);
});

// Saves a photo (shrunk) or a small PDF. Returns the file id.
export async function saveFile(file, byName) {
  let d;
  if (/^image\//.test(file.type)) {
    d = await shrinkImg(file, 1280, 0.7);
    if (d.length > 800000) d = await shrinkImg(file, 900, 0.6);
  } else {
    if (file.size > 700000) throw new Error('That file is too big. Use a photo, or a PDF under 700 KB.');
    d = await readAsDataUrl(file);
  }
  const id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  try {
    await setDoc(doc(db, 'files', id), { d, n: String(file.name || '').slice(0, 120), by: byName || '', at: Date.now(), u: auth.currentUser ? auth.currentUser.uid : '' });
  } catch (e) {
    throw new Error(e.code === 'permission-denied' ? 'Uploads are not allowed. HQ needs to publish the newest firestore.rules.' : 'Upload failed: ' + e.message);
  }
  return id;
}

const cache = {};
export function useFile(id) {
  const [f, setF] = useState(id && cache[id] ? cache[id] : null);
  useEffect(() => {
    if (!id) { setF(null); return undefined; }
    if (cache[id]) { setF(cache[id]); return undefined; }
    let live = true;
    getDoc(doc(db, 'files', id)).then((s) => { const v = s.exists() ? s.data() : { d: null }; cache[id] = v; if (live) setF(v); }).catch(() => { if (live) setF({ d: null }); });
    return () => { live = false; };
  }, [id]);
  return f;
}
