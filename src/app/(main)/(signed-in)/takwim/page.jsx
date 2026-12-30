'use client';
// /takwim: QHomes Programs (HQ) and Manager's Programs (each team leader, own team only), by quarter.
import { useState } from 'react';
import Modal from '@/components/Modal';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { MONTHS, today } from '@/lib/dates';
import { DOW, KCHIP, KNAME, addProgram, canAdd, canDelete, deleteProgram, sees, usePrograms } from '@/lib/takwim';

const QN = ['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec'];

function AddModal({ open, onClose, year, user, onAdded }) {
  const [f, setF] = useState({ t: '', d: '', v: '', time: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const Y = String(year);
  const d0 = today().startsWith(Y) ? today() : Y + '-01-15';
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    const t = f.t.trim(), d = f.d || d0;
    if (!t) { setErr('Give the program a name.'); return; }
    if (!d.startsWith(Y + '-')) { setErr('Pick a date in ' + Y + '.'); return; }
    setBusy(true);
    try {
      await addProgram(user, { t, d, v: f.v.trim(), time: f.time.trim() });
      onAdded(t, d);
      setF({ t: '', d: '', v: '', time: '' }); setErr('');
    } catch (e) { setErr(e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message); }
    setBusy(false);
  };
  return (
    <Modal open={open} onClose={onClose} label="Add program">
      <h3>Add program</h3>
      <label className="field" htmlFor="pT">Program name<input id="pT" maxLength={120} value={f.t} onChange={set('t')} placeholder="e.g. Viewing Day" /></label>
      <div className="grid g2">
        <label className="field" htmlFor="pD">Date<input id="pD" type="date" value={f.d || d0} min={Y + '-01-01'} max={Y + '-12-31'} onChange={set('d')} /></label>
        <label className="field" htmlFor="pK">Type
          <select id="pK" disabled value="x"><option value="x">{user.role === 'hq' ? 'QHomes Program (HQ)' : `Manager's Program (${user.team})`}</option></select>
        </label>
      </div>
      <div className="grid g2">
        <label className="field" htmlFor="pV">Venue<input id="pV" maxLength={120} value={f.v} onChange={set('v')} placeholder={'e.g. ' + (user.branch || 'Branch') + ' office'} /></label>
        <label className="field" htmlFor="pTm">Time (optional)<input id="pTm" maxLength={30} value={f.time} onChange={set('time')} placeholder="e.g. 9:30 am" /></label>
      </div>
      <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>{err}</p>
      <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn primary" id="pOk" disabled={busy} onClick={save}>Add to Takwim</button></div>
    </Modal>
  );
}

export default function TakwimPage() {
  const { user } = useAuth();
  const toast = useToast();
  const { list, error } = usePrograms();
  const [year, setYear] = useState(() => +today().slice(0, 4));
  const [q, setQ] = useState(() => Math.floor(new Date().getMonth() / 3) + 1);
  const [adding, setAdding] = useState(false);
  const [del, setDel] = useState(null);

  if (error) return <div className="card"><h3>Could not open the Takwim</h3><p className="muted">{error.code === 'permission-denied' ? 'No permission. The newest firestore.rules must be published in Firebase.' : error.message}</p></div>;
  if (!list) return <div className="muted" style={{ padding: 24 }}>Loading…</div>;

  const Y = String(year);
  const months = [0, 1, 2].map((i) => (q - 1) * 3 + i);
  return (<>
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <button type="button" className="btn sm" aria-label="Previous year" onClick={() => setYear(year - 1)}>‹</button>
        <b className="num" id="tkYear">{Y}</b>
        <button type="button" className="btn sm" aria-label="Next year" onClick={() => setYear(year + 1)}>›</button>
      </div>
      <div className="tabs" style={{ flex: 1, minWidth: 0 }}>
        {[1, 2, 3, 4].map((i) => <button type="button" key={i} className={'tab ' + (i === q ? 'on' : '')} data-q={i} onClick={() => setQ(i)}>Q{i} · {QN[i - 1]}</button>)}
      </div>
      <button type="button" className="btn" onClick={() => window.print()}>Save Q{q} as PDF</button>
      {canAdd(user) && <button type="button" className="btn gold" id="tkAdd" onClick={() => setAdding(true)}>+ Add program</button>}
    </div>
    <div className="card" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', padding: '14px 18px' }}>
      <b>Every week</b>
      <span><span className="chip info">Monday</span> Full Time Circle · 9:30 am · branch office</span>
      <span><span className="chip warn">Friday</span> Part Time Gathering · 8:30 pm · run by each manager</span>
    </div>
    <div className="grid g3">
      {months.map((m) => {
        const ev = list.filter((p) => p.d && p.d.startsWith(Y) && +p.d.slice(5, 7) - 1 === m && sees(user, p));
        return (
          <div className="card" key={m}>
            <div className="hd"><h3>{MONTHS[m]} {Y}</h3><span className="chip navy num">{ev.length}</span></div>
            <ul className="list-reset">
              {ev.map((p) => (
                <li className="tk" key={p.id}>
                  <div className="tkd num"><b>{+p.d.slice(8)}</b><span>{DOW[new Date(p.d + 'T00:00:00').getDay()]}</span></div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b style={{ fontWeight: 600 }}>{p.t}</b>
                    <div className="small muted">{p.time ? p.time + ' · ' : ''}{p.v}{p.k === 'Manager' && p.team && user.role === 'hq' ? ' · ' + p.team : ''}</div>
                  </div>
                  <span className={'chip ' + (KCHIP[p.k] || 'navy')}>{KNAME[p.k] || p.k}</span>
                  {canDelete(user, p) && <button type="button" className="btn sm ghost" data-tkdel={p.id} aria-label={'Delete ' + p.t} onClick={() => setDel(p)}>✕</button>}
                </li>
              ))}
              {!ev.length && <li className="small muted">No programs yet.</li>}
            </ul>
          </div>
        );
      })}
    </div>
    <p className="small muted" style={{ margin: 0 }}>QHomes Programs are set by HQ. Manager&apos;s Programs are added by each manager and show only to their team.</p>

    <AddModal open={adding} onClose={() => setAdding(false)} year={year} user={user}
      onAdded={(t, d) => { setAdding(false); setQ(Math.floor((+d.slice(5, 7) - 1) / 3) + 1); toast(t + ' added. ' + (user.role === 'hq' ? 'Agents can see it now.' : 'Your team can see it now.')); }} />
    <Modal open={!!del} onClose={() => setDel(null)} label="Delete program">
      <h3>Delete {del ? del.t : ''}?</h3>
      <p className="small muted" style={{ margin: 0 }}>It disappears from everyone&apos;s Takwim.</p>
      <div className="row"><button type="button" className="btn" data-close>Cancel</button>
        <button type="button" className="btn danger" id="tkDelOk" onClick={async () => {
          try { await deleteProgram(del); toast('Program deleted.'); } catch (e) { toast('Could not delete: ' + e.message); }
          setDel(null);
        }}>Delete</button></div>
    </Modal>
  </>);
}
