'use client';
// Challenge posters made from a template, drawn in the browser on a 1080 × 1350 canvas (portrait 4:5).
//   kind: 'launch' (join the challenge), 'reminder' (last days), 'winners' (announce the winners)
//   tpl:  a built-in design (QHomes navy and gold) or 'u:<id>', one of HQ's own designs:
//         org/settings.posterTpls = [{ id, n, bg: photo id, ink: 'light'|'dark' }]
//   pic:  an optional picture (photo id) on the poster: the prize, an event or a group photo.
// The finished poster is saved as an ordinary photo; its spec { kind, tpl, pic, text… } is kept so HQ
// can change it later. Winners come with { name, team, pic } (pic = their profile photo id).
import { doc, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { getPhoto } from './photos';

export const PW = 1080, PH = 1350;
const NAVY = '#0b2a6b', DEEP = '#071c4a', GOLD = '#e9b52e', SOFT = '#fbefcc';

export const BUILTIN = [
  { id: 'navy', n: 'Navy & gold' },
  { id: 'gold', n: 'Gold spotlight' },
  { id: 'white', n: 'Clean white' },
  { id: 'diag', n: 'Bold split' },
];
export const DEFAULT_TPL = 'navy';
export const KINDS = { launch: 'Launch', reminder: 'Last-chance reminder', winners: 'Winners' };

// The text HQ can change, per kind. Left empty, each follows the challenge.
const F = {
  tag: ['tag', 'Small line on top', 30], head: ['head', 'Big title', 70], sub: ['sub', 'Line under the title', 80],
  reward: ['reward', 'Reward', 90], prize: ['reward', 'Prize', 90], dates: ['dates', 'Dates', 60], foot: ['foot', 'Bottom line', 60],
};
export const fieldsFor = (kind) => (kind === 'winners' ? [F.tag, F.head, F.sub, F.prize, F.foot]
  : kind === 'reminder' ? [F.tag, F.head, F.sub, F.reward, F.dates, F.foot] : [F.tag, F.head, F.reward, F.dates, F.foot]);
const ALL_KEYS = ['tag', 'head', 'sub', 'reward', 'dates', 'foot'];

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dshort = (d, year) => { if (!d) return ''; const [y, m, dd] = d.split('-'); return `${+dd} ${MON[+m - 1]}${year ? ' ' + y : ''}`; };
const range = (a, b) => (!a || !b ? '' : a.slice(0, 4) === b.slice(0, 4) ? `${dshort(a)} – ${dshort(b, true)}` : `${dshort(a, true)} – ${dshort(b, true)}`);
const todayStr = () => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const daysLeft = (end) => (end ? Math.round((Date.parse(end) - Date.parse(todayStr())) / 864e5) : 0);

// What each text says when HQ has not typed anything: taken from the challenge.
export function autoText(c, kind = 'launch', winners = []) {
  const name = (c.name || '').trim() || 'Your challenge name';
  const reward = (c.reward || '').trim();
  if (kind === 'reminder') {
    const n = daysLeft(c.end);
    return { tag: 'Last chance', head: n > 1 ? `${n} days left!` : n === 1 ? '1 day left!' : 'Last day today!', sub: name, reward,
      dates: c.end ? 'Ends ' + dshort(c.end, true) : '', foot: 'Finish your tasks in the QHomes Agent Hub' };
  }
  if (kind === 'winners') {
    return { tag: 'Congratulations', head: winners.length === 1 ? 'Our winner' : 'Our winners', sub: name, reward, dates: '',
      foot: 'Thank you to everyone who took part' };
  }
  return { tag: c.must ? 'QHomes challenge · Mandatory' : 'QHomes challenge', head: name, sub: '', reward, dates: range(c.start, c.end), foot: 'Join now in the QHomes Agent Hub' };
}
export function finalText(spec, c, winners) {
  const kind = (spec && spec.kind) || 'launch';
  const a = autoText(c, kind, winners), keys = fieldsFor(kind).map((f) => f[0]), o = {};
  for (const k of ALL_KEYS) o[k] = keys.includes(k) ? ((spec && spec[k] && String(spec[k]).trim()) || a[k]) : '';
  return o;
}

/* ---------- images ---------- */
const imgs = {};
function loadImg(src) {
  if (!src) return Promise.resolve(null);
  return (imgs[src] ||= new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }));
}
const photoImg = async (id) => (id ? loadImg(await getPhoto(id)) : null);
const tints = {};
function tinted(img, color) {
  const k = img.src + color;
  if (tints[k]) return tints[k];
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return (tints[k] = c);
}
async function assets(p, mine) {
  const tpl = p.tpl || DEFAULT_TPL;
  const u = tpl.startsWith('u:') ? (mine || []).find((t) => 'u:' + t.id === tpl) : null;
  const [full, mark, bg, pic, faces] = await Promise.all([
    loadImg('/brand/logo-full.png'), loadImg('/brand/logo-mark.png'), u ? photoImg(u.bg) : null, photoImg(p.pic),
    Promise.all((p.winners || []).map((w) => photoImg(w.pic))),
  ]);
  try { await Promise.all([document.fonts.load('800 80px Montserrat'), document.fonts.load('700 40px Figtree'), document.fonts.load('600 40px Figtree')]); } catch (_) { /* fonts are optional */ }
  return { full, mark, bg, pic, faces, ink: u ? u.ink : 'light' };
}

/* ---------- drawing helpers ---------- */
const FH = (s) => `800 ${s}px Montserrat, "Helvetica Neue", Arial, sans-serif`;
const FB = (s, w = 600) => `${w} ${s}px Figtree, "Segoe UI", Arial, sans-serif`;
function wrap(x, text, maxW) {
  const lines = []; let cur = '';
  for (const w of String(text).split(/\s+/).filter(Boolean)) {
    const t = cur ? cur + ' ' + w : w;
    if (!cur || x.measureText(t).width <= maxW) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function fit(x, text, font, maxW, maxLines, start, min) {
  for (let s = start; s >= min; s -= 2) {
    x.font = font(s);
    const l = wrap(x, text, maxW);
    if (l.length <= maxLines && l.every((t) => x.measureText(t).width <= maxW)) return { s, lines: l };
  }
  x.font = font(min);
  let l = wrap(x, text, maxW);
  if (l.length > maxLines) { l = l.slice(0, maxLines); l[maxLines - 1] += '…'; }
  while (l.length && x.measureText(l[l.length - 1]).width > maxW && l[l.length - 1].length > 2) l[l.length - 1] = l[l.length - 1].slice(0, -2) + '…';
  return { s: min, lines: l };
}
const spacing = (x, px) => { if ('letterSpacing' in x) x.letterSpacing = px + 'px'; };
function rrect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
function cover(x, img, l, t, w, h) {
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * k, ih = img.naturalHeight * k;
  x.drawImage(img, l + (w - iw) / 2, t + (h - ih) / 2, iw, ih);
}
const initials = (n) => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('');
function face(x, img, name, cx, cy, d, st) {
  x.save(); x.beginPath(); x.arc(cx, cy, d / 2, 0, Math.PI * 2); x.closePath(); x.clip();
  if (img) cover(x, img, cx - d / 2, cy - d / 2, d, d);
  else { x.fillStyle = st.faceBg || SOFT; x.fillRect(cx - d / 2, cy - d / 2, d, d); x.fillStyle = st.faceText || NAVY; x.font = FH(Math.round(d * 0.36)); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(initials(name), cx, cy + d * 0.02); x.textBaseline = 'alphabetic'; }
  x.restore();
  x.strokeStyle = st.ring || GOLD; x.lineWidth = Math.max(4, d * 0.035); x.beginPath(); x.arc(cx, cy, d / 2, 0, Math.PI * 2); x.stroke();
}
function badge(x, n, cx, cy, d, st) {
  x.fillStyle = st.badgeBg || GOLD; x.beginPath(); x.arc(cx, cy, d / 2, 0, Math.PI * 2); x.fill();
  x.fillStyle = st.badgeText || DEEP; x.font = FH(Math.round(d * 0.5)); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), cx, cy + d * 0.03); x.textBaseline = 'alphabetic';
}
const ORD = ['1st', '2nd', '3rd'];
const ordinal = (n) => ORD[n - 1] || n + 'th';

// The content blocks, stacked in a region and centred in it vertically.
// Fixed blocks have a height; "flex" blocks (picture, winners) share the space that is left.
function blocks(x, t, st, A, p, only) {
  const want = (k) => !only || only.includes(k);
  const L = st.align === 'center' ? (PW - st.maxW) / 2 : st.x, cx = st.align === 'center' ? PW / 2 : st.x;
  const mid = L + st.maxW / 2;
  const align = () => { x.textAlign = st.align === 'center' ? 'center' : 'left'; };
  const out = [];
  const winners = p.kind === 'winners' ? (p.winners || []) : [];
  const busy = !!(A.pic && want('pic')) || (winners.length > 0 && want('winners'));
  if (want('tag') && t.tag) out.push({ h: 34, gap: 24, draw: (y) => { align(); x.font = FB(30, 700); spacing(x, 6); x.fillStyle = st.kick; x.fillText(t.tag.toUpperCase(), cx, y + 30); spacing(x, 0); } });
  if (want('head') && t.head) {
    const f = fit(x, t.head, FH, st.maxW, busy ? 2 : 3, busy ? Math.min(92, st.headMax || 112) : st.headMax || 112, 48), lh = Math.round(f.s * 1.08);
    out.push({ h: lh * f.lines.length, gap: t.sub ? 18 : 36, draw: (y) => { align(); x.font = FH(f.s); x.fillStyle = st.head; f.lines.forEach((l, i) => x.fillText(l, cx, y + lh * (i + 1) - Math.round(f.s * 0.2))); } });
  }
  if (want('sub') && t.sub) {
    const f = fit(x, t.sub, (s) => FB(s, 700), st.maxW, 2, 44, 28), lh = Math.round(f.s * 1.2);
    out.push({ h: lh * f.lines.length, gap: 34, draw: (y) => { align(); x.font = FB(f.s, 700); x.fillStyle = st.subC || st.head; f.lines.forEach((l, i) => x.fillText(l, cx, y + lh * (i + 1) - Math.round(f.s * 0.25))); } });
  }
  if (want('pic') && A.pic) {
    out.push({ flex: winners.length ? 0.55 : 1, min: 220, max: 470, gap: 34, draw: (y, h) => {
      const w = st.maxW; x.save(); rrect(x, L, y, w, h, 26); x.clip(); cover(x, A.pic, L, y, w, h); x.restore();
      x.strokeStyle = st.ring || GOLD; x.lineWidth = 5; rrect(x, L, y, w, h, 26); x.stroke();
    } });
  }
  if (want('winners') && winners.length) {
    const n = winners.length, rows = n > 3 || !!A.pic;
    out.push({ flex: A.pic ? 0.45 : 1, min: rows ? Math.min(n, 10) * 44 : n === 1 ? 300 : 280, max: rows ? n * 78 : 520, gap: 34, draw: (y, h) => {
      if (rows) {
        const rh = Math.min(78, h / n), d = rh * 0.74, w = st.maxW;
        winners.forEach((wn, i) => {
          const ry = y + i * rh, cyy = ry + rh / 2;
          if (i % 2 === 0) { x.fillStyle = st.rowBg || 'rgba(255,255,255,.07)'; rrect(x, L, ry + 2, w, rh - 4, 14); x.fill(); }
          badge(x, i + 1, L + 14 + d / 2, cyy, d, st);
          let tx = L + 30 + d;
          if (!A.pic && rh >= 56) { face(x, A.faces[i], wn.name, tx + d / 2, cyy, d, st); tx += d + 16; }
          const nf = fit(x, wn.name || '', (s) => FB(s, 700), w - (tx - L) - 210, 1, Math.round(rh * 0.42), 18);
          x.textAlign = 'left'; x.font = FB(nf.s, 700); x.fillStyle = st.head; x.fillText(nf.lines[0] || '', tx, cyy + nf.s * 0.35);
          if (wn.team) { const tf = fit(x, wn.team, (s) => FB(s, 600), 190, 1, Math.round(rh * 0.32), 16); x.textAlign = 'right'; x.font = FB(tf.s, 600); x.fillStyle = st.dates; x.fillText(tf.lines[0], L + w - 18, cyy + tf.s * 0.35); }
        });
        return;
      }
      const order = n === 3 ? [1, 0, 2] : n === 2 ? [0, 1] : [0];
      const colW = st.maxW / n;
      const d1 = Math.min(n === 1 ? 300 : 230, h - (n === 1 ? 130 : 120), colW - 30);
      order.forEach((wi, col) => {
        const wn = winners[wi], first = wi === 0, d = first || n === 1 ? d1 : d1 * 0.8;
        const ccx = (n === 1 ? mid : L + colW * col + colW / 2);
        const top = y + (first ? 0 : d1 * 0.16);
        face(x, A.faces[wi], wn.name, ccx, top + d / 2, d, st);
        if (n > 1) badge(x, wi + 1, ccx + d * 0.36, top + d * 0.84, Math.max(48, d * 0.28), st);
        const nf = fit(x, wn.name || '', (s) => FB(s, 700), n === 1 ? st.maxW : colW - 16, 2, n === 1 ? 54 : 34, 20), lh = Math.round(nf.s * 1.15);
        x.textAlign = 'center'; x.font = FB(nf.s, 700); x.fillStyle = st.head;
        let ty = top + d + 18;
        nf.lines.forEach((l, i) => x.fillText(l, ccx, ty + lh * (i + 1) - nf.s * 0.2));
        ty += lh * nf.lines.length;
        const sub = n > 1 ? ordinal(wi + 1) + (wn.team ? ' · ' + wn.team : '') : wn.team || '';
        if (sub) { const tf = fit(x, sub, (s) => FB(s, 600), n === 1 ? st.maxW : colW - 16, 1, n === 1 ? 32 : 24, 16); x.font = FB(tf.s, 600); x.fillStyle = st.dates; x.fillText(tf.lines[0], ccx, ty + tf.s + 4); }
      });
    } });
  }
  if (want('reward') && t.reward) {
    const pad = 32, inner = st.maxW - pad * 2, label = p.kind === 'winners' ? 'PRIZE' : 'REWARD';
    const f = fit(x, t.reward, (s) => FB(s, 700), inner, 2, busy ? 44 : 52, 28), lh = Math.round(f.s * 1.2);
    x.font = FB(f.s, 700);
    const tw = Math.max(...f.lines.map((l) => x.measureText(l).width)); x.font = FB(24, 700); spacing(x, 5);
    const lw = x.measureText(label).width; spacing(x, 0);
    const bw = Math.min(st.maxW, Math.max(tw, lw) + pad * 2), bh = pad + 30 + 12 + lh * f.lines.length + pad - 12;
    out.push({ h: bh, gap: 34, draw: (y) => {
      const bx = st.align === 'center' ? (PW - bw) / 2 : st.x;
      x.fillStyle = st.boxBg; rrect(x, bx, y, bw, bh, 22); x.fill();
      if (st.boxEdge) { x.fillStyle = st.boxEdge; rrect(x, bx, y, 10, bh, 5); x.fill(); }
      const tx = st.align === 'center' ? PW / 2 : bx + pad;
      align(); x.font = FB(24, 700); spacing(x, 5); x.fillStyle = st.boxLabel; x.fillText(label, tx, y + pad + 22); spacing(x, 0);
      x.font = FB(f.s, 700); x.fillStyle = st.boxText;
      f.lines.forEach((l, i) => x.fillText(l, tx, y + pad + 30 + 12 + lh * (i + 1) - Math.round(f.s * 0.25)));
    } });
  }
  if (want('dates') && t.dates) out.push({ h: 44, gap: 0, draw: (y) => { align(); x.font = FB(40, 600); x.fillStyle = st.dates; x.fillText(t.dates, cx, y + 38); } });
  return out;
}
function stack(x, t, st, A, p, only, y0, y1) {
  const items = blocks(x, t, st, A, p, only);
  if (!items.length) return;
  items[items.length - 1].gap = 0;
  const fixed = items.reduce((a, it) => a + (it.flex ? 0 : it.h) + it.gap, 0);
  const flex = items.filter((it) => it.flex), share = flex.reduce((a, it) => a + it.flex, 0);
  let room = Math.max(0, y1 - y0 - fixed);
  flex.forEach((it) => { it.h = Math.max(it.min, Math.min(it.max, room * it.flex / share)); });
  const total = items.reduce((a, it) => a + it.h + it.gap, 0);
  let y = y0 + Math.max(0, (y1 - y0 - total) / 2);
  for (const it of items) { it.draw(y, it.h); y += it.h + it.gap; }
}
function foot(x, t, st, y) {
  if (!t.foot) return;
  x.textAlign = st.align === 'center' ? 'center' : 'left';
  const f = fit(x, t.foot, (s) => FB(s, 600), st.maxW, 1, 34, 22);
  x.font = FB(f.s, 600); x.fillStyle = st.foot; x.fillText(f.lines[0], st.align === 'center' ? PW / 2 : st.x, y);
}
const logoAt = (x, img, l, top, h) => { if (img) x.drawImage(img, l, top, (img.width || img.naturalWidth) * h / (img.height || img.naturalHeight), h); };
const logoW = (img, h) => (img ? (img.width || img.naturalWidth) * h / (img.height || img.naturalHeight) : 0);
const isBusy = (A, p) => !!A.pic || (p.kind === 'winners' && (p.winners || []).length > 0);

/* ---------- the templates ---------- */
const DRAW = {
  navy(x, t, A, p) {
    const g = x.createLinearGradient(0, 0, 0, PH); g.addColorStop(0, NAVY); g.addColorStop(1, DEEP); x.fillStyle = g; x.fillRect(0, 0, PW, PH);
    x.save(); x.globalAlpha = 0.07; x.strokeStyle = GOLD; x.lineWidth = 34; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(-60, 1130); x.lineTo(PW / 2, 560); x.lineTo(PW + 60, 1130); x.stroke(); x.restore();
    x.strokeStyle = 'rgba(233,181,46,.55)'; x.lineWidth = 3; x.strokeRect(36, 36, PW - 72, PH - 72);
    const busy = isBusy(A, p), lh = busy ? 130 : 210;
    logoAt(x, A.full, (PW - logoW(A.full, lh)) / 2, busy ? 66 : 84, lh);
    const st = { align: 'center', maxW: 880, kick: GOLD, head: '#ffffff', boxBg: GOLD, boxLabel: DEEP, boxText: DEEP, dates: '#c9d3ea', foot: GOLD, rowBg: 'rgba(255,255,255,.07)' };
    stack(x, t, st, A, p, null, busy ? 220 : 330, 1170);
    foot(x, t, st, PH - 92);
  },
  gold(x, t, A, p) {
    const g = x.createLinearGradient(0, 0, PW, PH); g.addColorStop(0, '#f7d468'); g.addColorStop(1, '#e0a51c'); x.fillStyle = g; x.fillRect(0, 0, PW, PH);
    x.fillStyle = 'rgba(255,255,255,.2)'; x.beginPath(); x.arc(PW - 120, 230, 330, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(11,42,107,.06)'; x.beginPath(); x.arc(60, PH - 300, 280, 0, Math.PI * 2); x.fill();
    if (A.mark) logoAt(x, tinted(A.mark, DEEP), 90, 70, isBusy(A, p) ? 110 : 150);
    x.fillStyle = DEEP; x.fillRect(0, PH - 150, PW, 150);
    const st = { align: 'left', x: 90, maxW: 900, kick: NAVY, head: DEEP, boxBg: NAVY, boxLabel: GOLD, boxText: '#ffffff', dates: '#3b4766', foot: GOLD,
      ring: DEEP, badgeBg: DEEP, badgeText: GOLD, faceBg: '#fff6dc', rowBg: 'rgba(255,255,255,.35)' };
    stack(x, t, st, A, p, null, isBusy(A, p) ? 210 : 270, 1170);
    foot(x, t, st, PH - 62);
  },
  white(x, t, A, p) {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, PW, PH);
    const bh = isBusy(A, p) ? 200 : 250;
    x.fillStyle = NAVY; x.fillRect(0, 0, PW, bh); x.fillStyle = GOLD; x.fillRect(0, bh, PW, 10);
    const lh = bh - 90;
    logoAt(x, A.mark, 90, 45, lh);
    x.textAlign = 'left'; x.font = FH(46); x.fillStyle = '#ffffff'; x.fillText('QHomes Realty', 90 + logoW(A.mark, lh) + 30, 45 + lh * 0.55);
    x.font = FB(26, 600); spacing(x, 4); x.fillStyle = GOLD; x.fillText('AGENT HUB', 92 + logoW(A.mark, lh) + 30, 45 + lh * 0.55 + 42); spacing(x, 0);
    x.fillStyle = GOLD; x.fillRect(90, PH - 150, 120, 6);
    const st = { align: 'left', x: 90, maxW: 900, kick: '#b8860b', head: NAVY, boxBg: SOFT, boxEdge: GOLD, boxLabel: '#8a6a10', boxText: DEEP, dates: '#5b6782', foot: NAVY,
      rowBg: '#f3f5fa', ring: GOLD };
    stack(x, t, st, A, p, null, bh + 50, 1170);
    foot(x, t, st, PH - 82);
  },
  diag(x, t, A, p) {
    const busy = isBusy(A, p), a = busy ? 1060 : 860, b = busy ? 960 : 700;
    x.fillStyle = NAVY; x.fillRect(0, 0, PW, PH);
    x.fillStyle = GOLD; x.beginPath(); x.moveTo(0, a); x.lineTo(PW, b); x.lineTo(PW, PH); x.lineTo(0, PH); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, a - 24); x.lineTo(PW, b - 24); x.stroke();
    logoAt(x, A.mark, PW - 90 - logoW(A.mark, busy ? 110 : 140), 60, busy ? 110 : 140);
    const top = { align: 'left', x: 90, maxW: 900, headMax: 104, kick: GOLD, head: '#ffffff', dates: '#c9d3ea', rowBg: 'rgba(255,255,255,.07)' };
    stack(x, t, top, A, p, ['tag', 'head', 'sub', 'pic', 'winners'], busy ? 170 : 200, Math.min(a, b) - 50);
    const low = { align: 'left', x: 90, maxW: 900, boxBg: DEEP, boxLabel: GOLD, boxText: '#ffffff', dates: DEEP, foot: DEEP };
    stack(x, t, low, A, p, ['reward', 'dates'], Math.max(a, b) + 10, PH - 120);
    foot(x, t, low, PH - 62);
  },
  // HQ's own design: their picture fills the poster, the text sits on the lower part.
  upload(x, t, A, p) {
    x.fillStyle = A.ink === 'dark' ? '#ffffff' : DEEP; x.fillRect(0, 0, PW, PH);
    if (A.bg) cover(x, A.bg, 0, 0, PW, PH);
    const dark = A.ink === 'dark', busy = isBusy(A, p), from = busy ? PH * 0.14 : PH * 0.38;
    const g = x.createLinearGradient(0, from, 0, PH);
    g.addColorStop(0, dark ? 'rgba(255,255,255,0)' : 'rgba(7,28,74,0)'); g.addColorStop(0.35, dark ? 'rgba(255,255,255,.8)' : 'rgba(7,28,74,.8)'); g.addColorStop(1, dark ? 'rgba(255,255,255,.95)' : 'rgba(7,28,74,.95)');
    x.fillStyle = g; x.fillRect(0, from, PW, PH - from);
    const st = dark
      ? { align: 'left', x: 80, maxW: 920, headMax: 96, kick: NAVY, head: DEEP, boxBg: NAVY, boxLabel: GOLD, boxText: '#ffffff', dates: '#2a3550', foot: NAVY, rowBg: 'rgba(11,42,107,.06)' }
      : { align: 'left', x: 80, maxW: 920, headMax: 96, kick: GOLD, head: '#ffffff', boxBg: GOLD, boxLabel: DEEP, boxText: DEEP, dates: '#dfe6f5', foot: '#ffffff', rowBg: 'rgba(255,255,255,.08)' };
    stack(x, t, st, A, p, null, busy ? PH * 0.24 : PH * 0.5, PH - 150);
    foot(x, t, st, PH - 76);
  },
};

// Draws a poster onto a canvas (any size; it is scaled).
// p = { kind, tpl, pic, winners }, text = finalText(…), mine = HQ's own designs.
export async function drawPoster(canvas, p, text, mine) {
  const A = await assets(p, mine);
  const x = canvas.getContext('2d');
  x.setTransform(canvas.width / PW, 0, 0, canvas.height / PH, 0, 0);
  x.clearRect(0, 0, PW, PH);
  const tpl = p.tpl || DEFAULT_TPL;
  (DRAW[tpl] || (tpl.startsWith('u:') ? DRAW.upload : DRAW.navy))(x, text, A, p);
  x.setTransform(1, 0, 0, 1, 0, 0);
}

// The full-size poster and a small copy, as JPEG data: URLs (for savePhotoData).
export async function posterImages(p, text, mine) {
  const c = document.createElement('canvas'); c.width = PW; c.height = PH;
  await drawPoster(c, p, text, mine);
  let full = c.toDataURL('image/jpeg', 0.86);
  if (full.length > 800000) full = c.toDataURL('image/jpeg', 0.7);
  const s = document.createElement('canvas'); s.width = 384; s.height = 480;
  s.getContext('2d').drawImage(c, 0, 0, 384, 480);
  return { full, thumb: s.toDataURL('image/jpeg', 0.75) };
}

// Keeps only what is worth saving of a poster spec.
export function cleanSpec(s, kind) {
  const o = { kind: (s && s.kind) || kind || 'launch', tpl: (s && s.tpl) || DEFAULT_TPL };
  if (s && s.pic) o.pic = s.pic;
  for (const k of ALL_KEYS) if (s && s[k] && String(s[k]).trim()) o[k] = String(s[k]).trim();
  return o;
}
// A short fingerprint of what the poster shows (to tell whether it must be drawn again).
export const posterKey = (spec, text, winners) => JSON.stringify({ k: spec.kind, t: spec.tpl, p: spec.pic || '', x: text, w: (winners || []).map((w) => [w.name, w.team, w.pic]) });

// HQ's own templates (org/settings.posterTpls).
export const saveMyTemplates = (list) => setDoc(doc(db, 'org', 'settings'), { posterTpls: list }, { merge: true });
