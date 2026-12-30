'use client';
// The top of every dashboard: greeting, role, notifications bell, period and filters.
import Link from 'next/link';
import { useState } from 'react';
import Icon from '@/components/Icon';
import Modal from '@/components/Modal';
import { today } from '@/lib/dates';
import { RANGES, rangeOf } from '@/lib/dash';

// Keeps the period choice; returns [range, control props].
export function usePeriod() {
  const [p, setP] = useState({ k: 'year', from: '', to: '', err: '' });
  const r = p.k === 'custom' && p.from && p.to ? rangeOf('custom', p.from, p.to) : rangeOf(p.k === 'custom' ? 'month' : p.k);
  return [r, p, setP];
}

export function Fsel({ id, label, value, opts, onChange }) {
  return <label className="fsel" htmlFor={id}><span>{label}</span><select id={id} value={value} onChange={(e) => onChange(e.target.value)}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
}

export default function Header({ first, roleLbl, notes, period, setPeriod, filters, note }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ from: '', to: '' });
  const h = new Date().getHours(), greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const dateStr = new Date().toLocaleDateString('en-MY', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const onRange = (k) => {
    if (k === 'custom' && !period.from) { const m = rangeOf('month'); setDraft({ from: m.from, to: m.to }); setPeriod({ k, from: m.from, to: m.to, err: '' }); return; }
    setPeriod({ ...period, k, err: '' });
  };
  const apply = () => {
    const f = draft.from || period.from, t = draft.to || period.to;
    if (!f || !t) setPeriod({ ...period, err: 'Pick both dates.' });
    else if (f > t) setPeriod({ ...period, err: 'The start date is after the end date.' });
    else setPeriod({ ...period, from: f, to: t, err: '' });
  };
  return (
    <div className="card dhead">
      <div className="dwel"><h2 id="dGreet">{greet}, {first}</h2><div className="small dsub"><span className="chip gold">{roleLbl}</span> {dateStr}</div></div>
      <div className="dctl">
        <button type="button" className="bell" id="dBell" aria-label={`Notifications: ${notes.length} new`} onClick={() => setOpen(true)}><Icon name="bell" />{notes.length > 0 && <span className="bdg num">{notes.length}</span>}</button>
        <Fsel id="fRange" label="Period" value={period.k} opts={RANGES} onChange={onRange} />
        {filters}
      </div>
      {period.k === 'custom' && (
        <div className="dcustom">
          <label className="fsel" htmlFor="fFrom"><span>From</span><input type="date" id="fFrom" value={draft.from || period.from} max={today()} onChange={(e) => setDraft({ ...draft, from: e.target.value })} /></label>
          <label className="fsel" htmlFor="fTo"><span>To</span><input type="date" id="fTo" value={draft.to || period.to} max={today()} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /></label>
          <button type="button" className="btn sm gold" id="fApply" onClick={apply}>Apply</button>
          <span className="small ferr" role="alert">{period.err}</span>
        </div>
      )}
      <p className="fnote">{note}</p>
      <Modal open={open} onClose={() => setOpen(false)} label="Notifications">
        <h3>Notifications</h3>
        {notes.length ? <ul className="list-reset" id="noteList">{notes.map((n, i) => <li key={i} className="task"><span className="tname">{n.t}</span><Link className="btn sm" href={n.href} onClick={() => setOpen(false)}>Open</Link></li>)}</ul>
          : <p className="muted" style={{ margin: 0 }}>You&apos;re all caught up.</p>}
        <div className="row"><button type="button" className="btn" data-close>Close</button></div>
      </Modal>
    </div>
  );
}
