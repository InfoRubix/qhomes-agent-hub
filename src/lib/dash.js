// Dashboard helpers: date ranges, time buckets for charts, and chart settings (Chart.js).
import { MONTHS, daysBetween, fmtDate, today } from './dates';

export const HC = { good: '#1f8a5b', warn: '#b7791f', bad: '#c2413a', info: '#2b5bd7', navy: '#0b2a6b', gold: '#e9b52e', grey: '#9aa4ba', teal: '#2a9d8f' };
export const ATTC = { P: ['Present', HC.good], L: ['Late', HC.warn], A: ['Absent', HC.bad], E: ['Excused', HC.grey] };
export const LSTAT = [['Active', 'Active', HC.good], ['Pending approval', 'Pending', HC.warn], ['Booked', 'Booked', HC.gold], ['Sold', 'Sold', HC.info], ['Rejected', 'Rejected', HC.bad]];
export const CATS = [['Residential', HC.navy], ['Commercial', HC.info], ['Industrial', HC.gold], ['Land', HC.teal], ['Other', HC.grey]];
export const METRIC = { listings: ['Listings', HC.navy], leads: ['Leads', HC.info], points: ['Challenge points', HC.gold] };
const PTYPES = { Terrace: 'Residential', '2-storey terrace': 'Residential', Townhouse: 'Residential', Condominium: 'Residential', 'Serviced residence': 'Residential', Apartment: 'Residential', Flat: 'Residential', 'Semi-D': 'Residential', Bungalow: 'Residential',
  Shoplot: 'Commercial', 'Office suite': 'Commercial', Factory: 'Industrial', Warehouse: 'Industrial', Land: 'Land', 'Agricultural land': 'Land' };
export const catOf = (t) => PTYPES[t] || 'Other';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dOf = (s) => new Date(s + 'T00:00:00');
export const addD = (s, n) => { const d = dOf(s); d.setDate(d.getDate() + n); return iso(d); };
export const RANGES = [['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['year', 'This year'], ['custom', 'Custom range']];
export function rangeOf(k, from, to) {
  const t = today(), d = dOf(t);
  if (k === 'today') return { from: t, to: t, label: 'Today' };
  if (k === 'week') return { from: addD(t, -((d.getDay() + 6) % 7)), to: t, label: 'This week' };
  if (k === 'month') return { from: t.slice(0, 8) + '01', to: t, label: 'This month' };
  if (k === 'year') return { from: t.slice(0, 4) + '-01-01', to: t, label: 'This year' };
  return { from, to, label: fmtDate(from) + ' to ' + fmtDate(to) };
}
export const prevOf = (r) => { const n = daysBetween(r.from, r.to) + 1; return { from: addD(r.from, -n), to: addD(r.from, -1) }; };
export const perTxt = (r) => ({ Today: 'today', 'This week': 'this week', 'This month': 'this month', 'This year': 'this year' })[r.label] || 'in this period';
export const pctTxt = (x) => (x == null ? '—' : Math.round(x * 100) + '%');
export const inR = (d, r) => !!d && d >= r.from && d <= r.to;

export function buckets(r, gran) {
  const n = daysBetween(r.from, r.to) + 1, out = [];
  const g = gran || (n <= 31 ? 'day' : n <= 120 ? 'week' : 'month');
  const lbl = (s) => +s.slice(8) + ' ' + MONTHS[+s.slice(5, 7) - 1];
  if (g === 'day') for (let d = r.from; d <= r.to; d = addD(d, 1)) out.push({ from: d, to: d, label: lbl(d) });
  else if (g === 'week') {
    for (let s = addD(r.from, -((dOf(r.from).getDay() + 6) % 7)); s <= r.to; s = addD(s, 7)) { const e = addD(s, 6); out.push({ from: s < r.from ? r.from : s, to: e > r.to ? r.to : e, label: 'Wk ' + lbl(s) }); }
  } else {
    let y = +r.from.slice(0, 4), m = +r.from.slice(5, 7);
    const multi = r.from.slice(0, 4) !== r.to.slice(0, 4);
    for (let guard = 0; guard < 400; guard++) {
      const s = `${y}-${String(m).padStart(2, '0')}-01`;
      if (s > r.to) break;
      const e = iso(new Date(y, m, 0));
      out.push({ from: s < r.from ? r.from : s, to: e > r.to ? r.to : e, label: MONTHS[m - 1] + (multi ? ' ' + String(y).slice(2) : '') });
      if (++m > 12) { m = 1; y++; }
    }
  }
  out.gran = g;
  return out;
}
export const series = (b, dates) => b.map((x) => dates.filter((d) => d && d >= x.from && d <= x.to).length);
export const seriesV = (b, items) => b.map((x) => items.filter((i) => i.d >= x.from && i.d <= x.to).reduce((s, i) => s + i.v, 0));

// "▲ 20% vs previous period" etc.: [text, 'up' | 'down' | 'muted']
export function delta(cur, prev, isRate) {
  if (isRate) {
    if (prev == null) return ['No records in the previous period', 'muted'];
    const pp = Math.round((cur - prev) * 100);
    return pp === 0 ? ['Same as the previous period', 'muted'] : [`${pp > 0 ? '▲' : '▼'} ${Math.abs(pp)} pts vs previous period`, pp > 0 ? 'up' : 'down'];
  }
  if (prev === 0) return cur === 0 ? ['None in the previous period either', 'muted'] : ['▲ Up from 0 in the previous period', 'up'];
  const p = Math.round((cur - prev) / prev * 100);
  return p === 0 ? ['Same as the previous period', 'muted'] : [`${p > 0 ? '▲' : '▼'} ${Math.abs(p)}% vs previous period (${prev})`, p > 0 ? 'up' : 'down'];
}

/* ---------- chart settings ---------- */
const valLabels = { id: 'vl', afterDatasetsDraw(ch) {
  const { ctx } = ch; ctx.save(); ctx.font = '600 11px Figtree, Arial'; ctx.fillStyle = '#121a2e'; ctx.textBaseline = 'middle';
  ch.data.datasets.forEach((ds, di) => { const meta = ch.getDatasetMeta(di); if (meta.hidden) return; meta.data.forEach((el, i) => ctx.fillText(ds.data[i], el.x + 6, el.y)); });
  ctx.restore();
} };
export function barCfg(labels, datasets, o = {}) {
  const h = !!o.horizontal;
  const val = { beginAtZero: true, ticks: { precision: 0, ...(o.pct ? { callback: (v) => v + '%' } : {}) }, grid: { color: '#eef1f7' }, border: { display: false }, stacked: !!o.stacked, ...(o.max ? { max: o.max } : {}) };
  const cat = { grid: { display: false }, stacked: !!o.stacked, ticks: { autoSkip: !h } };
  return { type: 'bar', data: { labels, datasets: datasets.map((d) => ({ borderRadius: 5, maxBarThickness: h ? 22 : 34, ...d })) }, plugins: h && !o.stacked ? [valLabels] : [],
    options: { indexAxis: h ? 'y' : 'x', layout: { padding: { right: h ? 30 : 0 } }, plugins: { legend: { display: datasets.length > 1 }, tooltip: o.pct ? { callbacks: { label: (c) => ` ${c.dataset.label}: ${h ? c.parsed.x : c.parsed.y}%` } } : {} },
      scales: h ? { x: val, y: cat } : { x: cat, y: val } } };
}
export function lineCfg(labels, datasets) {
  return { type: 'line', data: { labels, datasets: datasets.map((d) => ({ tension: 0.3, cubicInterpolationMode: 'monotone', pointRadius: labels.length > 40 ? 0 : 3, pointHoverRadius: 5, borderWidth: 2, fill: false, ...d })) },
    options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: datasets.length > 1 } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#eef1f7' }, border: { display: false } } } } };
}
export function donutCfg(items, center) {
  const total = items.reduce((s, x) => s + x[1], 0);
  const ctr = { id: 'ctr', afterDraw(ch) {
    const { ctx, chartArea: a } = ch; if (!a) return;
    const x = (a.left + a.right) / 2, y = (a.top + a.bottom) / 2;
    ctx.save(); ctx.textAlign = 'center'; ctx.fillStyle = '#121a2e'; ctx.font = '700 22px Montserrat, Arial'; ctx.fillText(center ? center[0] : total, x, y + 3);
    ctx.fillStyle = '#5b6782'; ctx.font = '12px Figtree, Arial'; ctx.fillText(center ? center[1] : 'total', x, y + 21); ctx.restore();
  } };
  return { type: 'doughnut', plugins: [ctr], data: { labels: items.map((x) => x[0]), datasets: [{ data: items.map((x) => x[1]), backgroundColor: items.map((x) => x[2]), borderWidth: 2, borderColor: '#fff' }] },
    options: { cutout: '66%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${c.label}: ${c.parsed} (${Math.round(c.parsed / total * 100)}%)` } } } } };
}
