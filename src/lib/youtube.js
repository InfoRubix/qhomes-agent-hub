// YouTube helpers: read video ids from links, load YouTube's player, measure video length,
// read a playlist and video titles. Browser only.

// A YouTube link (any form) or an 11-letter id → the id, or null.
export function ytId(s) {
  s = (s || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  let u;
  try { u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch { return null; }
  const h = u.hostname.replace(/^(www|m|music)\./, '');
  let id = null;
  if (h === 'youtu.be') id = u.pathname.split('/')[1];
  else if (/^youtube(-nocookie)?\.com$/.test(h)) {
    id = u.searchParams.get('v');
    if (!id) { const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([\w-]{11})/); id = m && m[2]; }
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

// The playlist id in a link (the part after list=), or null.
export const playlistId = (s) => ((s || '').match(/[?&]list=([\w-]+)/) || [])[1] || null;

// A full http(s) link, cleaned up, or null.
export const okUrl = (s) => {
  try { const u = new URL(String(s || '').trim()); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; }
};
export const linkHost = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'the website'; } };

export const thumb = (id, size = 'mqdefault') => `https://i.ytimg.com/vi/${id}/${size}.jpg`;

// Loads YouTube's player script once.
let ytReady;
export function loadYT() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (!ytReady) {
    ytReady = new Promise((res) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev && prev(); res(); };
      if (!document.getElementById('ytapi')) {
        const s = document.createElement('script');
        s.id = 'ytapi';
        s.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(s);
      }
    });
  }
  return ytReady;
}

// Runs fn(player) on a hidden, muted player; resolves with what fn gives, or `fallback` after `ms`.
function hiddenPlayer(vars, fn, fallback, ms) {
  return new Promise((res) => {
    let done = false, pl = null, box = null;
    const fin = (v) => {
      if (done) return;
      done = true;
      try { pl && pl.destroy(); } catch { /* already gone */ }
      box && box.remove();
      res(v);
    };
    setTimeout(() => fin(fallback), ms);
    loadYT().then(() => {
      if (done) return;
      box = document.createElement('div');
      box.style.cssText = 'position:fixed;left:-9999px;top:0;width:320px;height:180px;opacity:0;pointer-events:none';
      box.setAttribute('aria-hidden', 'true');
      const inner = document.createElement('div');
      box.appendChild(inner);
      document.body.appendChild(box);
      pl = new window.YT.Player(inner, {
        width: 320, height: 180, ...vars,
        events: { onReady: (e) => fn(e.target, fin), onError: () => fin(fallback) },
      });
    });
  });
}

// Length of a YouTube video in seconds (0 if it can't be read).
export const ytDuration = (id) => hiddenPlayer(
  { videoId: id, playerVars: { mute: 1, playsinline: 1 } },
  (p, fin) => {
    const d = p.getDuration();
    if (d > 0) return fin(d);
    try { p.mute(); p.playVideo(); } catch { /* ignore */ }
    let n = 0;
    const t = setInterval(() => {
      const d2 = p.getDuration ? p.getDuration() : 0;
      if (d2 > 0 || ++n > 20) { clearInterval(t); fin(d2); }
    }, 250);
  }, 0, 15000);

// Video ids in a YouTube playlist ([] if it can't be read, e.g. a private playlist).
export const ytPlaylistIds = (list) => hiddenPlayer(
  { playerVars: { listType: 'playlist', list, mute: 1, playsinline: 1 } },
  (p, fin) => {
    let n = 0;
    const t = setInterval(() => {
      const a = p.getPlaylist && p.getPlaylist();
      if ((a && a.length) || ++n > 60) { clearInterval(t); fin(a || []); }
    }, 250);
  }, [], 25000);

// Title of a YouTube video or playlist, from YouTube's public oEmbed service ('' if unknown).
export const ytTitle = (url) =>
  fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(url))
    .then((r) => (r.ok ? r.json() : {}))
    .then((j) => (j && j.title) || '')
    .catch(() => '');

// Runs fn on every item, at most n at a time.
export async function mapLimit(arr, n, fn) {
  const out = new Array(arr.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, arr.length) }, async () => {
    while (i < arr.length) { const k = i++; out[k] = await fn(arr[k], k); }
  }));
  return out;
}

// 75 → '1:15'; 3700 → '1:01:40'
export const clock = (sec) => {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = String(sec % 60).padStart(2, '0');
  return h ? h + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x;
};
// 75 → '1 min'; 5400 → '1 hr 30 min'
export const fmtLen = (sec) => {
  const m = Math.max(1, Math.round(sec / 60));
  return m < 60 ? m + ' min' : Math.floor(m / 60) + ' hr' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
};
