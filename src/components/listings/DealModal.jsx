'use client';
// Record (or edit) a closed deal.
import { useEffect, useState } from 'react';
import Modal from '../Modal';
import { today } from '@/lib/dates';
import { DEAL_CAT, deleteDeal, saveDeal } from '@/lib/deals';

export default function DealModal({ open, deal, listing, cobroke, user, people, onClose, onDone }) {
  const ed = !!deal;
  const [f, setF] = useState({});
  const [err, setErr] = useState('');
  const [arm, setArm] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    const l = listing;
    setF(deal ? { t: deal.t, cat: deal.cat, price: String(deal.price || ''), d: deal.d, comm: String(deal.comm || ''), cw: deal.cw || '', share: deal.cw ? deal.share : 50 }
      : { t: l ? l.title : '', cat: l && l.rent ? 'Rental' : 'Subsale', price: l ? String(l.price || '') : '', d: today(), comm: '',
        cw: cobroke ? cobroke.from : '', share: cobroke ? 100 - cobroke.share : 50 });
    setErr(''); setArm(false); setBusy(false);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }));
  const others = (people || []).filter((p) => p.id !== user.email && p.role !== 'hq');
  const cwName = (email) => (others.find((p) => p.id === email) || {}).name || (cobroke && cobroke.from === email ? cobroke.fromName : '') || email;

  const save = async () => {
    const t = (f.t || '').trim(), price = +String(f.price).replace(/[^\d]/g, ''), sh = Math.round(+f.share);
    if (!t || !price || !f.d) { setErr('Add the property, the price and the date.'); return; }
    if (f.cw && !(sh >= 1 && sh <= 99)) { setErr('Your share must be between 1 and 99%.'); return; }
    const o = { t, cat: f.cat, price, d: f.d, comm: +String(f.comm).replace(/[^\d]/g, '') || 0, cw: f.cw || '',
      cwName: f.cw ? cwName(f.cw) : '', share: f.cw ? sh : 100, lid: deal ? (deal.lid || null) : (listing ? listing.id : null) };
    setBusy(true);
    try { await saveDeal(user, deal, o); onDone(ed ? 'Deal updated.' : 'Deal recorded. It counts toward the yearly awards.'); }
    catch (e) { setErr('Could not save: ' + e.message); setBusy(false); }
  };
  const del = async () => {
    if (!arm) { setArm(true); return; }
    setBusy(true);
    try { await deleteDeal(deal); onDone('Deal deleted.'); } catch (e) { setErr('Could not delete: ' + e.message); setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} label="Deal">
      <h3>{ed ? 'Edit deal' : 'Record a closed deal'}</h3>
      <p className="small muted" style={{ margin: 0 }}>Deals count toward the yearly awards. Record a deal once the sale or tenancy is signed.</p>
      <label className="field" htmlFor="dlT">Property<input id="dlT" value={f.t || ''} onChange={set('t')} placeholder="e.g. Taman Seri Putra, Bangi" /></label>
      <div className="grid g3">
        <label className="field" htmlFor="dlC">Type<select id="dlC" value={f.cat || 'Subsale'} onChange={set('cat')}>{DEAL_CAT.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="field" htmlFor="dlP">{f.cat === 'Rental' ? 'Monthly rent (RM)' : 'Sale price (RM)'}<input id="dlP" inputMode="numeric" value={f.price || ''} onChange={set('price')} /></label>
        <label className="field" htmlFor="dlD">Date signed<input id="dlD" type="date" value={f.d || ''} max={today()} onChange={set('d')} /></label>
      </div>
      <div className="grid g3">
        <label className="field" htmlFor="dlM">My commission (RM, optional)<input id="dlM" inputMode="numeric" value={f.comm || ''} onChange={set('comm')} /></label>
        <label className="field" htmlFor="dlW">Co-broke with (optional)
          <select id="dlW" value={f.cw || ''} onChange={set('cw')}>
            <option value="">No co-broke</option>
            {f.cw && !others.some((p) => p.id === f.cw) && <option value={f.cw}>{cwName(f.cw)}</option>}
            {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        {f.cw && <label className="field" htmlFor="dlS">My share (%)<input id="dlS" type="number" min="1" max="99" value={f.share} onChange={set('share')} /></label>}
      </div>
      <p className="small" id="dlErr" style={{ margin: 0, color: 'var(--bad)' }}>{err}</p>
      <div className="row">
        {ed && <button type="button" className="btn danger" style={{ marginRight: 'auto' }} disabled={busy} onClick={del}>{arm ? 'Press again to delete' : 'Delete deal'}</button>}
        <button type="button" className="btn" data-close>{listing && !ed ? 'Later' : 'Cancel'}</button>
        <button type="button" className="btn primary" id="dlSave" disabled={busy} onClick={save}>{ed ? 'Save changes' : 'Record deal'}</button>
      </div>
    </Modal>
  );
}
