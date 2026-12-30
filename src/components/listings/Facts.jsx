// Listing details: the short row on cards (Facts) and the full list in the detail view (FactList).
import { fmtDate } from '@/lib/dates';
import { psfOf } from '@/lib/listings';

const n = (v) => (+v).toLocaleString();

export function Facts({ l, date }) {
  const p = psfOf(l);
  return (
    <div className="facts num">
      {!!l.beds && <span>{l.beds} bed</span>}
      {!!l.baths && <span>{l.baths} bath</span>}
      {!!l.sqft && <span>{n(l.sqft)} sq ft</span>}
      {l.tenure && <span>{l.tenure}</span>}
      {l.furn && <span>{l.furn}</span>}
      {!!p && <span>RM{p.toLocaleString()} psf</span>}
      {date && l.date && <span>Listed {fmtDate(l.date)}</span>}
    </div>
  );
}

export function FactList({ l }) {
  const p = psfOf(l);
  const rows = [
    ['Property type', l.type], ['For', l.rent ? 'Rent' : 'Sale'], ['Area', l.area], ['Bedrooms', l.beds || ''],
    ['Bathrooms', l.baths || ''], ['Built-up', l.sqft ? n(l.sqft) + ' sq ft' : ''], ['Land area', l.land ? n(l.land) + ' sq ft' : ''],
    ['Price per sq ft', p ? 'RM' + n(p) : ''], ['Tenure', l.tenure], ['Title', l.ttl], ['Bumi status', l.bumi],
    ['Occupancy', l.occ], ['Furnishing', l.furn], ['Maintenance fee', l.mfee ? 'RM' + n(l.mfee) + ' / month' : ''],
    ['Car parks', l.cpark || ''], ['Floor level', l.floor], ['Facing', l.facing],
  ].filter((r) => r[1] !== '' && r[1] != null);
  return (
    <dl className="lfacts">
      {rows.map((r) => <div key={r[0]}><dt>{r[0]}</dt><dd>{String(r[1])}</dd></div>)}
    </dl>
  );
}
