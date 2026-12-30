'use client';
// /admin/leads: every agent's leads, by period and team, with the top agents.
import { useEffect, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { PERIODS, inPeriod, periodOf, relDay } from '@/lib/dates';
import { LEAD_CH, leadSt, sourceChip, useAllLeads } from '@/lib/leads';

export default function AdminLeadsPage() {
  const leads = useAllLeads();
  const [period, setPeriod] = useState('month');
  const [team, setTeam] = useState('all');
  const [people, setPeople] = useState({});
  useEffect(() => {
    getDocs(collection(db, 'users')).then((s) => setPeople(Object.fromEntries(s.docs.map((d) => [d.id, d.data()])))).catch(() => {});
  }, []);
  const teams = [...new Set(Object.values(people).map((u) => u.team).filter(Boolean))].sort();
  const r = periodOf(period);
  const rows = (leads || []).filter((l) => inPeriod(l.d, r) && (team === 'all' || (people[l.agent] || {}).team === team));
  const by = {};
  rows.forEach((l) => { by[l.agent] = (by[l.agent] || 0) + 1; });
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const max = top.length ? top[0][1] : 1;
  const nameOf = (e) => (people[e] && people[e].name) || (rows.find((l) => l.agent === e) || {}).agentName || e;

  return (
    <>
      <div className="filters">
        <select id="ldRange" aria-label="Period" value={period} onChange={(e) => setPeriod(e.target.value)}>
          {PERIODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <select id="ldTeam" aria-label="Team" value={team} onChange={(e) => setTeam(e.target.value)}>
          <option value="all">All teams</option>{teams.map((t) => <option key={t}>{t}</option>)}
        </select>
      </div>
      <div className="split">
        <div className="card">
          <div className="hd"><h3>Leads</h3><span className="chip info num">{rows.length} · {r.label}</span></div>
          {leads === null ? <p className="muted" style={{ margin: 0 }}>Loading…</p> : rows.length ? (
            <>
              <div className="tablewrap"><table>
                <thead><tr><th>Date</th><th>Agent</th><th>Source</th><th>About</th><th>Status</th></tr></thead>
                <tbody>
                  {rows.slice(0, 50).map((l) => (
                    <tr key={l.id}>
                      <td className="num" style={{ whiteSpace: 'nowrap' }}>{relDay(l.d)}</td>
                      <td><b>{nameOf(l.agent)}</b><div className="small muted">{(people[l.agent] || {}).team || ''}</div></td>
                      <td><span className={'chip ' + sourceChip(l.s)}>{l.s}</span></td>
                      <td className="small">{l.l}</td>
                      <td><span className={'chip ' + LEAD_CH[leadSt(l)]}>{leadSt(l)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
              {rows.length > 50 && <p className="small muted" style={{ margin: '8px 0 0' }}>Showing the latest 50 of {rows.length}.</p>}
            </>
          ) : <p className="muted" style={{ margin: 0 }}>No leads {r.key === 'all' ? 'yet' : r.label.toLowerCase()}.</p>}
        </div>
        <div className="card">
          <div className="hd"><h3>Top agents by leads</h3><span className="small muted">{r.label}</span></div>
          {top.map(([e, c]) => (
            <div style={{ margin: '10px 0' }} key={e}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }} className="small"><b>{nameOf(e)}</b><span className="num">{c} lead{c === 1 ? '' : 's'}</span></div>
              <div className="bar"><i style={{ width: (c / max) * 100 + '%' }} /></div>
            </div>
          ))}
          {!top.length && <p className="muted small">No leads yet.</p>}
        </div>
      </div>
    </>
  );
}
