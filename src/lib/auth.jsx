'use client';
// Sign-in for the whole app.
// Only Gmail addresses that HQ has added to Firestore users/{gmail} (with a role) can get in.
// Use it in a component with:  const { status, user, signIn, signOut } = useAuth();
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut as fbSignOut, deleteUser,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebase';

const ROLES = ['agent', 'leader', 'hq'];
const AuthContext = createContext(null);

export const initialsOf = (name) =>
  String(name || '').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
export const slugOf = (name) =>
  String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Turns a users/{gmail} document into the user object the pages use.
function toUser(email, data, fbUser) {
  const name = String(data.name || fbUser.displayName || email).trim();
  return {
    email,
    uid: fbUser.uid,
    name,
    first: name.split(/\s+/)[0],
    initials: initialsOf(name),
    slug: slugOf(name),
    role: data.role,
    team: data.team || '',
    branch: data.branch || '',
    status: data.status || 'Active',
    joined: data.joined || '',
    suspension: data.susp || null, // { d: date, why: reason } when HQ suspends someone
  };
}

export function AuthProvider({ children }) {
  // status: 'loading' → 'signedOut' or 'ready'
  const [state, setState] = useState({ status: 'loading', user: null, notInvited: null, error: null });

  useEffect(() => onAuthStateChanged(auth, async (fbUser) => {
    if (!fbUser) {
      setState((s) => ({ ...s, status: 'signedOut', user: null }));
      return;
    }
    // Old "test account" sign-ins are no longer allowed.
    if (fbUser.isAnonymous) {
      await deleteUser(fbUser).catch(() => fbSignOut(auth));
      return;
    }
    const email = (fbUser.email || '').toLowerCase();
    try {
      const snap = await getDoc(doc(db, 'users', email));
      const data = snap.exists() ? snap.data() : null;
      if (!data || !ROLES.includes(data.role)) {
        await fbSignOut(auth);
        setState({ status: 'signedOut', user: null, notInvited: email, error: null });
        return;
      }
      setState({ status: 'ready', user: toUser(email, data, fbUser), notInvited: null, error: null });
    } catch (e) {
      console.error(e);
      await fbSignOut(auth);
      setState({
        status: 'signedOut', user: null, notInvited: null,
        error: e.code === 'permission-denied'
          ? 'No permission to open your account. Check that firestore.rules is published.'
          : 'Could not load your account: ' + e.message,
      });
    }
  }), []);

  const signIn = useCallback(async () => {
    setState((s) => ({ ...s, notInvited: null, error: null }));
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await signInWithPopup(auth, provider);
    } catch (e) {
      if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') {
        setState((s) => ({ ...s, error: 'Sign-in failed: ' + e.message }));
      }
    }
  }, []);

  const signOut = useCallback(() => fbSignOut(auth), []);
  const clearMessage = useCallback(() => setState((s) => ({ ...s, notInvited: null, error: null })), []);

  return (
    <AuthContext.Provider value={{ ...state, signIn, signOut, clearMessage }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
