'use client';
// The OLD app (shown at /legacy while screens are moved to React). Delete with src/engine/ at the end.
// Puts the old app on the page and starts it.
// 1. React draws the empty containers below.
// 2. Charts and Firebase are loaded from the installed packages (package.json).
// 3. The app itself (public/engine.js, made from src/engine/) is loaded and takes over.
import { useEffect } from 'react';
import { firebaseConfig } from '@/config/firebase';
import { ENGINE_VERSION } from '@/engine-version';

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error('Could not load ' + src));
    document.body.appendChild(s);
  });
}

async function start() {
  const [{ default: Chart }, { default: firebase }] = await Promise.all([
    import('chart.js/auto'),
    import('firebase/compat/app'),
  ]);
  await Promise.all([import('firebase/compat/auth'), import('firebase/compat/firestore')]);
  // The app code expects these as globals, as it did when they came from <script> tags.
  window.Chart = Chart;
  window.firebase = firebase;
  window.QH_FIREBASE_CONFIG = firebaseConfig;
  await loadScript('/engine.js?v=' + ENGINE_VERSION);
}

export default function LegacyApp() {
  useEffect(() => {
    // Start only once, even though React runs this twice in development.
    if (window.__qhStarted) return;
    window.__qhStarted = true;
    start().catch((err) => {
      console.error(err);
      document.getElementById('root').innerHTML =
        '<p style="padding:40px;font-family:sans-serif">The app could not start. ' +
        'Check your internet connection and reload the page.</p>';
    });
  }, []);

  // The app fills these itself. React creates them once and never redraws them.
  return (
    <>
      <div id="root" />
      <div className="scrim" id="scrim">
        <div className="modal" id="modal" role="dialog" aria-modal="true" />
      </div>
      <div className="toast" id="toast" role="status" />
    </>
  );
}
