'use client';
// /admin/reminders (HQ): agents inactive for 60 days (with their team leader, to ask why) and agents
// who have not watched an Academy lesson for 30 days. HQ marks a reminder as handled.
// The rules and the numbers are in src/lib/reminders.js.
import { useState } from 'react';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { fmtDate } from '@/lib/dates';
import { ACADEMY_DAYS, ACTIVITY, INACTIVE_DAYS, markHandled, undoHandled, useHqReminders } from '@/lib/reminders';

const TABS = [
  ['inactive', `Inactive ${INACTIVE_DAYS}+ days`],
  ['academy', `No Academy ${ACADEMY_DAYS}+ days`],
  ['handled', 'Handled'],
];
const failMsg = (e) => (e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message);

export default function Page() {
  const { user } = useAuth();
  const toast = useToast();
  const { list, refresh } = useHqReminders(true);
  const [tab, setTab] = useState('inactive');
  const [busy, setBusy] = useState('');
  if (!list) return <div className="card"><p className="muted" style={{ margin: 0 }}>Checking every agent…</p></div>;

  const open = list.filter((r) => !r.handled);
  const n = { inactive: open.filter((r) => r.kind === 'inactive').length, academy: open.filter((r) => r.kind === 'academy').length, handled: list.filter((r) => r.handled).length };
  const rows = tab === 'handled' ? list.filter((r) => r.handled) : open.filter((r) => r.kind === tab);
  const act = async (r, undo) => {
    setBusy(r.id);
    try {
      if (undo) { await undoHandled(r); toast('Moved back to the open reminders.'); } else { await markHandled(user, r); toast(`Marked as handled: ${r.name}.`); }
    } catch (e) { toast(failMsg(e)); }
    setBusy('');
  };
  const lastTxt = (r) => (r.last ? `${fmtDate(r.last)}${r.what ? ' · ' + r.what.toLowerCase() : ''}` : 'Nothing recorded since joining');

  return (
    <>
      <div className="tabs" id="remTabs">
        {TABS.map(([k, label]) => (
          <button type="button" key={k} className={'tab' + (tab === k ? ' on' : '')} data-rtab={k} onClick={() => setTab(k)}>
            {label} <span className="chip navy num" style={{ marginLeft: 4 }} data-rn={k}>{n[k]}</span>
          </button>
        ))}
        <button type="button" className="btn sm ghost" style={{ marginLeft: 'auto' }} id="remRefresh" onClick={() => refresh().then(() => toast('Reminders checked again.'))}>Check again</button>
      </div>
      <div className="card">
        <div className="tablewrap">
          <table id="remTable">
            <thead><tr><th>Agent</th><th>Team leader</th><th>Last activity</th><th>Days</th><th /></tr></thead>
            <tbody>
              {rows.length ? rows.map((r) => (
                <tr key={r.id} data-rem={r.id}>
                  <td><b>{r.name}</b><div className="small muted">{[r.team, r.branch].filter(Boolean).join(' · ') || 'No team'}{tab === 'handled' ? ' · ' + (r.kind === 'inactive' ? 'inactive' : 'Academy') : ''}</div></td>
                  <td>{r.leader || <span className="muted">No leader</span>}</td>
                  <td className="small">{lastTxt(r)}</td>
                  <td className="num"><span className={'chip num ' + (r.kind === 'inactive' ? 'bad' : 'warn')}>{r.days}</span></td>
                  <td style={{ textAlign: 'right' }}>
                    {r.handled
                      ? <><span className="small muted" style={{ marginRight: 8 }}>by {r.handled.byName || r.handled.by}, {fmtDate(r.handled.d)}</span><button type="button" className="btn sm ghost" data-unhandle={r.id} disabled={busy === r.id} onClick={() => act(r, true)}>Undo</button></>
                      : <button type="button" className="btn sm" data-handle={r.id} disabled={busy === r.id} onClick={() => act(r, false)}>Mark handled</button>}
                  </td>
                </tr>
              )) : <tr><td colSpan={5} className="muted">{tab === 'handled' ? 'Nothing handled yet.' : 'No one. Every agent is fine.'}</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="small muted" style={{ margin: '10px 0 0' }}>
          {tab === 'academy'
            ? `Agents who have not watched any Academy lesson for ${ACADEMY_DAYS} days (or since joining). They also see a reminder on their dashboard.`
            : `Active means: ${Object.keys(ACTIVITY).join(', ').toLowerCase()} in the last ${INACTIVE_DAYS} days. Ask the team leader why the agent has been inactive.`}
          {' '}A handled reminder comes back if the agent becomes active and then falls behind again. To be confirmed with QHomes.
        </p>
      </div>
    </>
  );
}
