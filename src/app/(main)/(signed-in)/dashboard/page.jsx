'use client';
// /dashboard (not converted yet: links to the old app). HQ also sees the one-time copy from the old version.
import NotConverted from '@/components/NotConverted';
import CopyOldData from '@/components/CopyOldData';
import { useAuth } from '@/lib/auth';

export default function Page() {
  const { user } = useAuth();
  return (
    <>
      {user.role === 'hq' && <CopyOldData />}
      <NotConverted />
    </>
  );
}
