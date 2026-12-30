'use client';
// Add a lead by hand (WhatsApp, phone call, walk-in…).
import { useEffect, useState } from 'react';
import Modal from '../Modal';
import { today } from '@/lib/dates';
import { LEAD_SOURCES, addLead } from '@/lib/leads';

export default function AddLeadModal({ open, user, about, onClose, onDone }) {
  const [f, setF] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setF({ who: '', ph: '', s: 'WhatsApp', l: 'General enquiry', fu: '', note: '' }); setBusy(false); setErr(''); } }, [open]);
  const set = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }));
  const save = async () => {
    if (!f.who.trim()) { setErr('Add the buyer name first.'); return; }
    setBusy(true);
    try { await addLead(user, { ...f, who: f.who.trim(), ph: f.ph.trim(), note: f.note.trim() }); onDone('Lead added.'); }
    catch (e) { setErr('Could not save: ' + e.message); setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} label="Add lead">
      <h3>Add lead</h3>
      <div className="grid g2">
        <label className="field" htmlFor="ldW">Buyer name<input id="ldW" value={f.who || ''} onChange={set('who')} placeholder="e.g. Encik Hafiz" /></label>
        <label className="field" htmlFor="ldP">Phone (optional)<input id="ldP" value={f.ph || ''} onChange={set('ph')} inputMode="tel" placeholder="012-345 6789" /></label>
      </div>
      <div className="grid g2">
        <label className="field" htmlFor="ldS">Where they came from<select id="ldS" value={f.s} onChange={set('s')}>{LEAD_SOURCES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="field" htmlFor="ldL">About<select id="ldL" value={f.l} onChange={set('l')}>
          <option>General enquiry</option>{(about || []).map((t, i) => <option key={i}>{t}</option>)}
        </select></label>
      </div>
      <div className="grid g2">
        <label className="field" htmlFor="ldF">Follow up on (optional)<input id="ldF" type="date" min={today()} value={f.fu || ''} onChange={set('fu')} /></label>
        <label className="field" htmlFor="ldN">Note (optional)<input id="ldN" maxLength={300} value={f.note || ''} onChange={set('note')} placeholder="e.g. Budget RM500k, wants 3 rooms" /></label>
      </div>
      <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>{err}</p>
      <div className="row">
        <button type="button" className="btn" data-close>Cancel</button>
        <button type="button" className="btn primary" id="ldSave" disabled={busy} onClick={save}>Add lead</button>
      </div>
    </Modal>
  );
}
