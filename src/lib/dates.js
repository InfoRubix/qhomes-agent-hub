// Date helpers. Dates are stored as text 'YYYY-MM-DD'.
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// '2026-12-29' → '29 Dec 2026'
export const fmtDate = (d) => `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;

// Today as 'YYYY-MM-DD' (local time).
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Whole days from date a to date b ('YYYY-MM-DD').
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

// 'Today', 'Yesterday', '3 days ago', or the date.
export const relDay = (d) => {
  const n = daysBetween(d, today());
  return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : n > 1 && n < 7 ? n + ' days ago' : fmtDate(d);
};

// A date as 'YYYY-MM-DD' from a timestamp (ms).
export const dayOf = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Periods for filters: { key, label, from, to } (from/to inclusive, 'YYYY-MM-DD').
export const PERIODS = [['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['year', 'This year'], ['all', 'All time']];
export function periodOf(key) {
  const t = today(), d = new Date();
  const label = (PERIODS.find((p) => p[0] === key) || PERIODS[2])[1];
  if (key === 'today') return { key, label, from: t, to: t };
  if (key === 'week') {
    const m = new Date(d); m.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return { key, label, from: dayOf(m.getTime()), to: t };
  }
  if (key === 'year') return { key, label, from: t.slice(0, 4) + '-01-01', to: t };
  if (key === 'all') return { key, label, from: '0000', to: '9999' };
  return { key: 'month', label: 'This month', from: t.slice(0, 7) + '-01', to: t };
}
export const inPeriod = (d, p) => !!d && d >= p.from && d <= p.to;
