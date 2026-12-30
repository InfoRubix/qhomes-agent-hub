'use client';
// Yearly awards (HQ only).
//   awards/{year} { year, file, rows: [{ n (name), cat: 'subsale'|'project', sales, vol }], bad: [row numbers], elig, at }
// Rows come from a CSV (Name, Category, Sales, Volume) or from the deals recorded in the hub.
import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { rmTxt } from './listings';

export function parseCsv(txt) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (q) { if (ch === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
}
export const salesNum = (s) => { const t = String(s || '').toLowerCase(), n = parseFloat(t.replace(/[^0-9.]/g, '')) || 0; return /mil|\bm\b/.test(t) ? n * 1e6 : /\bk\b/.test(t) ? n * 1e3 : n; };

export function awardsFromCsv(txt) {
  const rows = parseCsv(txt.replace(/^\uFEFF/, ''));
  if (!rows.length) return { err: 'The file is empty.' };
  const h = rows[0].map((c) => c.toLowerCase());
  let col = { n: 0, c: 1, s: 2, v: 3 }, body = rows;
  if (h.some((c) => /name|agent/.test(c))) {
    const f = (re) => h.findIndex((c) => re.test(c));
    col = { n: f(/name|agent/), c: f(/categ|type/), s: f(/sales|value|amount/), v: f(/vol|deal|unit|count/) };
    body = rows.slice(1);
  }
  if (col.n < 0 || col.c < 0 || col.s < 0) return { err: 'The file needs columns: Name, Category, Sales, Volume.' };
  const out = [], bad = [];
  body.forEach((r, i) => {
    const n = r[col.n], c = (r[col.c] || '').toLowerCase();
    if (!n) return;
    const cat = /sub/.test(c) ? 'subsale' : /proj/.test(c) ? 'project' : null;
    if (!cat) { bad.push(i + 2); return; }
    out.push({ n: n.slice(0, 80), cat, sales: (r[col.s] || '').slice(0, 30), vol: col.v >= 0 ? (r[col.v] || '').slice(0, 30) : '' });
  });
  if (!out.length) return { err: 'No rows with a name and a category of subsale or project were found.' };
  return { rows: out.slice(0, 2000), bad };
}

// Deals signed in the year (not rentals); a co-broke deal is shared by the split.
export function awardsFromDeals(deals, yr) {
  const out = {};
  (deals || []).filter((d) => String(d.d || '').startsWith(yr) && d.cat !== 'Rental').forEach((d) => {
    const add = (n, sh) => { const o = out[n] || (out[n] = { n, subsale: 0, project: 0, subsaleN: 0, projectN: 0 }); const k = d.cat === 'Project' ? 'project' : 'subsale'; o[k] += (+d.price || 0) * sh; o[k + 'N']++; };
    if (d.cw) { add(d.agentName || d.agent, (d.share || 50) / 100); add(d.cwName || d.cw, 1 - (d.share || 50) / 100); } else add(d.agentName || d.agent, 1);
  });
  const rows = [];
  Object.values(out).forEach((o) => ['subsale', 'project'].forEach((c) => { if (o[c + 'N']) rows.push({ n: o.n, cat: c, sales: rmTxt(o[c]), vol: o[c + 'N'] + ' deal' + (o[c + 'N'] === 1 ? '' : 's') }); }));
  return rows;
}

export function useAward(year) {
  const [a, setA] = useState(undefined);
  useEffect(() => onSnapshot(doc(db, 'awards', String(year)), (s) => setA(s.exists() ? s.data() : null), (e) => { console.error(e); setA(null); }), [year]);
  return a;
}
export function useAllDeals() {
  const [list, setList] = useState(null);
  useEffect(() => onSnapshot(collection(db, 'deals'), (s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setList([])), []);
  return list;
}
export const saveAward = (year, rec) => setDoc(doc(db, 'awards', String(year)), { ...rec, year: String(year), at: Date.now() });
export const clearAward = (year) => deleteDoc(doc(db, 'awards', String(year)));

const initials = (n) => String(n).split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
// A 1080 × 1350 PNG poster for one winner.
export function posterPng(cat, r, place, yr) {
  return new Promise((res) => {
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b2a6b'); g.addColorStop(1, '#071c4a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#e9b52e'; x.lineWidth = 10; x.strokeRect(40, 40, W - 80, H - 80); x.textAlign = 'center';
    const txt = (t, y, size, color, weight) => { x.fillStyle = color; x.font = `${weight || 700} ${size}px Arial, sans-serif`; x.fillText(t, W / 2, y, W - 160); };
    const finish = () => {
      txt(place + ' · TOP ' + cat.toUpperCase() + ' AGENT ' + yr, 380, 46, '#e9b52e');
      x.beginPath(); x.arc(W / 2, 620, 170, 0, Math.PI * 2); x.fillStyle = '#e9b52e'; x.fill(); txt(initials(r.n), 680, 150, '#071c4a', 800);
      txt(r.n, 900, 72, '#ffffff', 800); txt([r.team, r.sales, r.vol].filter(Boolean).join(' · '), 990, 40, '#c9d4ee', 500);
      txt('#STRONGERTOGETHER', 1180, 44, '#e9b52e'); txt('QHomes Realty', 1250, 32, '#c9d4ee', 500);
      c.toBlob((b) => res(b), 'image/png');
    };
    const logo = new Image();
    logo.onload = () => { const h = 170, w = logo.width * h / logo.height; x.drawImage(logo, W / 2 - w / 2, 110, w, h); finish(); };
    logo.onerror = finish;
    logo.src = '/brand/logo-mark.png';
  });
}
