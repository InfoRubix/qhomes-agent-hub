'use client';
// /admin/attendance (HQ): attendance rules, and each team's attendance this quarter.
import { useEffect, useState } from 'react';
import { useToast } from '@/components/Toast';
import ProgramAttendance from '@/components/ProgramAttendance';
import { saveRules, useOrg, useUsers } from '@/lib/org';
import { fmtDate, today } from '@/lib/dates';
import { RULES0, atRisk, attStats, eidOf, quarterStart, useAllAttendance, useEvents, went } from '@/lib/attendance';

export default function Page() {
  const toast = useToast();
  const org = useOrg();
  const { list: users } = useUsers();
  const att = useAllAttendance();
  const events = useEvents();
  const [r, setR] = useState(null);
  useEffect(() => { if (org && !r) setR({ ...RULES0, ...(org.rules || {}) }); }, [org, r]);
  if (!org || !users || !att || !events || !r) return <div className="card"><p className="muted" style={{ margin: 0 }}>Loading…</p></div>;
  const R = { ...RULES0, ...(org.rules || {}) };
  const t0 = today(), q0 = quarterStart(t0);
  const lastProg = events.filter((e) => e.k === 'QHomes' && e.d <= t0).pop();
  const monQ = events.filter((e) => e.k === 'Monday' && e.d >= q0 && e.d <= t0);
  const rows = org.teams.map((t) => {
    const m = users.filter((u) => u.team === t.name && u.role !== 'hq' && u.status !== 'Suspended' && u.status !== 'Inactive');
    const marks = [];
    monQ.forEach((e) => m.forEach((u) => {
      if (u.joined && e.d < u.joined) return;
      const x = att.find((a) => a.ev === (e.id || eidOf(e)) && a.who === u.email);
      marks.push({ m: x ? x.m : 'A' });
    }));
    const mon = attStats(marks);
    const turn = lastProg && m.length ? Math.round(m.filter((u) => att.some((a) => a.ev === lastProg.id && a.who === u.email && went(a))).length / m.length * 100) : null;
    return { name: t.name, branch: t.branch, n: m.length, mon: mon.rate == null ? null : Math.round(mon.rate * 100), turn, risk: atRisk(m, att, events, R).length };
  });
  const pc = (v, rule) => (v == null ? <span className="chip grey">No sessions</span> : <span className={'chip num ' + (v >= rule ? 'good' : 'bad')}>{v}%</span>);
  const save = async () => {
    const n = (v, max) => Math.max(0, Math.min(max, Math.round(+v || 0)));
    const rules = { turn: n(r.turn, 100), min: n(r.min, 50), mon: n(r.mon, 100) };
    try { await saveRules(rules); setR(rules); toast('Attendance rules saved.'); } catch (e) { toast(e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message); }
  };
  const set = (k) => (e) => setR({ ...r, [k]: e.target.value });
  return (
    <>
      <div className="card">
        <div className="hd"><h3>Attendance rules</h3><span className="chip warn">Draft, to confirm with QHomes</span></div>
        <div className="rulebox">
          <label className="field" htmlFor="ruleTurn">Program turnout (% of group&apos;s current members)<input id="ruleTurn" type="number" min="0" max="100" value={r.turn} onChange={set('turn')} /></label>
          <label className="field" htmlFor="ruleMin">Minimum QHomes Programs a year<input id="ruleMin" type="number" min="0" max="50" value={r.min} onChange={set('min')} /></label>
          <label className="field" htmlFor="ruleMon">Monday circle attendance (%)<input id="ruleMon" type="number" min="0" max="100" value={r.mon} onChange={set('mon')} /></label>
        </div>
        <div style={{ marginTop: 12 }}><button type="button" className="btn primary" id="ruleSave" onClick={save}>Save rules</button></div>
      </div>
      <div className="card">
        <div className="hd"><h3>Teams this quarter</h3><span className="small muted">From {fmtDate(q0)}{lastProg ? ` · last program: ${lastProg.t}, ${fmtDate(lastProg.d)}` : ''}</span></div>
        <div className="tablewrap"><table id="teamAtt"><thead><tr><th>Team</th><th>Active members</th><th>Monday circle</th><th>Last program turnout</th><th>At risk</th></tr></thead><tbody>
          {rows.length ? rows.map((t) => (
            <tr key={t.name}><td><b>{t.name}</b><div className="small muted">{t.branch}</div></td><td className="num">{t.n}</td><td>{pc(t.mon, R.mon)}</td><td>{pc(t.turn, R.turn)}</td><td className="num">{t.risk}</td></tr>
          )) : <tr><td colSpan={5} className="muted">No teams yet. Add them in Branches &amp; teams.</td></tr>}
        </tbody></table></div>
        <p className="small muted" style={{ margin: '10px 0 0' }}>Green meets the rule, red is below it. Late counts as attended; excused sessions are left out. A Monday counts once the session was held (someone checked in, or the venue QR was shown).</p>
      </div>
      <div className="card" id="progBox">
        <div className="hd"><h3>Program attendance</h3><span className="small muted">Filter by team leader and venue</span></div>
        <ProgramAttendance events={events} att={att} people={users} leaders={users.filter((u) => u.role === 'leader').map((u) => ({ email: u.email, name: u.name || u.email, team: u.team || '' })).sort((a, b) => a.name.localeCompare(b.name))} />
      </div>
    </>
  );
}
