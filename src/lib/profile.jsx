'use client';
// Each person's profile: profiles/{gmail}. Everyone invited can read profiles (it is the staff list
// for co-broke and deals). A person changes their own, except the bio: a new bio waits in
// `bioPending` until HQ approves it (firestore.rules).
//   profiles/{gmail} { email, uid, name, slug, role, team, branch, ren, phone, pic, bio, bioPending?, bioAt? }
//   profiles/{gmail}/private/info { ic, at }   IC number: only the person and HQ can read it (firestore.rules)
//
// <ProfileProvider> (inside the signed-in pages):
//   - keeps name, role, team and branch in step with users/{gmail};
//   - asks agents and leaders once for their REN, IC and phone;
//   - keeps an agent's public QHomeProp page up to date with their active listings;
//   - brings in new enquiries from the public page as leads.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { collection, deleteField, doc, getDoc, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './auth';
import { buildPage, writePage } from './publicPage';
import { today } from './dates';
import { pullEnquiries } from './leads';
import { useToast } from '@/components/Toast';
import ProfileModal from '@/components/ProfileModal';

const Ctx = createContext({ profile: null, ic: '', openProfile: () => {} });

// Malaysian IC: 12 digits, shown as 900101-14-5678.
export const icDigits = (s) => String(s || '').replace(/\D/g, '');
export const fmtIc = (s) => { const d = icDigits(s); return d.length === 12 ? d.slice(0, 6) + '-' + d.slice(6, 8) + '-' + d.slice(8) : String(s || '').trim(); };
export const icOk = (s) => icDigits(s).length === 12;
const icDoc = (email) => doc(db, 'profiles', email, 'private', 'info');
export const saveIc = (email, ic) => setDoc(icDoc(email), { ic: fmtIc(ic), at: Date.now() });
export async function getIc(email) { const s = await getDoc(icDoc(email)); return s.exists() ? s.data().ic || '' : ''; }
export const useProfile = () => useContext(Ctx);

// Everyone's profile, live (for pick lists).
export function useDirectory() {
  const [rows, setRows] = useState(null);
  useEffect(() => onSnapshot(collection(db, 'profiles'),
    (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.name || '').localeCompare(b.name || ''))),
    (e) => { console.error(e); setRows([]); }), []);
  return rows;
}

export const saveProfile = (email, f) => setDoc(doc(db, 'profiles', email), f, { merge: true });
export const requestBio = (email, bio) => setDoc(doc(db, 'profiles', email), { bioPending: bio, bioAt: Date.now() }, { merge: true });

// HQ
export function usePendingBios() {
  const [rows, setRows] = useState(null);
  useEffect(() => onSnapshot(query(collection(db, 'profiles'), where('bioAt', '>', 0)),
    (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.bioPending != null)),
    (e) => { console.error(e); setRows([]); }), []);
  return rows;
}
export const approveBio = (p) => updateDoc(doc(db, 'profiles', p.id), { bio: p.bioPending, bioPending: deleteField(), bioAt: deleteField() });
export const declineBio = (p) => updateDoc(doc(db, 'profiles', p.id), { bioPending: deleteField(), bioAt: deleteField() });

// Keeps my public page in step with my profile, my active listings and the co-broke listings I may market.
function usePagePublisher(user, profile) {
  const [own, setOwn] = useState(null);
  const [cob, setCob] = useState(null);
  const [cobListings, setCobListings] = useState({});
  const on = user.role !== 'hq';
  useEffect(() => {
    if (!on) return undefined;
    const map = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
    const u1 = onSnapshot(query(collection(db, 'listings'), where('agent', '==', user.email), where('status', '==', 'Active')),
      (s) => setOwn(map(s)), () => setOwn([]));
    const u2 = onSnapshot(query(collection(db, 'cobroke'), where('from', '==', user.email), where('state', '==', 'approved')),
      (s) => setCob(map(s)), () => setCob([]));
    return () => { u1(); u2(); };
  }, [on, user.email]);
  const cobKey = (cob || []).map((c) => c.lid).sort().join(',');
  useEffect(() => {
    if (!cobKey) { setCobListings({}); return undefined; }
    const subs = cobKey.split(',').map((id) => onSnapshot(doc(db, 'listings', id),
      (s) => setCobListings((m) => ({ ...m, [id]: s.exists() ? { id, ...s.data() } : null })), () => {}));
    return () => subs.forEach((u) => u());
  }, [cobKey]);
  useEffect(() => {
    if (!on || !profile || !profile.uid || own === null || cob === null) return undefined;
    const extra = Object.values(cobListings).filter(Boolean);
    const t = setTimeout(() => writePage(user.slug, buildPage(profile, user.status, [...own, ...extra])), 800);
    return () => clearTimeout(t);
  }, [on, profile, own, cob, cobListings, user.slug, user.status]);
}

export function ProfileProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [modal, setModal] = useState(null); // null | 'first' | 'edit'
  const [ic, setIc] = useState(null); // null while loading
  useEffect(() => onSnapshot(icDoc(user.email), (s) => setIc(s.exists() ? s.data().ic || '' : ''),
    (e) => { console.warn('IC not read', e.code || e.message); setIc(''); }), [user.email]);
  const asked = useRef(false);

  useEffect(() => onSnapshot(doc(db, 'profiles', user.email),
    (s) => setProfile(s.exists() ? s.data() : {}), (e) => { console.error(e); setProfile({}); }), [user.email]);

  // Name, role, team and branch come from HQ (users/{gmail}); copy them in when they change.
  useEffect(() => {
    if (!profile) return;
    // seen: the last day this person opened the app (counts as "active" for the HQ reminders, src/lib/reminders.js)
    const want = { email: user.email, uid: user.uid, name: user.name, slug: user.slug, role: user.role, team: user.team, branch: user.branch, seen: today() };
    if (Object.keys(want).some((k) => profile[k] !== want[k])) saveProfile(user.email, want).catch((e) => console.error(e));
  }, [profile, user]);

  // Ask once per visit for the REN number, IC and phone.
  useEffect(() => {
    if (!profile || ic === null || asked.current || user.role === 'hq' || user.status === 'Suspended') return;
    asked.current = true;
    let skip = false;
    try { skip = sessionStorage.getItem('qh_pf_later') === '1'; } catch (_) { /* ignore */ }
    if (!skip && (!profile.ren || !profile.phone || !ic)) setModal('first');
  }, [profile, ic, user.role, user.status]);

  usePagePublisher(user, profile);

  // New enquiries from my public page become leads (now and every 2 minutes).
  useEffect(() => {
    if (user.role === 'hq') return undefined;
    let stop = false;
    const pull = () => pullEnquiries(user).then((n) => {
      if (n && !stop) toast(n + ' new lead' + (n === 1 ? '' : 's') + ' from your QHomeProp page.');
    }).catch((e) => console.warn('enquiries not read', e.code || e.message));
    const first = setTimeout(pull, 1500);
    const id = setInterval(pull, 120000);
    return () => { stop = true; clearTimeout(first); clearInterval(id); };
  }, [user, toast]);

  const openProfile = useCallback(() => setModal('edit'), []);
  const close = useCallback(() => {
    if (modal === 'first') { try { sessionStorage.setItem('qh_pf_later', '1'); } catch (_) { /* ignore */ } }
    setModal(null);
  }, [modal]);
  const value = useMemo(() => ({ profile, ic: ic || '', openProfile }), [profile, ic, openProfile]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <ProfileModal open={!!modal} first={modal === 'first'} user={user} profile={profile || {}} ic={ic || ''} onClose={close}
        onSaved={() => { setModal(null); toast('Profile saved.'); }} />
    </Ctx.Provider>
  );
}

// Unused here but handy for pages that need one other person's profile.
export async function getProfile(email) {
  const s = await getDoc(doc(db, 'profiles', email));
  return s.exists() ? s.data() : null;
}
