'use client';
// Shown on pages that are not rewritten in React yet. Links to the same screen in the old app.
import { usePathname } from 'next/navigation';
import { PAGES } from '@/lib/nav';

export default function NotConverted() {
  const path = usePathname();
  const legacy = (PAGES[path] && PAGES[path].legacy) || '';
  return (
    <div className="card" style={{ maxWidth: 560 }}>
      <h3 style={{ marginTop: 0 }}>This screen is being moved to the new version</h3>
      <p className="muted">
        Until then, it works as before in the old version of the Agent Hub.
      </p>
      {/* A normal link (not <Link>) so the old app starts fresh. */}
      <a className="btn primary" href={'/legacy' + legacy}>Open in the old version</a>
    </div>
  );
}
