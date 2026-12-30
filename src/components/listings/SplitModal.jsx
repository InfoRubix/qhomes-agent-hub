'use client';
// Asks for a commission split (co-broke request, or a counter offer). `mine` = the person filling it in.
import { useEffect, useState } from 'react';
import Modal from '../Modal';

export default function SplitModal({ open, title, sub, note, hint, button, onClose, onSend }) {
  const [split, setSplit] = useState(50);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setSplit(50); setText(''); setBusy(false); } }, [open]);
  const send = async () => { setBusy(true); try { await onSend(split, text.trim()); } catch (_) { setBusy(false); } };
  return (
    <Modal open={open} onClose={onClose} label={title}>
      <h3>{title}</h3>
      <p className="muted small" style={{ margin: 0 }}>{sub}</p>
      <div className="field">Your share of the commission
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <input type="range" id="split" min="30" max="70" step="5" value={split} style={{ flex: 1 }} onChange={(e) => setSplit(+e.target.value)} />
          <b className="num" id="splitVal" style={{ minWidth: 90, textAlign: 'right' }}>{split} / {100 - split}</b>
        </div>
        <span className="small muted">You / {note ? 'listing agent' : 'the other agent'}. Must add up to 100%.</span>
      </div>
      {note && (
        <label className="field" htmlFor="cNote">{note}
          <textarea id="cNote" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Buyer pre-approved, wants a viewing this weekend" />
        </label>
      )}
      {hint && <p className="small muted" style={{ margin: 0 }}>{hint}</p>}
      <div className="row">
        <button type="button" className="btn" data-close>Cancel</button>
        <button type="button" className="btn primary" id="sendCob" disabled={busy} onClick={send}>{button}</button>
      </div>
    </Modal>
  );
}
