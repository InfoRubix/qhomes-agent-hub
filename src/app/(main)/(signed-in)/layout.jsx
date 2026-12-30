'use client';
// Every page in (signed-in) needs a signed-in, invited user.
// Signed out → /login. Suspended → the suspended screen. Page not for this role → /dashboard.
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import Suspended from '@/components/Suspended';
import { useAuth } from '@/lib/auth';
import { canOpen } from '@/lib/nav';
import { ProfileProvider } from '@/lib/profile';

export default function SignedInLayout({ children }) {
  const { status, user } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const allowed = status === 'ready' && canOpen(user.role, path);

  useEffect(() => {
    if (status === 'signedOut') router.replace('/login');
    else if (status === 'ready' && !canOpen(user.role, path)) router.replace('/dashboard');
  }, [status, user, path, router]);

  if (status !== 'ready' || !allowed) {
    return <div className="muted" style={{ padding: 48, textAlign: 'center' }}>Loading…</div>;
  }
  if (user.role !== 'hq' && user.status === 'Suspended') return <Suspended />;
  // key: everything profile-related starts fresh when a different person signs in
  return <ProfileProvider key={user.email}><AppShell>{children}</AppShell></ProfileProvider>;
}
