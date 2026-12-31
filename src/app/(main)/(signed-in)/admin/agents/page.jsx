'use client';
// /admin/agents: HQ decides who can sign in (users/{gmail}), their role and team, and suspends people.
import { useEffect, useState } from 'react';
import Modal from '@/components/Modal';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { fmtDate } from '@/lib/dates';
import { fmtIc, getIc, icOk, saveIc } from '@/lib/profile';
import { ROLES, reactivatePerson, removePerson, roleLabel, savePerson, suspendPerson, useOrg, useUsers } from '@/lib/org';

const failMsg = (e) => (e.code === 'permission-denied' ? 'Not allowed. Only HQ can do this, and the newest firestore.rules must be published.' : e.code || e.message);
const statusOf = (u) => u.status || 'Active';
const STATUS_CHIP = { Active: 'good', Suspended: 'bad', Inactive: 'navy' };

function PersonModal({ person, users, org, me, onClose, toast }) {
  const isNew = person === 'new';
  const u = isNew ? { email: '', name: '', role: 'agent', branch: org.branches[0] || '', team: '' } : person;
  const [f, setF] = useState({ email: u.email, name: u.name || '', role: u.role || 'agent', branch: u.branch || (org.teams.find((t) => t.name === u.team) || {}).branch || org.branches[0] || '', team: u.team || '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  // IC number (private: profiles/{gmail}/private/info). Agents and leaders add it in their own profile; HQ can fix it here.
  const [ic, setIc] = useState('');
  const [ic0, setIc0] = useState('');
  useEffect(() => {
    if (isNew) return;
    getIc(u.email).then((v) => { setIc(v); setIc0(v); }).catch(() => {});
  }, [isNew, u.email]);
  const teams = org.teams.filter((t) => !f.branch || t.branch === f.branch);
  const team = teams.some((t) => t.name === f.team) ? f.team : (teams[0] || {}).name || '';
  const hq = f.role === 'hq';
  const self = !isNew && u.email === me.email;
  const save = async () => {
    const email = f.email.trim().toLowerCase(), name = f.name.trim().replace(/\s+/g, ' ');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErr('Enter a valid Gmail address.'); return; }
    if (!name) { setErr('Enter their full name.'); return; }
    if (!hq && !team) { setErr('Pick a team. Add one in Offices & teams if the office has none.'); return; }
    if ((isNew || email !== u.email) && users.some((x) => x.email === email)) { setErr('This Gmail already has access.'); return; }
    if (users.some((x) => x.email !== u.email && String(x.name).toLowerCase() === name.toLowerCase())) { setErr('Someone already has this name. Add a middle name or initial so the two can be told apart.'); return; }
    if (!hq && ic.trim() && !icOk(ic)) { setErr('The IC number needs 12 digits, e.g. 900101-14-5678.'); return; }
    setBusy(true);
    try {
      if (!hq && ic.trim() && fmtIc(ic) !== ic0) await saveIc(email, ic);
      await savePerson(me, isNew ? null : u, { email, name, role: f.role, branch: f.branch, team });
      toast(isNew ? `${name} can now sign in as ${roleLabel(f.role)}.` : email !== u.email ? `${name} now signs in with ${email}.` : `${name} updated.`);
      onClose();
    } catch (e) { setErr('Could not save: ' + failMsg(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} label={isNew ? 'Add person' : 'Edit person'}>
      <h3>{isNew ? 'Add person' : 'Edit ' + u.name}</h3>
      {self ? <p className="small muted" style={{ margin: 0 }}>{u.email} (you)</p> : (<>
        <label className="field" htmlFor="pE">Gmail address<input id="pE" type="email" autoComplete="off" placeholder="name@gmail.com" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        {!isNew && <p className="small muted" style={{ margin: '-4px 0 0' }}>Fix it here if it was typed wrong. They must sign in with exactly this Gmail.</p>}
      </>)}
      <label className="field" htmlFor="pN">Full name<input id="pN" autoComplete="off" maxLength={60} placeholder="As it should appear on cards and the leaderboard" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label className="field" htmlFor="pR">Role
        <select id="pR" value={f.role} disabled={self} onChange={(e) => setF({ ...f, role: e.target.value })}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </label>
      {!hq && (
        <div className="grid g2">
          <label className="field" htmlFor="pB">Office
            <select id="pB" value={f.branch} onChange={(e) => setF({ ...f, branch: e.target.value, team: '' })}>{org.branches.map((b) => <option key={b}>{b}</option>)}</select>
          </label>
          <label className="field" htmlFor="pT">Team
            <select id="pT" value={team} onChange={(e) => setF({ ...f, team: e.target.value })}>
              {teams.length ? teams.map((t) => <option key={t.name}>{t.name}</option>) : <option value="">No team in this office yet</option>}
            </select>
          </label>
        </div>
      )}
      {!hq && (
        <label className="field" htmlFor="pIc">IC number
          <input id="pIc" value={ic} onChange={(e) => setIc(e.target.value)} onBlur={() => setIc(fmtIc(ic))}
            inputMode="numeric" maxLength={14} placeholder={isNew ? 'Optional. They can add it in their profile' : ic0 ? '' : 'Not added yet'} autoComplete="off" />
          <span className="small muted" style={{ fontWeight: 400 }}>Private: only the person and HQ can see it.</span>
        </label>
      )}
      <p className="small" style={{ color: 'var(--bad)', margin: 0 }} role="alert">{err}</p>
      <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn primary" id="pSave" disabled={busy} onClick={save}>{isNew ? 'Add person' : 'Save changes'}</button></div>
    </Modal>
  );
}

export default function AgentsPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const org = useOrg();
  const { list, error } = useUsers();
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [sus, setSus] = useState(null);
  const [why, setWhy] = useState('');
  const [fStatus, setFStatus] = useState('all');
  const [fRole, setFRole] = useState('all');
  useEffect(() => { if (sus) setWhy(''); }, [sus]);

  if (error) return <div className="card"><h3>Could not load the people list</h3><p className="muted">{failMsg(error)}</p></div>;
  if (!list || !org) return <div className="muted" style={{ padding: 24 }}>Loading…</div>;

  const order = (r) => ROLES.findIndex((x) => x[0] === r);
  let rows = [...list].sort((a, b) => order(b.role) - order(a.role) || String(a.name).localeCompare(String(b.name)));
  if (fStatus !== 'all') rows = rows.filter((u) => statusOf(u) === fStatus);
  if (fRole !== 'all') rows = rows.filter((u) => u.role === fRole);
  const addPerson = () => {
    if (!org.teams.length) { toast('Add an office and a team first, in Offices & teams.'); }
    setEdit('new');
  };
  const run = async (fn, msg) => { try { await fn(); toast(msg); } catch (e) { toast('Could not save: ' + failMsg(e)); } };

  return (<>
    <div className="card">
      <div className="hd"><h3>People who can sign in</h3><button type="button" className="btn gold" id="addPerson" onClick={addPerson}>+ Add person</button></div>
      <p className="small muted" style={{ margin: '0 0 10px' }}>Everyone listed here can tap Continue with Google with that Gmail and lands on their own screen.</p>
      <div className="filters" style={{ marginBottom: 10 }}>
        <select id="agStatus" aria-label="Status" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
          <option value="all">All statuses</option><option value="Active">Active</option><option value="Suspended">Suspended</option>
        </select>
        <select id="agRole" aria-label="Role" value={fRole} onChange={(e) => setFRole(e.target.value)}>
          <option value="all">All roles</option>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <span className="small muted" style={{ alignSelf: 'center' }}>{rows.length} {rows.length === 1 ? 'person' : 'people'}</span>
      </div>
      <div className="tablewrap"><table id="peopleList">
        <thead><tr><th>Name</th><th>Gmail</th><th>Role</th><th>Team</th><th>Status</th><th>Joined</th><th /></tr></thead>
        <tbody>{rows.map((u) => {
          const st = statusOf(u), self = u.email === me.email;
          return (
            <tr key={u.email}>
              <td><b>{u.name}</b></td>
              <td className="small">{u.email}</td>
              <td><span className={'chip ' + (u.role === 'hq' ? 'navy' : u.role === 'leader' ? 'info' : 'good')}>{roleLabel(u.role)}</span></td>
              <td className="small">{u.role === 'hq' ? <span className="muted">All offices</span> : u.team ? u.team + (u.branch ? ' · ' + u.branch : '') : <span className="chip warn">No team yet</span>}</td>
              <td><span className={'chip ' + (STATUS_CHIP[st] || 'navy')}>{st}</span>{st === 'Suspended' && u.susp && u.susp.why ? <div className="small muted">{u.susp.why}</div> : null}</td>
              <td className="small num" style={{ whiteSpace: 'nowrap' }}>{u.joined ? fmtDate(u.joined) : ''}</td>
              <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                {self ? <span className="small muted">You</span> : (<>
                  <button type="button" className="btn sm" data-edit={u.email} onClick={() => setEdit(u)}>Edit</button>{' '}
                  {st === 'Suspended'
                    ? <button type="button" className="btn sm" data-react={u.email} onClick={() => run(() => reactivatePerson(u), u.name + ' can use the Agent Hub again.')}>Reactivate</button>
                    : <button type="button" className="btn sm" data-sus={u.email} onClick={() => setSus(u)}>Suspend</button>}{' '}
                  <button type="button" className="btn sm dangerline" data-del={u.email} onClick={() => setDel(u)}>Remove</button>
                </>)}
              </td>
            </tr>
          );
        })}</tbody>
      </table></div>
    </div>

    {edit && <PersonModal key={edit === 'new' ? 'new' : edit.email} person={edit} users={list} org={org} me={me} onClose={() => setEdit(null)} toast={toast} />}
    <Modal open={!!del} onClose={() => setDel(null)} label="Remove access">
      <h3>Remove sign-in access?</h3>
      <p style={{ margin: 0 }}><b>{del ? del.name : ''}</b> ({del ? del.email : ''}) will no longer be able to sign in.</p>
      <p className="small muted" style={{ margin: 0 }}>Their listings, leads and history stay.</p>
      <div className="row"><button type="button" className="btn" data-close>Cancel</button>
        <button type="button" className="btn danger" id="delOk" onClick={async () => { const u = del; setDel(null); await run(() => removePerson(u), 'Removed ' + u.name + '.'); }}>Remove</button></div>
    </Modal>
    <Modal open={!!sus} onClose={() => setSus(null)} label="Suspend">
      <h3>Suspend {sus ? sus.name : ''}?</h3>
      <p className="small muted" style={{ margin: 0 }}>They can still sign in, but only see a notice with your reason until you reactivate them.</p>
      <label className="field" htmlFor="susWhy">Reason they will see<input id="susWhy" maxLength={200} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="e.g. Please see HQ about your REN renewal" /></label>
      <div className="row"><button type="button" className="btn" data-close>Cancel</button>
        <button type="button" className="btn danger" id="susOk" onClick={async () => { const u = sus; setSus(null); await run(() => suspendPerson(u, why.trim() || 'Please contact HQ.'), u.name + ' is suspended.'); }}>Suspend</button></div>
    </Modal>
  </>);
}
