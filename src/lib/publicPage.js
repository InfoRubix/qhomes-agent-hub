'use client';
// The public QHomeProp page of each agent: public/{slug}. Anyone with the link can view it.
// It holds only what buyers may see: name, REN, phone, branch, bio, photo and active listings.
// Owner details and the agent's Gmail are never put here.
//   public/{slug}       { uid, name, ren, phone, branch, bio, pic, off, listings: [...], updatedAt }
//   public/{slug}/enq   buyers' enquiries; the agent's app turns them into leads, then deletes them.
//   public/_firm        company details (HQ sets them).
// Only the agent (their uid) or HQ can change a page (firestore.rules).
import { useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { db } from './firebase';

export const FIRM0 = { name: 'Quality Homes Realty (M) Sdn. Bhd.', reg: '', phone: '', addr: '' };
export const firmLine = (f) => (f || FIRM0).name + ((f || FIRM0).reg ? ' (' + f.reg + ')' : '');

export function useFirm() {
  const [firm, setFirm] = useState(FIRM0);
  useEffect(() => onSnapshot(doc(db, 'public', '_firm'),
    (s) => setFirm({ ...FIRM0, ...(s.exists() ? s.data() : {}) }), () => {}), []);
  return firm;
}

export const pageUrl = (slug, lid) =>
  (typeof window !== 'undefined' ? window.location.origin : '') + '/p#' + slug + (lid ? '/' + lid : '');

export function waLink(phone, text) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '6' + d;
  return 'https://wa.me/' + d + (text ? '?text=' + encodeURIComponent(text) : '');
}

// What a buyer may see of one listing.
export const publicListing = (l) => ({
  id: l.id, t: l.title || '', price: +l.price || 0, rent: !!l.rent, type: l.type || '', area: l.area || '',
  beds: +l.beds || 0, baths: +l.baths || 0, sqft: +l.sqft || 0, tenure: l.tenure || '', furn: l.furn || '',
  desc: l.desc || '', hue: +l.hue || 200, ph: (l.ph || []).slice(0, 10), land: +l.land || 0, ttl: l.ttl || '',
  bumi: l.bumi || '', occ: l.occ || '', mfee: +l.mfee || 0, cpark: +l.cpark || 0, floor: l.floor || '', facing: l.facing || '',
});

// The page document for one person. `status` comes from users/{gmail}.
export function buildPage(profile, status, listings) {
  const off = status === 'Suspended' || status === 'Inactive';
  return {
    uid: profile.uid, name: profile.name || '', ren: profile.ren || '', phone: profile.phone || '',
    branch: profile.branch || '', bio: profile.bio || '', pic: profile.pic || '', off,
    listings: off ? [] : listings.filter((l) => l.status === 'Active').map(publicListing),
  };
}

const last = {};
// Writes the page if it changed since the last write from this browser.
export async function writePage(slug, page) {
  if (!slug || !page.uid) return false;
  const j = JSON.stringify(page);
  if (last[slug] === j) return false;
  last[slug] = j;
  try {
    await setDoc(doc(db, 'public', slug), { ...page, updatedAt: Date.now() });
    return true;
  } catch (e) {
    delete last[slug];
    console.warn('public page not saved', e.code || e.message);
    return false;
  }
}

// HQ (or anyone allowed) rebuilds one person's page from the database, e.g. after approving a listing.
export async function publishPageOf(email) {
  const [ps, us] = await Promise.all([getDoc(doc(db, 'profiles', email)), getDoc(doc(db, 'users', email))]);
  if (!ps.exists() || !ps.data().uid || !ps.data().slug) return false;
  const p = ps.data();
  if (p.role === 'hq') return false;
  const own = await getDocs(query(collection(db, 'listings'), where('agent', '==', email), where('status', '==', 'Active')));
  const cob = await getDocs(query(collection(db, 'cobroke'), where('from', '==', email), where('state', '==', 'approved')));
  const ids = [...new Set(cob.docs.map((d) => d.data().lid))];
  const extra = (await Promise.all(ids.map((id) => getDoc(doc(db, 'listings', id)))))
    .filter((s) => s.exists()).map((s) => ({ id: s.id, ...s.data() }));
  const all = [...own.docs.map((d) => ({ id: d.id, ...d.data() })), ...extra];
  return writePage(p.slug, buildPage(p, us.exists() ? us.data().status : '', all));
}
