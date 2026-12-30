'use client';
// /admin/teams: HQ sets up branches and teams. A team's leader is whoever has the Team leader role in it.
import { useState } from 'react';
import { useToast } from '@/components/Toast';
import { saveGrades, saveOrg, useOrg, useUsers } from '@/lib/org';
import { gradesOf } from '@/lib/listings';

// Listing grades. Not confirmed by the client yet, so HQ can change the options here.
function Grades({ org, toast }) {
  const list = gradesOf(org);
  const [n, setN] = useState('');
  const save = async (next, msg) => {
    try { await saveGrades(next); toast(msg); } catch (e) { toast(e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message); }
  };
  const add = () => {
    const g = clean(n).slice(0, 20);
    if (!g) { toast('Type the grade first, e.g. A.'); return; }
    if (has(list, g)) { toast('That grade is already there.'); return; }
    setN(''); save([...list, g], 'Grade ' + g + ' added.');
  };
  return (
    <div className="card" id="gradeBox">
      <div className="hd"><h3>Listing grades</h3><span className="chip warn">To confirm with QHomes</span></div>
      <p className="small muted" style={{ marginTop: 0 }}>Agents pick one of these when adding a listing, and listings can be filtered by grade.</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} id="gradeList">
        {list.map((g) => (
          <span key={g} className="chip navy" data-gr={g} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>Grade {g}
            {list.length > 1 && <button type="button" aria-label={'Remove grade ' + g} data-grdel={g} style={{ border: 0, background: 'none', cursor: 'pointer', color: 'inherit', padding: 0 }} onClick={() => save(list.filter((x) => x !== g), 'Grade ' + g + ' removed. Listings that had it keep it.')}>✕</button>}
          </span>
        ))}
      </div>
      <div className="accform" style={{ gridTemplateColumns: 'minmax(0,1fr) auto', marginTop: 12 }}>
        <label className="field" htmlFor="grN">New grade<input id="grN" maxLength={20} value={n} onChange={(e) => setN(e.target.value)} placeholder="e.g. D or Premium" /></label>
        <button type="button" className="btn primary" id="grAdd" onClick={add}>Add grade</button>
      </div>
    </div>
  );
}

const clean = (s) => s.trim().replace(/\s+/g, ' ');
const has = (arr, n) => arr.some((x) => x.toLowerCase() === n.toLowerCase());

export default function TeamsPage() {
  const toast = useToast();
  const org = useOrg();
  const { list: users } = useUsers();
  const [br, setBr] = useState('');
  const [tm, setTm] = useState('');
  const [tmB, setTmB] = useState('');
  if (!org || !users) return <div className="muted" style={{ padding: 24 }}>Loading…</div>;

  const save = async (next, msg) => {
    try { await saveOrg(next); toast(msg); } catch (e) { toast(e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message); }
  };
  const members = (t) => users.filter((u) => u.team === t && u.role !== 'hq' && u.status !== 'Inactive');
  const branchOfNewTeam = tmB || org.branches[0] || '';
  const addBranch = () => {
    const n = clean(br);
    if (!n) { toast('Type the branch name first.'); return; }
    if (has(org.branches, n)) { toast('That branch is already there.'); return; }
    setBr(''); save({ ...org, branches: [...org.branches, n] }, n + ' branch added.');
  };
  const addTeam = () => {
    const n = clean(tm);
    if (!branchOfNewTeam) { toast('Add a branch first.'); return; }
    if (!n) { toast('Type the team name first.'); return; }
    if (has(org.teams.map((t) => t.name), n)) { toast('There is already a team with that name.'); return; }
    setTm(''); save({ ...org, teams: [...org.teams, { name: n, branch: branchOfNewTeam }] }, n + ' added to ' + branchOfNewTeam + '.');
  };

  return (<>
    <div className="split even">
      <div className="card">
        <div className="hd"><h3>Branches</h3><span className="chip navy num">{org.branches.length}</span></div>
        <ul className="list-reset" id="brList">
          {org.branches.map((b) => {
            const n = org.teams.filter((t) => t.branch === b).length;
            return (
              <li className="task" key={b}>
                <span className="tname"><b style={{ fontWeight: 600 }}>{b}</b><div className="small muted">{n} team{n === 1 ? '' : 's'}</div></span>
                {!n && <button type="button" className="btn sm dangerline" data-brdel={b} onClick={() => save({ ...org, branches: org.branches.filter((x) => x !== b) }, 'Branch removed.')}>Remove</button>}
              </li>
            );
          })}
          {!org.branches.length && <li className="small muted">No branches yet. Add your first one below.</li>}
        </ul>
        <div className="accform" style={{ gridTemplateColumns: 'minmax(0,1fr) auto', marginTop: 12 }}>
          <label className="field" htmlFor="brN">New branch<input id="brN" maxLength={40} value={br} onChange={(e) => setBr(e.target.value)} placeholder="e.g. Bangi" /></label>
          <button type="button" className="btn primary" id="brAdd" onClick={addBranch}>Add branch</button>
        </div>
      </div>
      <div className="card">
        <div className="hd"><h3>Teams</h3><span className="chip navy num">{org.teams.length}</span></div>
        {org.teams.length ? (
          <div className="tablewrap"><table id="tmList">
            <thead><tr><th>Team</th><th>Branch</th><th>Leader</th><th className="num">Members</th><th /></tr></thead>
            <tbody>{org.teams.map((t) => {
              const m = members(t.name), ld = m.filter((u) => u.role === 'leader').map((u) => u.name);
              return (
                <tr key={t.name}>
                  <td><b>{t.name}</b></td><td>{t.branch}</td>
                  <td className="small">{ld.length ? ld.join(', ') : <span className="chip warn">No leader yet</span>}</td>
                  <td className="num">{m.length}</td>
                  <td style={{ textAlign: 'right' }}>{!m.length && <button type="button" className="btn sm dangerline" data-tmdel={t.name} onClick={() => save({ ...org, teams: org.teams.filter((x) => x.name !== t.name) }, 'Team removed.')}>Remove</button>}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <p className="muted small" style={{ margin: 0 }}>No teams yet.</p>}
        <div className="accform" style={{ gridTemplateColumns: 'minmax(0,1.2fr) minmax(0,1fr) auto', marginTop: 12 }}>
          <label className="field" htmlFor="tmN">New team<input id="tmN" maxLength={40} value={tm} onChange={(e) => setTm(e.target.value)} placeholder="e.g. Team Nur" /></label>
          <label className="field" htmlFor="tmB">Branch
            <select id="tmB" value={branchOfNewTeam} onChange={(e) => setTmB(e.target.value)}>
              {org.branches.length ? org.branches.map((b) => <option key={b}>{b}</option>) : <option value="">Add a branch first</option>}
            </select>
          </label>
          <button type="button" className="btn primary" id="tmAdd" onClick={addTeam}>Add team</button>
        </div>
      </div>
    </div>
    <Grades org={org} toast={toast} />
    <p className="small muted" style={{ margin: 0 }}>Set up branches and teams first, then add people in Agents. A team&apos;s leader is the person you give the Team leader role in that team. Company details are still edited in the old version for now.</p>
  </>);
}
