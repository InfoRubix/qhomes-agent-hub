'use client';
// HQ: add or edit a subject (and delete it, with a second click as confirmation).
import { useState } from 'react';
import Modal from '@/components/Modal';
import { useToast } from '@/components/Toast';
import { deleteSubject, lessonsIn, saveSubject } from '@/lib/academy';

export default function SubjectModal({ open, subject, subjects, lessons, onClose, onSaved }) {
  const toast = useToast();
  const [name, setName] = useState(subject ? subject.name : '');
  const [desc, setDesc] = useState(subject ? subject.desc || '' : '');
  const [order, setOrder] = useState(subject ? !!subject.order : true);
  const [err, setErr] = useState('');
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const n = subject ? lessonsIn(lessons, subject.id).length : 0;

  const save = async () => {
    const nm = name.trim().replace(/\s+/g, ' ');
    if (!nm) { setErr('Give the subject a name.'); return; }
    if (subjects.some((x) => x !== subject && x.name.toLowerCase() === nm.toLowerCase())) { setErr('There is already a subject with that name.'); return; }
    setBusy(true);
    try {
      const id = await saveSubject(subjects, subject && subject.id, { name: nm, desc: desc.trim(), order });
      toast(subject ? 'Subject saved.' : 'Subject "' + nm + '" added. Now add lessons to it.');
      onSaved && onSaved(subject ? subject.id : id);
      onClose();
    } catch (e) { setErr('Could not save: ' + e.message); setBusy(false); }
  };
  const remove = async () => {
    if (n && !armed) { setArmed(true); setErr('Agents\' progress on these lessons is removed too. This can\'t be undone.'); return; }
    setBusy(true);
    try { await deleteSubject(subject, lessons); toast('Subject deleted.'); onClose(); }
    catch (e) { setErr('Could not delete: ' + e.message); setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} label={subject ? 'Edit subject' : 'New subject'}>
      <h3>{subject ? 'Edit subject' : 'New subject'}</h3>
      <label className="field">Subject name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. TANYA SIR" /></label>
      <label className="field">Short description (optional)<input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What agents learn here" /></label>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
        <input type="checkbox" checked={order} onChange={(e) => setOrder(e.target.checked)} /> Agents must watch in order (each video unlocks after the one before)
      </label>
      <p className="small" style={{ margin: 0, color: 'var(--bad)' }} role="alert">{err}</p>
      <div className="row">
        {subject ? (
          <button type="button" className="btn danger" style={{ marginRight: 'auto' }} onClick={remove} disabled={busy}>
            {armed ? `Click again: delete it and its ${n} lesson${n === 1 ? '' : 's'}` : 'Delete subject'}
          </button>
        ) : null}
        <button type="button" className="btn" data-close>Cancel</button>
        <button type="button" className="btn primary" onClick={save} disabled={busy}>{subject ? 'Save' : 'Add subject'}</button>
      </div>
    </Modal>
  );
}
