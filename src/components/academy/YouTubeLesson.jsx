'use client';
// Plays a YouTube lesson inside the app and tracks how far the agent has watched.
// Skipping ahead past the furthest point watched is blocked. Progress is reported with
// onProgress(percent); onStop(seconds) is called when the video is paused or ends.
import { useEffect, useRef, useState } from 'react';
import { loadYT } from '@/lib/youtube';
import { useToast } from '@/components/Toast';

export default function YouTubeLesson({ lesson, startPct, onProgress, onStop }) {
  const box = useRef(null);
  const toast = useToast();
  const [error, setError] = useState(null);
  // keep the latest callbacks without restarting the player
  const cb = useRef({ onProgress, onStop, toast });
  cb.current = { onProgress, onStop, toast };

  useEffect(() => {
    let pl = null, timer = null, alive = true, ready = false;
    let dur = 0, maxT = 0, warned = 0, prog = startPct || 0;
    const noSkip = () => {
      if (Date.now() - warned > 4000) { warned = Date.now(); cb.current.toast('Skipping ahead is turned off. Watch from where you stopped.'); }
    };
    const setDur = (d) => { if (!(d > 0) || dur) return; dur = d; maxT = prog >= 100 ? d : (prog / 100) * d; };
    // t = where the video is now; returns a time to jump back to if the agent skipped ahead
    const step = (t) => {
      if (!dur) return null;
      if (t > maxT + 2.5) { noSkip(); return maxT; }
      if (t > maxT) maxT = t;
      const pct = Math.min(100, Math.floor((maxT / dur) * 100 + (dur - maxT < 1.5 ? 1 : 0)));
      if (pct > prog) { prog = pct; cb.current.onProgress(pct); }
      return null;
    };
    loadYT().then(() => {
      if (!alive || !box.current) return;
      const holder = document.createElement('div');
      box.current.appendChild(holder);
      pl = new window.YT.Player(holder, {
        videoId: lesson.yt, width: '100%', height: '100%',
        playerVars: { rel: 0, modestbranding: 1, playsinline: 1, disablekb: 1 },
        events: {
          onReady: () => {
            ready = true;
            setDur(pl.getDuration());
            if (maxT > 1 && maxT < dur - 1) pl.cueVideoById({ videoId: lesson.yt, startSeconds: Math.floor(maxT) });
          },
          onStateChange: (e) => {
            if (e.data === 1) setDur(pl.getDuration());
            if (e.data === 2 || e.data === 0) { if (e.data === 0) step(dur); cb.current.onStop(maxT); }
          },
          onError: (e) => setError(e.data === 101 || e.data === 150
            ? 'The video owner has turned off playing it on other websites.'
            : 'The link may be wrong, private or removed.'),
        },
      });
      timer = setInterval(() => {
        if (!ready || !pl.getCurrentTime) return;
        const back = step(pl.getCurrentTime());
        if (back != null) pl.seekTo(back, true);
      }, 500);
    });
    return () => {
      alive = false;
      clearInterval(timer);
      if (pl) { cb.current.onStop(maxT, true); try { pl.destroy(); } catch { /* gone */ } }
    };
  }, [lesson.id, lesson.yt]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="player vid" aria-label="Lesson video">
      <span className="wm">QHomes Realty</span>
      <div ref={box} style={{ position: 'absolute', inset: 0 }} />
      {error ? (
        <div className="vidmsg"><b>This YouTube video can&apos;t play here</b><span className="small">{error} Ask HQ to check the lesson video.</span></div>
      ) : null}
    </div>
  );
}
