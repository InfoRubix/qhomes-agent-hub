'use client';
// One program's attendance: who came (and at which venue) and who did not.
// HQ: everyone, filtered by team leader and venue. Team leader: their own team only.
//   events: events list · att: attendance records (a leader only has their team's) · people: users
//   leaders: [{ email, name, team }] (HQ only) · team: the leader's team (leader only)
import { useMemo, useState } from 'react';
import { fmtDate, today } from '@/lib/dates';
import { ATT, eventVenues } from '@/lib/attendance';
import { KNAME } from '@/lib/takwim';

const expected = (u, ev) => u.role === 'agent' && u.status !== 'Suspended' && u.status !== 'Inactive'
  && (!u.joined || u.joined <= ev.d) && (!ev.team || u.team === ev.team);

export default function ProgramAttendance({ events, att, people, leaders, team }) {
  const past = useMemo(() => (events || []).filter((e) => e.d <= today()).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0)), [events]);
  const [eid, setEid] = useState('');
  const [lead, setLead] = useState('all');
  const [venue, setVenue] = useState('all');
  const ev = past.find((e) => e.id === eid) || past[0];
  if (!ev) return <p className="muted small" style={{ margin: 0 }}>No program has been held yet.</p>;
  const venues = eventVenues(ev).filter(Boolean);
  const leadTeam = lead === 'all' ? null : ((leaders || []).find((l) => l.email === lead) || {}).team || '-';
  const inScope = (u) => (team ? u.team === team : !leadTeam || u.team === leadTeam);
  const recs = (att || []).filter((a) => a.ev === ev.id);
  const rows = (people || []).filter((u) => expected(u, ev) && inScope(u)).map((u) => {
    const r = recs.find((a) => a.who === u.email);
    const ldr = (leaders || []).find((l) => l.team === u.team);
    return { u, r, m: r ? r.m : '', vn: r ? r.vn || (venues.length === 1 ? venues[0] : '') : '', vi: r ? r.vi || 0 : -1, leadName: (r && r.leadName) || (ldr && ldr.name) || '' };
  });
  // People who checked in but are not on the expected list (e.g. another team at a QHomes program).
  recs.filter((a) => !rows.some((x) => x.u.email === a.who) && (team ? a.wteam === team : !leadTeam || a.wteam === leadTeam))
    .forEach((a) => rows.push({ u: { email: a.who, name: a.whoName, team: a.wteam }, r: a, m: a.m, vn: a.vn || '', vi: a.vi || 0, leadName: a.leadName || '' }));
  const shown = venue === 'all' ? rows : rows.filter((x) => (x.m === 'P' || x.m === 'L') && x.vi === +venue);
  shown.sort((a, b) => (b.m === 'P' || b.m === 'L' ? 1 : 0) - (a.m === 'P' || a.m === 'L' ? 1 : 0) || (a.u.name || '').localeCompare(b.u.name || ''));
  const came = rows.filter((x) => x.m === 'P' || x.m === 'L').length;
  const chip = (x) => (x.m ? <span className={'chip ' + ATT[x.m][1]}>{ATT[x.m][0]}</span> : <span className="chip bad">Did not check in</span>);

  return (
    <div id="progAtt" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label className="field" htmlFor="paEv" style={{ flex: '2 1 220px' }}>Program
          <select id="paEv" value={ev.id} onChange={(e) => { setEid(e.target.value); setVenue('all'); }}>
            {past.map((e) => <option key={e.id} value={e.id}>{fmtDate(e.d)} · {e.t}{e.team ? ' · ' + e.team : ''}</option>)}
          </select></label>
        {leaders && <label className="field" htmlFor="paLead" style={{ flex: '1 1 160px' }}>Team leader
          <select id="paLead" value={lead} onChange={(e) => setLead(e.target.value)}>
            <option value="all">All leaders</option>
            {leaders.map((l) => <option key={l.email} value={l.email}>{l.name}{l.team ? ' · ' + l.team : ''}</option>)}
          </select></label>}
        {venues.length > 1 && <label className="field" htmlFor="paVenue" style={{ flex: '1 1 160px' }}>Venue
          <select id="paVenue" value={venue} onChange={(e) => setVenue(e.target.value)}>
            <option value="all">All venues</option>
            {venues.map((n, i) => <option key={i} value={i}>{n}</option>)}
          </select></label>}
      </div>
      <div className="small"><span className="chip navy">{KNAME[ev.k] || ev.k}</span> <b className="num" id="paCame">{came} of {rows.length}</b> came{ev.v ? <span className="muted"> · {ev.v}</span> : null}</div>
      <div className="tablewrap"><table id="paTable"><thead><tr><th>Agent</th>{!team && <th>Team leader</th>}<th>Venue</th><th>Attendance</th></tr></thead><tbody>
        {shown.length ? shown.map((x) => (
          <tr key={x.u.email} data-pa={x.u.email}>
            <td><b>{x.u.name || x.u.email}</b><div className="small muted">{x.u.team || 'No team'}</div></td>
            {!team && <td>{x.leadName || <span className="muted">No leader</span>}</td>}
            <td className="small">{x.m === 'P' || x.m === 'L' ? x.vn || '—' : '—'}</td>
            <td>{chip(x)}{x.r && x.r.how ? <div className="small muted">{x.r.how}</div> : null}</td>
          </tr>
        )) : <tr><td colSpan={team ? 3 : 4} className="muted">Nobody in this view.</td></tr>}
      </tbody></table></div>
    </div>
  );
}
