'use client';
// /admin/teams: HQ sets up offices and teams (stored as `branches`). Each office has a ⋮ menu (Rename, Remove);
// each team has one too (Edit name and office, Remove).
// A team's leader is whoever has the Team leader role in it.
import { useState } from 'react';
import Modal from '@/components/Modal';
import MoreMenu from '@/components/MoreMenu';
import { useToast } from '@/components/Toast';
import { editTeam, renameOffice, saveGrades, saveOrg, useOrg, useUsers } from '@/lib/org';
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
  const [ren, setRen] = useState(null); // { from, to, err, busy }
  const [del, setDel] = useState(null); // office name to remove
  const [tEd, setTEd] = useState(null); // { from, name, branch, err, busy }
  const [tDel, setTDel] = useState(null); // team name to remove
  if (!org || !users) return <div className="muted" style={{ padding: 24 }}>Loading…</div>;

  const save = async (next, msg) => {
    try { await saveOrg(next); toast(msg); } catch (e) { toast(e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message); }
  };
  const members = (t) => users.filter((u) => u.team === t && u.role !== 'hq' && u.status !== 'Inactive');
  const branchOfNewTeam = tmB || org.branches[0] || '';
  const addBranch = () => {
    const n = clean(br);
    if (!n) { toast('Type the office name first.'); return; }
    if (has(org.branches, n)) { toast('That office is already there.'); return; }
    setBr(''); save({ ...org, branches: [...org.branches, n] }, n + ' office added.');
  };
  const peopleIn = (b) => users.filter((u) => u.branch === b && u.role !== 'hq').length;
  const doRename = async () => {
    const to = clean(ren.to);
    if (!to) { setRen({ ...ren, err: 'Type the new name.' }); return; }
    if (to === ren.from) { setRen(null); return; }
    if (has(org.branches.filter((x) => x !== ren.from), to)) { setRen({ ...ren, err: 'There is already an office with that name.' }); return; }
    setRen({ ...ren, busy: true, err: '' });
    try {
      const r = await renameOffice(org, ren.from, to);
      setRen(null);
      toast(ren.from + ' renamed to ' + to + (r.people ? ' · ' + r.people + ' people updated' : '') + '.');
    } catch (e) {
      setRen({ ...ren, busy: false, err: e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message });
    }
  };
  const doEditTeam = async () => {
    const name = clean(tEd.name), t = org.teams.find((x) => x.name === tEd.from);
    if (!name) { setTEd({ ...tEd, err: 'Type the team name.' }); return; }
    if (has(org.teams.filter((x) => x.name !== tEd.from).map((x) => x.name), name)) { setTEd({ ...tEd, err: 'There is already a team with that name.' }); return; }
    if (t && name === t.name && tEd.branch === t.branch) { setTEd(null); return; }
    setTEd({ ...tEd, busy: true, err: '' });
    try {
      await editTeam(org, tEd.from, { name, branch: tEd.branch });
      setTEd(null);
      toast(name === tEd.from ? name + ' moved to ' + tEd.branch + '.' : tEd.from + ' renamed to ' + name + '.');
    } catch (e) {
      setTEd({ ...tEd, busy: false, err: e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message });
    }
  };
  const addTeam = () => {
    const n = clean(tm);
    if (!branchOfNewTeam) { toast('Add an office first.'); return; }
    if (!n) { toast('Type the team name first.'); return; }
    if (has(org.teams.map((t) => t.name), n)) { toast('There is already a team with that name.'); return; }
    setTm(''); save({ ...org, teams: [...org.teams, { name: n, branch: branchOfNewTeam }] }, n + ' added to ' + branchOfNewTeam + '.');
  };

  return (<>
    <div className="split even">
      <div className="card">
        <div className="hd"><h3>Offices</h3><span className="chip navy num">{org.branches.length}</span></div>
        <ul className="list-reset" id="brList">
          {org.branches.map((b) => {
            const n = org.teams.filter((t) => t.branch === b).length, pc = peopleIn(b);
            return (
              <li className="task" key={b} data-br={b}>
                <span className="tname"><b style={{ fontWeight: 600 }}>{b}</b><div className="small muted">{n} team{n === 1 ? '' : 's'}{pc ? ' · ' + pc + ' people' : ''}</div></span>
                <MoreMenu id={b} label={'More for ' + b} items={[
                  { label: 'Rename', act: 'rename', icon: 'edit', onClick: () => setRen({ from: b, to: b, err: '', busy: false }) },
                  { label: 'Remove', act: 'remove', icon: 'trash', red: true, disabled: !!(n || pc), hint: n ? 'Move or remove its teams first' : 'Move its people to another office first', onClick: () => setDel(b) },
                ]} />
              </li>
            );
          })}
          {!org.branches.length && <li className="small muted">No offices yet. Add your first one below.</li>}
        </ul>
        <div className="accform" style={{ gridTemplateColumns: 'minmax(0,1fr) auto', marginTop: 12 }}>
          <label className="field" htmlFor="brN">New office<input id="brN" maxLength={40} value={br} onChange={(e) => setBr(e.target.value)} placeholder="e.g. Bangi" /></label>
          <button type="button" className="btn primary" id="brAdd" onClick={addBranch}>Add office</button>
        </div>
      </div>
      <div className="card">
        <div className="hd"><h3>Teams</h3><span className="chip navy num">{org.teams.length}</span></div>
        {org.teams.length ? (
          <div className="tablewrap"><table id="tmList">
            <thead><tr><th>Team</th><th>Office</th><th>Leader</th><th className="num">Members</th><th /></tr></thead>
            <tbody>{org.teams.map((t) => {
              const m = members(t.name), ld = m.filter((u) => u.role === 'leader').map((u) => u.name);
              return (
                <tr key={t.name}>
                  <td><b>{t.name}</b></td><td>{t.branch}</td>
                  <td className="small">{ld.length ? ld.join(', ') : <span className="chip warn">No leader yet</span>}</td>
                  <td className="num">{m.length}</td>
                  <td style={{ textAlign: 'right', width: 44 }}>
                    <MoreMenu id={'t:' + t.name} label={'More for ' + t.name} items={[
                      { label: 'Edit', act: 'edit', icon: 'edit', onClick: () => setTEd({ from: t.name, name: t.name, branch: t.branch, err: '', busy: false }) },
                      { label: 'Remove', act: 'remove', icon: 'trash', red: true, disabled: m.length > 0, hint: 'Move its people to another team first', onClick: () => setTDel(t.name) },
                    ]} />
                  </td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <p className="muted small" style={{ margin: 0 }}>No teams yet.</p>}
        <div className="accform" style={{ gridTemplateColumns: 'minmax(0,1.2fr) minmax(0,1fr) auto', marginTop: 12 }}>
          <label className="field" htmlFor="tmN">New team<input id="tmN" maxLength={40} value={tm} onChange={(e) => setTm(e.target.value)} placeholder="e.g. Team Nur" /></label>
          <label className="field" htmlFor="tmB">Office
            <select id="tmB" value={branchOfNewTeam} onChange={(e) => setTmB(e.target.value)}>
              {org.branches.length ? org.branches.map((b) => <option key={b}>{b}</option>) : <option value="">Add an office first</option>}
            </select>
          </label>
          <button type="button" className="btn primary" id="tmAdd" onClick={addTeam}>Add team</button>
        </div>
      </div>
    </div>
    <Grades org={org} toast={toast} />
    <Modal open={!!ren} onClose={() => setRen(null)} label="Rename office">
      {ren && <>
        <h3>Rename office</h3>
        <label className="field" htmlFor="brRen">Office name
          <input id="brRen" maxLength={40} value={ren.to} onChange={(e) => setRen({ ...ren, to: e.target.value, err: '' })}
            onKeyDown={(e) => { if (e.key === 'Enter') doRename(); }} />
        </label>
        <p className="small muted" style={{ margin: 0 }}>Its teams, the people in it and challenges for this office change to the new name too. Old attendance records keep the old name.</p>
        <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>{ren.err}</p>
        <div className="row">
          <button type="button" className="btn" data-close>Cancel</button>
          <button type="button" className="btn primary" id="brRenOk" disabled={ren.busy} onClick={doRename}>{ren.busy ? 'Saving…' : 'Save'}</button>
        </div>
      </>}
    </Modal>
    <Modal open={!!tEd} onClose={() => setTEd(null)} label="Edit team">
      {tEd && <>
        <h3>Edit {tEd.from}</h3>
        <label className="field" htmlFor="tmEdN">Team name
          <input id="tmEdN" maxLength={40} value={tEd.name} onChange={(e) => setTEd({ ...tEd, name: e.target.value, err: '' })} onKeyDown={(e) => { if (e.key === 'Enter') doEditTeam(); }} />
        </label>
        <label className="field" htmlFor="tmEdB">Office
          <select id="tmEdB" value={tEd.branch} onChange={(e) => setTEd({ ...tEd, branch: e.target.value, err: '' })}>{org.branches.map((b) => <option key={b}>{b}</option>)}</select>
        </label>
        <p className="small muted" style={{ margin: 0 }}>The team's people, leader, requests, attendance and challenges follow the change. Moving it to another office moves its people too.</p>
        <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>{tEd.err}</p>
        <div className="row">
          <button type="button" className="btn" data-close>Cancel</button>
          <button type="button" className="btn primary" id="tmEdOk" disabled={tEd.busy} onClick={doEditTeam}>{tEd.busy ? 'Saving…' : 'Save'}</button>
        </div>
      </>}
    </Modal>
    <Modal open={!!tDel} onClose={() => setTDel(null)} label="Remove team">
      {tDel && <>
        <h3>Remove {tDel}?</h3>
        <p className="small muted" style={{ margin: 0 }}>It has no people, so nothing else changes.</p>
        <div className="row">
          <button type="button" className="btn" data-close>Cancel</button>
          <button type="button" className="btn danger" id="tmDelOk" onClick={() => { const n = tDel; setTDel(null); save({ ...org, teams: org.teams.filter((x) => x.name !== n) }, n + ' removed.'); }}>Remove</button>
        </div>
      </>}
    </Modal>
    <Modal open={!!del} onClose={() => setDel(null)} label="Remove office">
      {del && <>
        <h3>Remove {del}?</h3>
        <p className="small muted" style={{ margin: 0 }}>It has no teams or people, so nothing else changes.</p>
        <div className="row">
          <button type="button" className="btn" data-close>Cancel</button>
          <button type="button" className="btn danger" id="brDelOk" onClick={() => { const b = del; setDel(null); save({ ...org, branches: org.branches.filter((x) => x !== b) }, b + ' office removed.'); }}>Remove</button>
        </div>
      </>}
    </Modal>
    <p className="small muted" style={{ margin: 0 }}>Set up offices and teams first, then add people in Agents. A team&apos;s leader is the person you give the Team leader role in that team. Company details are still edited in the old version for now.</p>
  </>);
}
