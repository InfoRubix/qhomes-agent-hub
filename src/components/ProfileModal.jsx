'use client';
// Edit profile: photo, REN number, IC number (agents and leaders) and WhatsApp phone.
// The IC is saved privately (profiles/{gmail}/private/info): only the person and HQ can see it.
// Asked once on first sign-in too.
// Opened from the name card at the bottom of the sidebar (any role) and from the QHomeProp page.
// HQ has no REN number: for HQ only the photo and an optional phone are asked.
// Name, role, office and team are set by HQ on the Agents page, so they are shown, not edited.
import { useEffect, useState } from 'react';
import Modal from './Modal';
import Photo from './Photo';
import { savePhoto } from '@/lib/photos';
import { fmtIc, icOk, saveIc, saveProfile } from '@/lib/profile';

export default function ProfileModal({ open, first, user, profile, ic: icNow = '', onClose, onSaved }) {
  const [ren, setRen] = useState('');
  const [ic, setIc] = useState('');
  const [phone, setPhone] = useState('');
  const [pic, setPic] = useState('');
  const [msg, setMsg] = useState({ t: '', bad: false });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setRen(profile.ren || ''); setIc(icNow || ''); setPhone(profile.phone || ''); setPic(profile.pic || '');
    setMsg({ t: '', bad: false }); setErr(''); setBusy(false);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const upload = async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    setMsg({ t: 'Uploading…', bad: false });
    try { setPic(await savePhoto(f, user.name, 800)); setMsg({ t: 'Photo ready. Press Save to keep it.', bad: false }); }
    catch (er) { setMsg({ t: er.message, bad: true }); }
  };
  const hq = user.role === 'hq';
  const where = [user.role === 'hq' ? 'HQ admin' : user.role === 'leader' ? 'Team leader' : 'Agent', user.team, user.branch && user.branch + ' office'].filter(Boolean).join(' · ');
  const save = async () => {
    if (!hq && !ren.trim()) { setErr('Add your REN number.'); return; }
    if (!hq && !icOk(ic)) { setErr('Add your IC number: 12 digits, e.g. 900101-14-5678.'); return; }
    if ((!hq || phone.trim()) && phone.replace(/\D/g, '').length < 9) { setErr('Add a phone number with at least 9 digits.'); return; }
    setBusy(true);
    try {
      if (!hq && fmtIc(ic) !== icNow) await saveIc(user.email, ic);
      await saveProfile(user.email, { ...(hq ? {} : { ren: ren.trim() }), phone: phone.trim(), ...(pic ? { pic } : {}) }); onSaved(); }
    catch (er) { setErr('Could not save: ' + er.message); setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} label="Profile">
      <h3>{first ? `Welcome, ${user.first}. One quick step` : 'Edit profile'}</h3>
      <p className="muted small" style={{ margin: 0 }}>
        {hq ? 'Your photo and phone number, as other staff see them.'
          : first ? 'Add these so they show on your QHomeProp page, business card and co-broke listings.'
          : 'These show on your QHomeProp page, business card and co-broke listings.'}
      </p>
      <div className="pfwho" id="pfWho">
        <b>{user.name}</b>
        <span>{where}</span>
        <span className="muted">{user.email}{hq ? '' : ' · name, office and team are changed by HQ'}</span>
      </div>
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
      {!hq && (
        <label className="field" htmlFor="pfRen">REN number
          <input id="pfRen" value={ren} onChange={(e) => setRen(e.target.value)} placeholder="e.g. REN 12345" autoComplete="off" />
        </label>
      )}
      {!hq && (
        <label className="field" htmlFor="pfIc">IC number
          <input id="pfIc" value={ic} onChange={(e) => setIc(e.target.value)} onBlur={() => setIc(fmtIc(ic))}
            inputMode="numeric" maxLength={14} placeholder="e.g. 900101-14-5678" autoComplete="off" />
          <span className="small muted" style={{ fontWeight: 400 }}>Private: only you and HQ can see it.</span>
        </label>
      )}
      <label className="field" htmlFor="pfPh">Phone (WhatsApp){hq ? ' · optional' : ''}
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
