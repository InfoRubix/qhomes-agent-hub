'use client';
// One lead: status, follow-up date, notes, WhatsApp / call.
import { useEffect, useState } from 'react';
import Modal from '../Modal';
import { fmtDate, relDay } from '@/lib/dates';
import { LEAD_ST, leadSt, updateLead } from '@/lib/leads';
import { waLink } from '@/lib/publicPage';

export default function LeadModal({ lead, user, onClose, onDone }) {
  const [st, setSt] = useState('New');
  const [fu, setFu] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (lead) { setSt(leadSt(lead)); setFu(lead.fu || ''); setNote(''); setBusy(false); } }, [lead]);
  if (!lead) return <Modal open={false} onClose={onClose} />;
  const ph = lead.ph || '';
  const save = async () => {
    setBusy(true);
    try { await updateLead(lead, st, fu, note.trim()); onDone('Lead updated.'); } catch (e) { onDone('Could not save: ' + e.message); }
  };
  return (
    <Modal open={!!lead} onClose={onClose} label={lead.who}>
      <h3>{lead.who || 'Buyer'}</h3>
      <p className="small muted" style={{ margin: 0 }}>{lead.s} · {relDay(lead.d)} · {lead.l || 'General enquiry'}{ph ? ' · ' + ph : ''}</p>
      {lead.m && <div className="card" style={{ background: '#f7f8fb', padding: 12 }}><div className="small muted">Their message</div>{lead.m}</div>}
      <div className="grid g2">
        <label className="field" htmlFor="lmS">Status<select id="lmS" value={st} onChange={(e) => setSt(e.target.value)}>{LEAD_ST.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="field" htmlFor="lmF">Follow up on<input id="lmF" type="date" value={fu} onChange={(e) => setFu(e.target.value)} /></label>
      </div>
      <label className="field" htmlFor="lmN">Add a note
        <textarea id="lmN" maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Wants 3-bedroom near MRT, budget RM600k. Viewing Saturday 11 am." />
      </label>
      {(lead.notes || []).length > 0 && (
        <ul className="list-reset small" style={{ maxHeight: 160, overflow: 'auto' }}>
          {lead.notes.slice().reverse().map((n, i) => (
            <li key={i} style={{ padding: '6px 0', borderBottom: '1px dashed var(--line)' }}><span className="muted">{fmtDate(n.d)}</span> · {n.t}</li>
          ))}
        </ul>
      )}
      <div className="row">
        {ph && <a className="btn wa" target="_blank" rel="noopener noreferrer" href={waLink(ph, `Hi ${(lead.who || '').split(' ')[0]}, this is ${user.first} from QHomes Realty.`)}>WhatsApp</a>}
        {ph && <a className="btn" href={'tel:' + ph.replace(/[^\d+]/g, '')}>Call</a>}
        <button type="button" className="btn" data-close>Cancel</button>
        <button type="button" className="btn primary" id="lmSave" disabled={busy} onClick={save}>Save</button>
      </div>
    </Modal>
  );
}
