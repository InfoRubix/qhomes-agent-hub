'use client';
// New listing / edit listing, with photos and the Malaysian listing details.
import { useEffect, useState } from 'react';
import { COB_SHARES } from '@/lib/cobroke';
import Modal from '../Modal';
import Photo from '../Photo';
import { savePhoto } from '@/lib/photos';
import {
  LCATS, LIVE_STATUSES, LTYPES, LXTRA, NOROOMS, createListing, deleteListing, getOwnerContact, updateListing,
} from '@/lib/listings';

const digits = (v) => +String(v || '').replace(/[^\d]/g, '');
const EMPTY = {
  title: '', area: '', type: 'Terrace', rent: false, price: '', beds: '', baths: '', sqft: '', land: '', tenure: '', furn: '',
  ttl: '', bumi: '', occ: '', facing: '', mfee: '', cpark: '', floor: '', desc: '', cob: false, cobShare: 50, ph: [], cat: 'Sell', grade: '',
};

function Sel({ id, label, opts, value, onChange }) {
  return (
    <label className="field" htmlFor={id}>{label}
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {opts.map((o) => <option key={o} value={o}>{o || 'Choose (optional)'}</option>)}
      </select>
    </label>
  );
}
function Inp({ id, label, value, onChange, ph, mode }) {
  return (
    <label className="field" htmlFor={id}>{label}
      <input id={id} value={value} placeholder={ph || ''} inputMode={mode} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export default function ListingModal({ open, listing, user, grades = [], onClose, onDone }) {
  const ed = !!listing;
  const [f, setF] = useState(EMPTY);
  const [owner, setOwner] = useState({ name: '', phone: '' });
  const [status, setStatus] = useState('');
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState('');
  const [phMsg, setPhMsg] = useState({ t: '', bad: false });
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [delArm, setDelArm] = useState(false);
  const [confirm, setConfirm] = useState(false); // second step before a listing goes live

  useEffect(() => {
    if (!open) return;
    const l = listing || {};
    const v = (k) => (l[k] === 0 || l[k] == null ? EMPTY[k] : l[k]);
    setF(ed ? { ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, v(k)])), ph: [...(l.ph || [])] }
      : { ...EMPTY, area: user.branch || '' });
    setOwner({ name: '', phone: '' });
    if (ed) getOwnerContact(listing.id).then(setOwner).catch(() => {});
    setStatus(l.status || '');
    setAgree(false); setErr(''); setPhMsg({ t: '', bad: false }); setBusy(false); setDelArm(false); setUploading(false); setConfirm(false);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (val) => setF((o) => ({ ...o, [k]: val }));
  const live = ed && LIVE_STATUSES.includes(listing.status);
  const noRooms = NOROOMS.test(f.type);
  const psf = !f.rent && digits(f.price) && digits(f.sqft) ? Math.round(digits(f.price) / digits(f.sqft)) : 0;

  const addPhotos = async (e) => {
    const files = [...e.target.files].slice(0, 10 - f.ph.length); e.target.value = '';
    if (!files.length) { setPhMsg({ t: 'You already have 10 photos. Remove one to add another.', bad: false }); return; }
    setUploading(true);
    for (let i = 0; i < files.length; i++) {
      setPhMsg({ t: `Uploading photo ${i + 1} of ${files.length}…`, bad: false });
      try {
        const id = await savePhoto(files[i], user.name);
        setF((o) => ({ ...o, ph: [...o.ph, id] }));
      } catch (er) { setPhMsg({ t: er.message, bad: true }); setUploading(false); return; }
    }
    setPhMsg({ t: '', bad: false }); setUploading(false);
  };
  const removePh = (i) => setF((o) => ({ ...o, ph: o.ph.filter((_, k) => k !== i) }));
  const coverPh = (i) => setF((o) => ({ ...o, ph: [o.ph[i], ...o.ph.filter((_, k) => k !== i)] }));

  const remove = async () => {
    if (!delArm) { setDelArm(true); return; }
    setBusy(true);
    try { await deleteListing(listing); onDone('Listing removed.'); } catch (er) { setErr('Could not remove: ' + er.message); setBusy(false); }
  };

  const save = async () => {
    const t = f.title.trim(), area = f.area.trim(), p = digits(f.price), sq = digits(f.sqft);
    const on = owner.name.trim(), op = owner.phone.trim();
    const miss = [!t && 'project or address', !area && 'area', !p && (f.rent ? 'rent' : 'price'), !sq && 'built-up size',
      !on && 'owner name', !op && 'owner phone'].filter(Boolean);
    if (miss.length) { setErr('Please add the ' + miss.join(', ') + '.'); return; }
    if (op.replace(/\D/g, '').length < 9) { setErr('Owner phone looks too short.'); return; }
    if (!ed && !agree) { setErr('Tick the box to confirm the owner agreed.'); return; }
    // New listings (and older ones not live yet) go live at once, so ask once more first.
    if ((!ed || listing.status === 'Rejected' || listing.status === 'Pending approval') && !confirm) { setErr(''); setConfirm(true); return; }
    const d = {
      title: t, area, type: f.type, rent: !!f.rent, price: p, beds: noRooms ? 0 : digits(f.beds), baths: noRooms ? 0 : digits(f.baths),
      sqft: sq, land: digits(f.land), tenure: f.tenure, furn: f.furn, mfee: digits(f.mfee), cpark: digits(f.cpark),
      floor: String(f.floor || '').trim(), desc: f.desc.trim(), cob: !!f.cob, cobShare: COB_SHARES.includes(+f.cobShare) ? +f.cobShare : 50, ph: f.ph.slice(),
      ttl: f.ttl, bumi: f.bumi, occ: f.occ, facing: f.facing, cat: LCATS.includes(f.cat) ? f.cat : 'Sell', grade: f.grade || '',
    };
    const contact = { name: on, phone: op };
    setBusy(true); setErr('');
    try {
      if (!ed) { await createListing(user, d, contact); onDone('Listing added. It is live now.'); return; }
      const waiting = listing.status === 'Rejected' || listing.status === 'Pending approval'; // older listings: saving makes them live
      const next = waiting ? 'Active' : live ? status : listing.status;
      await updateListing(listing, d, contact, next);
      if (waiting) onDone('Listing saved. It is live now.');
      else if (listing.status !== 'Sold' && next === 'Sold') onDone('Listing marked Sold. Now record the deal.', { sold: { ...listing, ...d, status: next } });
      else onDone('Listing updated.');
    } catch (er) {
      setConfirm(false); setErr(er.code === 'permission-denied' ? 'Not allowed. HQ needs to publish the new firestore.rules.' : 'Could not save: ' + er.message);
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} size="xwide" label={ed ? 'Edit listing' : 'New listing'}>
      <h3>{ed ? 'Edit listing' : 'New listing'}</h3>
      {!ed && <p className="small muted" style={{ margin: 0 }}>Fill in what a buyer or co-agent would ask first. Fields with * are needed.</p>}
      <div className="lcols">
        <div className="lcol">
          <div className="lsec">The property</div>
          <div className="grid g2">
            <Sel id="nCat" label="Category" opts={LCATS} value={f.cat} onChange={set('cat')} />
            <Sel id="nGr" label="Grade" opts={['', ...grades.filter((g) => g !== '')]} value={f.grade} onChange={set('grade')} />
          </div>
          <Inp id="nT" label="Project or address *" value={f.title} onChange={set('title')} ph="e.g. Taman Bukit Mewah, Kajang" />
          <div className="grid g2">
            <Inp id="nA" label="Area *" value={f.area} onChange={set('area')} ph="e.g. Bangi" />
            <Sel id="nTy" label="Property type" opts={LTYPES} value={f.type} onChange={set('type')} />
          </div>
          <div className="grid g2">
            <label className="field" htmlFor="nR">For sale or rent
              <select id="nR" value={f.rent ? '1' : '0'} onChange={(e) => set('rent')(e.target.value === '1')}>
                <option value="0">For sale</option><option value="1">For rent</option>
              </select>
            </label>
            <Inp id="nP" label={f.rent ? 'Rent per month (RM) *' : 'Price (RM) *'} value={f.price} onChange={set('price')} ph={f.rent ? '1800' : '550000'} mode="numeric" />
          </div>
          <div className="grid g3">
            {!noRooms && <Inp id="nB" label="Bedrooms" value={f.beds} onChange={set('beds')} ph="3" mode="numeric" />}
            {!noRooms && <Inp id="nBa" label="Bathrooms" value={f.baths} onChange={set('baths')} ph="2" mode="numeric" />}
            <Inp id="nS" label="Built-up (sq ft) *" value={f.sqft} onChange={set('sqft')} ph="1200" mode="numeric" />
          </div>
          <div className="grid g3">
            <Inp id="nLa" label="Land area (sq ft)" value={f.land} onChange={set('land')} ph="1650" mode="numeric" />
            <Sel id="nTe" label="Tenure" opts={['', 'Freehold', 'Leasehold', 'Malay reserve']} value={f.tenure} onChange={set('tenure')} />
            <Sel id="nF" label="Furnishing" opts={['', 'Unfurnished', 'Partly furnished', 'Fully furnished']} value={f.furn} onChange={set('furn')} />
          </div>
          <div className="lsec">More details</div>
          <div className="grid g2">
            {LXTRA.map(([k, label, opts]) => <Sel key={k} id={'nX' + k} label={label} opts={opts} value={f[k]} onChange={set(k)} />)}
          </div>
          <div className="grid g3">
            <Inp id="nMf" label="Maintenance (RM/month)" value={f.mfee} onChange={set('mfee')} ph="250" mode="numeric" />
            <Inp id="nCp" label="Car parks" value={f.cpark} onChange={set('cpark')} ph="2" mode="numeric" />
            <Inp id="nFl" label="Floor level" value={f.floor} onChange={set('floor')} ph="e.g. 12" />
          </div>
          <p className="small muted" style={{ margin: 0 }}>{psf ? 'Price per sq ft: RM' + psf.toLocaleString() : ''}</p>
        </div>
        <div className="lcol">
          <div className="lsec">Photos</div>
          <div className="phgrid">
            {f.ph.map((id, i) => (
              <div className="phitem" key={id}>
                <Photo id={id} thumb alt={'Photo ' + (i + 1)} />
                {i === 0 ? <span className="chip gold">Cover</span>
                  : <button type="button" className="phcover" title="Make cover" onClick={() => coverPh(i)}>★</button>}
                <button type="button" className="phx" aria-label={'Remove photo ' + (i + 1)} onClick={() => removePh(i)}>×</button>
              </div>
            ))}
          </div>
          <label className="btn sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>+ Add photos
            <input type="file" accept="image/*" multiple hidden onChange={addPhotos} />
          </label>
          <span className="small muted" style={phMsg.bad ? { color: 'var(--bad)' } : undefined}>
            {phMsg.t || (f.ph.length ? `${f.ph.length} photo${f.ph.length === 1 ? '' : 's'}. The first one is the cover.` : 'Up to 10 photos. The first one is the cover.')}
          </span>
          <div className="lsec">About it</div>
          <label className="field" htmlFor="nD">Description
            <textarea id="nD" maxLength={1500} value={f.desc} onChange={(e) => set('desc')(e.target.value)}
              placeholder="e.g. Corner lot, renovated kitchen, 5 min to MRT. Viewing on weekends." />
          </label>
          <div className="lsec">Owner (only you and HQ see this)</div>
          <div className="grid g2">
            <Inp id="nO" label="Owner name *" value={owner.name} onChange={(v) => setOwner((o) => ({ ...o, name: v }))} />
            <Inp id="nOp" label="Owner phone *" value={owner.phone} onChange={(v) => setOwner((o) => ({ ...o, phone: v }))} ph="012-345 6789" mode="tel" />
          </div>
          <div className="lsec">Sharing</div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
            <input type="checkbox" id="nC" checked={!!f.cob} onChange={(e) => set('cob')(e.target.checked)} /> Open for co-broke (the first QHomes agent who accepts becomes your co-agent at once)
          </label>
          {f.cob && (
            <label className="field" htmlFor="nCs">Commission split (you / co-agent)
              <select id="nCs" value={COB_SHARES.includes(+f.cobShare) ? +f.cobShare : 50} onChange={(e) => set('cobShare')(+e.target.value)}>
                {COB_SHARES.map((n) => <option key={n} value={n}>{100 - n} / {n}</option>)}
              </select>
            </label>
          )}
          {live && (
            <label className="field" htmlFor="nSt">Status
              <select id="nSt" value={status} onChange={(e) => setStatus(e.target.value)}>
                {LIVE_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
              <span className="small muted">Booked once a buyer pays the deposit, Sold when the deal closes. Marking it Sold asks for the deal details.</span>
            </label>
          )}
          {!ed && (
            <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 14 }}>
              <input type="checkbox" id="nOk" style={{ marginTop: 3 }} checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              The owner has agreed to let me market this property, and the details above are correct.
            </label>
          )}
        </div>
      </div>
      <p className="small" id="nErr" style={{ margin: 0, color: 'var(--bad)' }}>{err}</p>
      <p className="small muted" style={{ margin: 0 }}>
        {!ed ? 'Your listing goes live as soon as you submit it.'
          : listing.status === 'Rejected' || listing.status === 'Pending approval' ? 'Submitting makes this listing live.'
          : 'Changes show straight away.'}
      </p>
      {confirm ? (
        <div className="lconfirm" id="lConfirm" role="alertdialog" aria-labelledby="lConfirmT">
          <div><b id="lConfirmT">Submit this listing now?</b><div className="small muted">{f.title.trim()}{f.area.trim() ? ', ' + f.area.trim() : ''}. Other agents and your QHomeProp page will show it straight away.</div></div>
          <div className="row">
            <button type="button" className="btn" id="lBack" disabled={busy} onClick={() => setConfirm(false)}>Go back and check</button>
            <button type="button" className="btn primary" id="lYes" disabled={busy} onClick={save}>{busy ? 'Submitting…' : 'Yes, submit'}</button>
          </div>
        </div>
      ) : (
      <div className="row">
        {ed && <button type="button" className="btn danger" id="delLst" style={{ marginRight: 'auto' }} disabled={busy} onClick={remove}>{delArm ? 'Press again to remove' : 'Remove listing'}</button>}
        <button type="button" className="btn" data-close>Cancel</button>
        <button type="button" className="btn primary" id="saveL" disabled={busy || uploading} onClick={save}>
          {!ed || listing.status === 'Rejected' || listing.status === 'Pending approval' ? 'Submit' : 'Save changes'}
        </button>
      </div>
      )}
    </Modal>
  );
}
