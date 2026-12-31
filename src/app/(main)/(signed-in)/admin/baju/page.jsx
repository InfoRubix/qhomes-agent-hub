'use client';
// /admin/baju: HQ (Media team) gets baju orders straight from agents and team leaders, and moves them to
// Printing and Ready to collect. Agents see the status on their Card & baju page.
// HQ also sets the shirt options agents choose from, and approves business card requests.
import { useState } from 'react';
import Modal from '@/components/Modal';
import Photo from '@/components/Photo';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { fmtDate, today } from '@/lib/dates';
import { useOrg } from '@/lib/org';
import { removePhoto, savePoster } from '@/lib/photos';
import { downloadBlob } from '@/lib/qr';
import { BAJU_STEPS, SIZES, TPL, approveCard, bajuStep, saveShirts, shirtLabel, useAllCards, useMediaBaju } from '@/lib/requests';

const failMsg = (e) => (e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message);

function ShirtModal({ sh, list, me, onClose, toast }) {
  const isNew = !sh.id;
  const [f, setF] = useState({ name: sh.name || '', desc: sh.desc || '', price: sh.price || 0, sizes: sh.sizes || SIZES, pic: sh.pic || '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pick = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = '';
    if (!file) return;
    setBusy(true); setErr('');
    try { const id = await savePoster(file, me.name); setF((x) => ({ ...x, pic: id })); } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  const flip = (z) => setF({ ...f, sizes: f.sizes.includes(z) ? f.sizes.filter((x) => x !== z) : SIZES.filter((x) => x === z || f.sizes.includes(x)) });
  const save = async () => {
    if (!f.name.trim()) { setErr('Give the shirt a name.'); return; }
    if (!f.sizes.length) { setErr('Tick at least one size.'); return; }
    const rec = { id: sh.id || 'sh' + Date.now().toString(36), name: f.name.trim(), desc: f.desc.trim(), price: Math.max(0, Math.round((+f.price || 0) * 100) / 100), sizes: f.sizes, pic: f.pic };
    setBusy(true);
    try {
      await saveShirts(isNew ? [...list, rec] : list.map((x) => (x.id === sh.id ? rec : x)));
      if (sh.pic && sh.pic !== f.pic) removePhoto(sh.pic);
      onClose(); toast(isNew ? rec.name + ' added. Agents can order it now.' : rec.name + ' saved.');
    } catch (x) { setErr(failMsg(x)); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} label={isNew ? 'Add shirt' : 'Edit shirt'}>
      <h3>{isNew ? 'Add a shirt option' : 'Edit ' + sh.name}</h3>
      <label className="field" htmlFor="shName">Name<input id="shName" maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Polo, white" /></label>
      <div className="grid g2">
        <label className="field" htmlFor="shDesc">Short description (optional)<input id="shDesc" maxLength={60} value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} placeholder="e.g. Dri-fit, navy collar" /></label>
        <label className="field" htmlFor="shPrice">Price in RM (0 = no charge)<input id="shPrice" type="number" min="0" step="0.5" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></label>
      </div>
      <div className="field">Sizes<div className="tplpick" id="shSizes">{SIZES.map((z) => <label key={z}><input type="checkbox" data-size={z} checked={f.sizes.includes(z)} onChange={() => flip(z)} /> {z}</label>)}</div></div>
      <div className="field">Picture (JPG or PNG)
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="shthumb" style={{ width: 64, height: 64 }}>{f.pic ? <Photo id={f.pic} thumb alt="Shirt" /> : <span aria-hidden="true">👕</span>}</span>
          <input id="shPic" type="file" accept="image/jpeg,image/png" onChange={pick} disabled={busy} />
          {f.pic && <button type="button" className="btn sm ghost" onClick={() => setF({ ...f, pic: '' })}>Remove picture</button>}
        </div>
      </div>
      <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>{err}</p>
      <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn primary" id="shSave" disabled={busy} onClick={save}>{busy ? 'Please wait…' : 'Save shirt'}</button></div>
    </Modal>
  );
}

function ShirtOptions({ org, me, toast }) {
  const list = (org && org.shirts) || [];
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  return (
    <div className="card" id="shirtBox">
      <div className="hd"><h3>Shirt options</h3><button type="button" className="btn sm gold" id="shAdd" onClick={() => setEdit({})}>+ Add shirt</button></div>
      {list.length ? (
        <div className="shirtpick">
          {list.map((x) => (
            <div key={x.id} className="shirtopt" data-shopt={x.id} style={{ display: 'flex', gap: 10, alignItems: 'center', border: '1px solid var(--line)', borderRadius: 10, padding: '8px 10px' }}>
              <span className="shthumb">{x.pic ? <Photo id={x.pic} thumb alt={x.name} /> : <span aria-hidden="true">👕</span>}</span>
              <span style={{ flex: 1, minWidth: 0 }}><b style={{ fontWeight: 600 }}>{x.name}</b><span className="small muted" style={{ display: 'block' }}>{(x.sizes || []).join(' ')} · {+x.price ? 'RM ' + (+x.price).toFixed(2) : 'No charge'}</span></span>
              <button type="button" className="btn sm" data-shedit={x.id} onClick={() => setEdit(x)}>Edit</button>
              <button type="button" className="btn sm ghost" aria-label={'Remove ' + x.name} data-shdel={x.id} onClick={() => setDel(x)}>✕</button>
            </div>
          ))}
        </div>
      ) : <p className="small muted" style={{ margin: 0 }}>No shirt options yet, so agents order the QHomes Official Jersey (sizes XS to 3XL). Add options to let agents choose.</p>}
      {edit && <ShirtModal sh={edit} list={list} me={me} toast={toast} onClose={() => setEdit(null)} />}
      <Modal open={!!del} onClose={() => setDel(null)} label="Remove shirt">
        <h3>Remove {del ? del.name : ''}?</h3>
        <p className="small muted" style={{ margin: 0 }}>Agents can no longer order it. Orders already made keep the shirt name.</p>
        <div className="row"><button type="button" className="btn" data-close>Cancel</button>
          <button type="button" className="btn danger" id="shDelOk" onClick={async () => {
            try { await saveShirts(list.filter((x) => x.id !== del.id)); if (del.pic) removePhoto(del.pic); toast(del.name + ' removed.'); } catch (e) { toast(failMsg(e)); }
            setDel(null);
          }}>Remove</button></div>
      </Modal>
    </div>
  );
}

function CardHistory({ toast }) {
  const cards = useAllCards();
  if (!cards) return null;
  const waiting = cards.filter((r) => r.status !== 'approved').length;
  const ok = async (r) => { try { await approveCard(r); toast('Approved. ' + String(r.whoName).split(' ')[0] + "'s digital card is live."); } catch (e) { toast(e.message); } };
  return (
    <div className="card" id="cardHist">
      <div className="hd"><h3>Business card requests</h3><span className={'chip num ' + (waiting ? 'warn' : 'navy')}>{waiting ? waiting + ' waiting' : cards.length}</span></div>
      {cards.length ? (
        <div className="tablewrap"><table>
          <thead><tr><th>Agent</th><th>Requested</th><th>Template</th><th className="num">Boxes</th><th>Status</th><th className="act"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{cards.map((r) => (
            <tr key={r.id} data-cardrow={r.id}>
              <td><b>{r.whoName}</b><div className="small muted">{r.team || 'No team'}</div></td>
              <td className="small">{r.at ? fmtDate(new Date(r.at).toISOString().slice(0, 10)) : ''}</td>
              <td className="small">{TPL[r.tpl] || r.tpl}</td>
              <td className="num">{r.qty || 1}</td>
              <td><span className={'chip ' + (r.status === 'approved' ? 'good' : 'warn')}>{r.status === 'approved' ? 'Approved' : 'Waiting for HQ'}</span><div className="small muted">{r.ren || 'no REN'} · {r.phone}</div></td>
              <td className="act">{r.status !== 'approved' && <button type="button" className="btn sm primary" data-cardok={r.id} onClick={() => ok(r)}>Approve card</button>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p className="muted" style={{ margin: 0 }}>No business card requests yet.</p>}
    </div>
  );
}

export default function BajuOrdersPage() {
  const toast = useToast();
  const { user } = useAuth();
  const org = useOrg();
  const list = useMediaBaju();
  if (!list) return <div className="muted" style={{ padding: 24 }}>Loading…</div>;
  const rows = [...list].sort((a, b) => a.st - b.st || b.at - a.at);
  const todo = rows.filter((b) => b.st < 4);
  const fresh = rows.filter((b) => b.st <= 2).length;
  const csv = () => {
    const q = (v) => '"' + String(v).replace(/"/g, '""') + '"';
    const lines = [['Agent', 'Team', 'Shirt', 'Size', 'Quantity', 'Name on back', 'Price (RM)', 'Status'], ...todo.map((b) => [b.whoName, b.team, shirtLabel(b), b.size, b.qty, b.name, b.price || 0, BAJU_STEPS[b.st]])];
    downloadBlob('QHomes-baju-orders-' + today() + '.csv', new Blob(['\ufeff' + lines.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' }));
    toast('Order list downloaded. Open it in Excel.');
  };
  const next = async (b) => {
    const st = Math.min(4, Math.max(2, b.st) + 1);
    try { await bajuStep(b, st); toast(String(b.whoName).split(' ')[0] + "'s baju: " + BAJU_STEPS[st] + '.'); } catch (e) { toast(e.message); }
  };
  return (<>
    <ShirtOptions org={org} me={user} toast={toast} />
    <div className="card">
      <div className="hd"><h3>Baju orders</h3>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className={'chip num ' + (fresh ? 'warn' : 'good')}>{fresh} new</span>
          {todo.length > 0 && <button type="button" className="btn sm" id="bjCsv" onClick={csv}>Download list for the printer (CSV)</button>}
        </div>
      </div>
      <p className="small muted" style={{ marginTop: 0 }}>Orders from agents and team leaders arrive here straight away. Update the status as the shirts are printed; agents see it on their Card &amp; baju page.</p>
      {rows.length ? (
        <div className="tablewrap"><table>
          <thead><tr><th>Agent</th><th>Shirt</th><th>Size</th><th className="num">Qty</th><th>Name on back</th><th>Status</th><th className="act"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{rows.map((b) => (
            <tr key={b.id}>
              <td><b>{b.whoName}</b><div className="small muted">{b.team}</div></td>
              <td className="small">{shirtLabel(b)}</td><td>{b.size}</td><td className="num">{b.qty}</td><td>{b.name}</td>
              <td><span className={'chip ' + (b.st === 4 ? 'good' : b.st === 3 ? 'info' : 'warn')}>{BAJU_STEPS[b.st]}</span></td>
              <td className="act">{b.st < 4 && <button type="button" className="btn sm primary" data-bjst={b.id} onClick={() => next(b)}>{b.st <= 2 ? 'Mark printing' : 'Mark ready to collect'}</button>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p className="muted" style={{ margin: 0 }}>No baju orders yet.</p>}
    </div>
    <CardHistory toast={toast} />
  </>);
}
