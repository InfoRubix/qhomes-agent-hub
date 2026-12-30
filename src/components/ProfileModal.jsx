'use client';
// Edit profile: photo, REN number and WhatsApp phone. Asked once on first sign-in too.
import { useEffect, useState } from 'react';
import Modal from './Modal';
import Photo from './Photo';
import { savePhoto } from '@/lib/photos';
import { saveProfile } from '@/lib/profile';

export default function ProfileModal({ open, first, user, profile, onClose, onSaved }) {
  const [ren, setRen] = useState('');
  const [phone, setPhone] = useState('');
  const [pic, setPic] = useState('');
  const [msg, setMsg] = useState({ t: '', bad: false });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setRen(profile.ren || ''); setPhone(profile.phone || ''); setPic(profile.pic || '');
    setMsg({ t: '', bad: false }); setErr(''); setBusy(false);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const upload = async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    setMsg({ t: 'Uploading…', bad: false });
    try { setPic(await savePhoto(f, user.name, 800)); setMsg({ t: 'Photo ready. Press Save to keep it.', bad: false }); }
    catch (er) { setMsg({ t: er.message, bad: true }); }
  };
  const save = async () => {
    if (!ren.trim()) { setErr('Add your REN number.'); return; }
    if (phone.replace(/\D/g, '').length < 9) { setErr('Add a phone number with at least 9 digits.'); return; }
    setBusy(true);
    try { await saveProfile(user.email, { ren: ren.trim(), phone: phone.trim(), ...(pic ? { pic } : {}) }); onSaved(); }
    catch (er) { setErr('Could not save: ' + er.message); setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} label="Profile">
      <h3>{first ? `Welcome, ${user.first}. One quick step` : 'Edit profile'}</h3>
      <p className="muted small" style={{ margin: 0 }}>
        {first ? 'Add these so they show on your QHomeProp page, business card and co-broke listings.'
          : 'These show on your QHomeProp page, business card and co-broke listings.'}
      </p>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <div className="pfpic">{pic ? <Photo id={pic} alt={user.name} /> : user.initials}</div>
        <div style={{ display: 'grid', gap: 4 }}>
          <label className="btn sm" style={{ cursor: 'pointer', justifySelf: 'start' }}>
            {pic ? 'Change photo' : 'Add a profile photo'}
            <input type="file" accept="image/*" hidden onChange={upload} />
          </label>
          <span className="small muted" style={msg.bad ? { color: 'var(--bad)' } : undefined}>
            {msg.t || 'A clear face photo. It shows on your public page.'}
          </span>
        </div>
      </div>
      <label className="field" htmlFor="pfRen">REN number
        <input id="pfRen" value={ren} onChange={(e) => setRen(e.target.value)} placeholder="e.g. REN 12345" autoComplete="off" />
      </label>
      <label className="field" htmlFor="pfPh">Phone (WhatsApp)
        <input id="pfPh" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="e.g. 012-345 6789" />
      </label>
      <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>{err}</p>
      <div className="row">
        <button type="button" className="btn" data-close>{first ? 'Later' : 'Cancel'}</button>
        <button type="button" className="btn primary" id="pfSave" disabled={busy} onClick={save}>Save</button>
      </div>
    </Modal>
  );
}
