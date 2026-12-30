'use client';
// /dashboard: the agent, team leader or HQ dashboard. HQ also sees the one-time copy from the old version.
import CopyOldData from '@/components/CopyOldData';
import AgentDash from '@/components/dash/AgentDash';
import LeaderDash from '@/components/dash/LeaderDash';
import HQDash from '@/components/dash/HQDash';
import { useAuth } from '@/lib/auth';

export default function Page() {
  const { user } = useAuth();
  return (
    <div className="dash">
      {user.role === 'hq' ? <><HQDash /><CopyOldData /></> : user.role === 'leader' ? <LeaderDash user={user} /> : <AgentDash user={user} />}
    </div>
  );
}
