'use client';
// "/": sends people to the right place.
// Links made by the old app (QR check-in #ci=…, agent QR #ag=…, public page #p/…) still work:
// public pages (#p/…) go to /p; check-in codes go to the old app until those screens are converted.
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    const h = window.location.hash;
    if (/^#p\//.test(h)) { window.location.replace('/p#' + h.slice(3)); return; }
    if (/^#(ci=|ag=)/.test(h)) { window.location.replace('/legacy' + h); return; }
    router.replace('/dashboard');
  }, [router]);
  return <div className="muted" style={{ padding: 48, textAlign: 'center' }}>Loading…</div>;
}
