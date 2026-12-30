'use client';
// What a suspended agent or leader sees instead of the app.
import Logo from './Logo';
import { useAuth } from '@/lib/auth';
import { fmtDate } from '@/lib/dates';

export default function Suspended() {
  const { user, signOut } = useAuth();
  const s = user.suspension || {};
  return (
    <div className="susp">
      <div className="card">
        <Logo height={64} />
        <h2 style={{ fontSize: 22 }}>Your account is suspended</h2>
        <p className="muted" style={{ margin: 0 }}>
          {user.name}
          {s.d ? <><br />Suspended by HQ on {fmtDate(s.d)}</> : null}
        </p>
        {s.why ? (
          <div className="card" style={{ background: '#f7f8fb', padding: 14, width: '100%', textAlign: 'left' }}>
            <div className="small muted">Reason</div><b style={{ fontWeight: 600 }}>{s.why}</b>
          </div>
        ) : null}
        <p className="small muted" style={{ margin: 0 }}>
          Listings, challenges and your QHomeProp page are paused. Talk to your team leader or HQ to get back on track.
        </p>
        <button type="button" className="btn" style={{ width: '100%', justifyContent: 'center' }} onClick={signOut}>Sign out</button>
      </div>
    </div>
  );
}
