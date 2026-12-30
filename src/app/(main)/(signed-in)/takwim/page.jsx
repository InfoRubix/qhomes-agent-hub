'use client';
// /takwim: QHomes Programs (HQ) and Manager's Programs (each team leader, own team only), by quarter.
import { useState } from 'react';
import Modal from '@/components/Modal';
import { useToast } from '@/components/Toast';
import { useMyAttendance } from '@/lib/attendance';
import { useAuth } from '@/lib/auth';
import { MONTHS, today } from '@/lib/dates';
import { DOW, KCHIP, KNAME, MAX_VENUES, addProgram, canAdd, canDelete, deleteProgram, sees, usePrograms } from '@/lib/takwim';

const QN = ['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec'];

function AddModal({ open, onClose, year, user, onAdded }) {
  const [f, setF] = useState({ t: '', d: '', vs: [''], time: '' });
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
      await addProgram(user, { t, d, vs: f.vs, time: f.time.trim() });
      onAdded(t, d);
      setF({ t: '', d: '', vs: [''], time: '' }); setErr('');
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
      <label className="field" htmlFor="pTm">Time (optional)<input id="pTm" maxLength={30} value={f.time} onChange={set('time')} placeholder="e.g. 9:30 am" /></label>
      <div className="field">Venue{f.vs.length > 1 ? 's (each gets its own check-in QR)' : ''}
        <div id="pVs" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {f.vs.map((v, i) => (
            <div key={i} style={{ display: 'flex', gap: 8 }}>
              <input id={i ? undefined : 'pV'} className="pv" style={{ flex: 1, minWidth: 0 }} maxLength={120} value={v} aria-label={'Venue ' + (i + 1)}
                onChange={(e) => setF({ ...f, vs: f.vs.map((x, j) => (j === i ? e.target.value : x)) })} placeholder={i ? 'e.g. Kajang office' : 'e.g. ' + (user.branch || 'Branch') + ' office'} />
              {f.vs.length > 1 && <button type="button" className="btn sm ghost" aria-label={'Remove venue ' + (i + 1)} onClick={() => setF({ ...f, vs: f.vs.filter((x, j) => j !== i) })}>✕</button>}
            </div>
          ))}
        </div>
        {f.vs.length < MAX_VENUES && <button type="button" className="btn sm" id="pVAdd" style={{ alignSelf: 'flex-start' }} onClick={() => setF({ ...f, vs: [...f.vs, ''] })}>+ Add another venue</button>}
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
  const [only, setOnly] = useState('all'); // 'all' | 'mine'
  const att = useMyAttendance(user.role === 'hq' ? null : user.email);

  if (error) return <div className="card"><h3>Could not open the Takwim</h3><p className="muted">{error.code === 'permission-denied' ? 'No permission. The newest firestore.rules must be published in Firebase.' : error.message}</p></div>;
  if (!list) return <div className="muted" style={{ padding: 24 }}>Loading…</div>;

  const Y = String(year);
  // "My programs": for HQ, the programs I added; for a leader or agent, my team's Manager's
  // Programs plus every program I checked in to (present or late).
  const went = new Set((att || []).filter((a) => a.m === 'P' || a.m === 'L').map((a) => String(a.ev || '').split('_p_')[1]).filter(Boolean));
  const isMine = (p) => (user.role === 'hq' ? p.by === user.email : (p.k === 'Manager' && p.team === user.team) || went.has(p.id) || p.by === user.email);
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
      <div className="tabs" id="tkOnly" role="group" aria-label="Which programs">
        {[['all', 'All programs'], ['mine', 'My programs']].map(([k, n]) => <button type="button" key={k} className={'tab ' + (only === k ? 'on' : '')} data-only={k} aria-pressed={only === k} onClick={() => setOnly(k)}>{n}</button>)}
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
        const ev = list.filter((p) => p.d && p.d.startsWith(Y) && +p.d.slice(5, 7) - 1 === m && sees(user, p) && (only === 'all' || isMine(p)));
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
              {!ev.length && <li className="small muted">{only === 'mine' ? 'None of your programs this month.' : 'No programs yet.'}</li>}
            </ul>
          </div>
        );
      })}
    </div>
    <p className="small muted" style={{ margin: 0 }}>{only === 'mine' && (user.role === 'hq' ? 'My programs: the programs you added. ' : 'My programs: your team\'s Manager\'s Programs and the programs you checked in to. ')}QHomes Programs are set by HQ. Manager&apos;s Programs are added by each manager and show only to their team.</p>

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
