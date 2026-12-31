'use client';
// Picking agents by hand for a challenge: search, tick an office or team at once, or single agents.
import { useState } from 'react';
import { scopesFor } from '@/lib/challenges';


// Agents a challenge with this scope can go to (active agents only).
const inScope = (people, scope) => (people || []).filter((u) => u.role === 'agent' && u.status !== 'Suspended' && u.status !== 'Inactive' && scopesFor(u).includes(scope));

// A quick-pick chip: ticks (or unticks) every agent in one team or branch at once.
function GroupChip({ name, members, picked, onChange, kind }) {
  const n = members.filter((e) => picked.includes(e)).length;
  const all = n === members.length, some = n > 0 && !all;
  const flip = () => onChange(all ? picked.filter((e) => !members.includes(e)) : [...new Set([...picked, ...members])]);
  return (
    <label className={'grpchip' + (all ? ' on' : some ? ' part' : '')} {...{ ['data-ag' + kind]: name }}>
      <input type="checkbox" checked={all} ref={(el) => { if (el) el.indeterminate = some; }} onChange={flip} />
      <span>{name}</span><span className="num grpn">{some ? n + '/' : ''}{members.length}</span>
    </label>
  );
}

export default function AgentPicker({ people, scope, picked, onChange }) {
  const [q, setQ] = useState('');
  const pool = inScope(people, scope);
  const groups = (key) => {
    const m = new Map();
    pool.forEach((u) => { const k = (u[key] || '').trim(); if (k) m.set(k, [...(m.get(k) || []), u.email]); });
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  };
  const teams = groups('team'), branches = groups('branch');
  const qq = q.trim().toLowerCase();
  const shown = pool.filter((u) => !qq || (u.name || '').toLowerCase().includes(qq) || u.email.includes(qq) || (u.team || '').toLowerCase().includes(qq) || (u.branch || '').toLowerCase().includes(qq))
    .sort((a, b) => (picked.includes(b.email) ? 1 : 0) - (picked.includes(a.email) ? 1 : 0) || (a.name || '').localeCompare(b.name || ''));
  const flip = (e) => onChange(picked.includes(e) ? picked.filter((x) => x !== e) : [...picked, e]);
  return (
    <div id="cAgents" style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <input id="cAgSearch" className="agsearch" type="search" placeholder="Search agents by name, Gmail, team or office" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search agents" />
        <span className="chip navy num" id="cAgN">{picked.length} picked</span>
        {pool.length > 0 && picked.length < pool.length && <button type="button" className="btn sm ghost" id="cAgAll" onClick={() => onChange([...new Set([...picked, ...pool.map((u) => u.email)])])}>Pick all</button>}
        {picked.length > 0 && <button type="button" className="btn sm ghost" id="cAgClear" onClick={() => onChange([])}>Clear</button>}
      </div>
      {(teams.length > 0 || branches.length > 0) && (
        <div className="grppick">
          {branches.length > 0 && <div className="grprow" id="cAgBranches"><span className="small muted grplbl">Office</span>{branches.map(([k, m]) => <GroupChip key={k} kind="branch" name={k} members={m} picked={picked} onChange={onChange} />)}</div>}
          {teams.length > 0 && <div className="grprow" id="cAgTeams"><span className="small muted grplbl">Team</span>{teams.map(([k, m]) => <GroupChip key={k} kind="team" name={k} members={m} picked={picked} onChange={onChange} />)}</div>}
          <span className="small muted">Tick an office or team to pick all its agents at once. You can still untick single agents below.</span>
        </div>
      )}
      <ul className="list-reset agplist">
        {shown.map((u) => (
          <li key={u.email}><label style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '5px 2px', cursor: 'pointer' }}>
            <input type="checkbox" data-agpick={u.email} checked={picked.includes(u.email)} onChange={() => flip(u.email)} />
            <span style={{ flex: 1 }}><b style={{ fontWeight: 600 }}>{u.name || u.email}</b> <span className="small muted">{[u.team, u.branch].filter(Boolean).join(' · ')}</span></span>
          </label></li>
        ))}
        {!shown.length && <li className="small muted" style={{ gridColumn: '1/-1' }}>{pool.length ? 'No agent matches that search.' : 'No active agents in this scope.'}</li>}
      </ul>
      {picked.some((e) => !pool.some((u) => u.email === e)) && <p className="small" style={{ margin: 0, color: 'var(--warn)' }}>Some picked agents are not in &quot;{scope}&quot; and will not see it. Change the scope or untick them.</p>}
    </div>
  );
}

