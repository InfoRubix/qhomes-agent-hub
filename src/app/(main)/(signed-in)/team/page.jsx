'use client';
// /team (team leader): members with listings, leads, points, attendance and Academy; verify tasks
// (scan an agent's QR or tap Verify); Friday gathering QR and taking attendance; who is at risk, with reminders.
import { useEffect, useMemo, useRef, useState } from 'react';
import Modal from '@/components/Modal';
import ScanModal from '@/components/ScanModal';
import VenueQr from '@/components/VenueQr';
import { useToast } from '@/components/Toast';
import ProgramAttendance from '@/components/ProgramAttendance';
import { useAuth } from '@/lib/auth';
import { useOrg } from '@/lib/org';
import { useListings } from '@/lib/listings';
import { useAcademy, academyPercent } from '@/lib/academy';
import { usePrograms } from '@/lib/takwim';
import { PERIODS, inPeriod, periodOf, relDay, today } from '@/lib/dates';
import { usePoints, useTeamVerifs, verifyTask } from '@/lib/challenges';
import { ATT, FRIDAY, attStats, atRisk, nextDow, parseCode, shortDay, takeAttendance, todaysEvents, useEvents, useTeamAttendance } from '@/lib/attendance';
import { sendNudge, useLeadsOf, useProgressOf, useSentNudges, useTeamUsers } from '@/lib/team';

const failMsg = (e) => (e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message);
const statusChip = (s) => <span className={'chip ' + ({ Active: 'good', Onboarding: 'warn', Invited: 'info', Suspended: 'bad', Inactive: 'grey' }[s || 'Active'] || 'navy')}>{s || 'Active'}</span>;
const pctTxt = (r) => (r == null ? '—' : Math.round(r * 100) + '%');

function VerifyModal({ member, pend, me, toast, onClose }) {
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setPick(pend[0] ? pend[0].id : ''); setBusy(false); }, [member]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!member) return null;
  const ok = async () => {
    const v = pend.find((x) => x.id === pick);
    if (!v) return;
    setBusy(true);
    try { await verifyTask(me, v, member); onClose(); toast(`Verified for ${v.aName}. +${v.p} points.`); } catch (e) { toast(failMsg(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} label={'Verify ' + member.name}>
      <h3>Verify {member.name}</h3>
      {pend.length ? <>
        <p className="muted small" style={{ margin: 0 }}>Tick the task you saw them do.</p>
        <div style={{ display: 'grid', gap: 8 }} id="vList">
          {pend.map((v) => <label key={v.id} style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="radio" name="lt" value={v.id} checked={pick === v.id} onChange={() => setPick(v.id)} /> {v.t} <span className="pts num">+{v.p}</span></label>)}
        </div>
        <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn primary" id="okL" disabled={busy} onClick={ok}>Verify</button></div>
      </> : <>
        <p style={{ margin: 0 }}>{member.name.split(' ')[0]} has nothing waiting. Ask them to tap <b>Ask leader to verify</b> on the task in Challenges first.</p>
        <div className="row"><button type="button" className="btn primary" data-close>OK</button></div>
      </>}
    </Modal>
  );
}

function TakeModal({ open, me, members, events, toast, onClose }) {
  const [ei, setEi] = useState(0);
  const [marks, setMarks] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setEi(0); setMarks(Object.fromEntries(members.map((m) => [m.email, 'P']))); setBusy(false); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const e = events[Math.min(ei, events.length - 1)];
  const save = async () => {
    setBusy(true);
    try { await takeAttendance(me, e, marks, members); onClose(); toast('Attendance saved for ' + e.t + '.'); } catch (er) { toast(failMsg(er)); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} size="wide" label="Take attendance">
      <h3>Take attendance</h3>
      <label className="field" htmlFor="taEv">Session<select id="taEv" value={ei} onChange={(x) => setEi(+x.target.value)}>{events.map((x, i) => <option key={x.eid} value={i}>{x.t} · today</option>)}</select></label>
      <div className="tablewrap"><table id="taTable"><thead><tr><th>Agent</th><th>Mark</th></tr></thead><tbody>
        {members.map((m) => (
          <tr key={m.email}><td><b>{m.name}</b></td><td>
            <select aria-label={'Mark for ' + m.name} data-mark={m.email} value={marks[m.email] || 'P'} onChange={(x) => setMarks({ ...marks, [m.email]: x.target.value })}>
              {Object.entries(ATT).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}
            </select></td></tr>
        ))}
      </tbody></table></div>
      <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn primary" id="taSave" disabled={busy || !members.length} onClick={save}>Save attendance</button></div>
    </Modal>
  );
}

function NudgeModal({ to, me, toast, onClose }) {
  const [msg, setMsg] = useState('');
  useEffect(() => { if (to) setMsg(`Hi ${to.m.name.split(' ')[0]}, a quick reminder from ${me.first}: ${to.why.split(',')[0].toLowerCase()}. Let's catch up this week.`); }, [to, me]);
  if (!to) return null;
  return (
    <Modal open onClose={onClose} label={'Remind ' + to.m.name}>
      <h3>Remind {to.m.name}</h3>
      <label className="field" htmlFor="ndMsg">Message (shows on their dashboard)<textarea id="ndMsg" maxLength={300} value={msg} onChange={(e) => setMsg(e.target.value)} /></label>
      <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn primary" id="ndSend" onClick={async () => { try { await sendNudge(me, to.m, msg.trim()); onClose(); toast('Reminder sent to ' + to.m.name.split(' ')[0] + '.'); } catch (e) { toast(failMsg(e)); } }}>Send reminder</button></div>
    </Modal>
  );
}

export default function Page() {
  const { user } = useAuth();
  const toast = useToast();
  const users = useTeamUsers(user.team);
  const members = useMemo(() => (users || []).filter((u) => u.role !== 'hq' && u.email !== user.email), [users, user.email]);
  const emails = useMemo(() => members.map((m) => m.email), [members]);
  const { listings, loading: lLoading } = useListings();
  const leads = useLeadsOf(emails);
  const points = usePoints();
  const att = useTeamAttendance(user.team);
  const events = useEvents();
  const verifs = useTeamVerifs(user.team);
  const progress = useProgressOf(emails);
  const { lessons } = useAcademy();
  const { list: programs } = usePrograms();
  const org = useOrg();
  const sent = useSentNudges(user.email);
  const [f, setF] = useState({ status: 'all', agent: 'all', sort: 'name', period: 'year' });
  const [scan, setScan] = useState(false);
  const [vm, setVm] = useState(null);
  const [gq, setGq] = useState(false);
  const [take, setTake] = useState(false);
  const [nudge, setNudge] = useState(null);
  const hashDone = useRef(false);

  // An agent QR opened with the phone camera: …/team#ag=<gmail>. The team list can arrive in two
  // steps (first what this device already has), so wait a moment before saying "not in your team".
  const [agLink, setAgLink] = useState('');
  useEffect(() => {
    if (hashDone.current || typeof location === 'undefined') return;
    const p = parseCode(location.hash);
    if (!p || p.kind !== 'ag') return;
    hashDone.current = true;
    history.replaceState(null, '', location.pathname);
    setAgLink(p.email);
  });
  useEffect(() => {
    if (!agLink || !users) return undefined;
    const m = members.find((x) => x.email === agLink);
    if (m) { setVm(m); setAgLink(''); return undefined; }
    const t = setTimeout(() => { toast('That agent is not in your team.'); setAgLink(''); }, 4000);
    return () => clearTimeout(t);
  }, [agLink, users, members, toast]);

  if (!user.team) return <div className="card"><h3>No team yet</h3><p className="muted">HQ hasn&apos;t put you in charge of a team. Ask HQ to set your team in Agents.</p></div>;
  if (!users || lLoading || !leads || !points || !att || !events || !verifs || !progress || !programs || !org) return <div className="card"><p className="muted" style={{ margin: 0 }}>Loading…</p></div>;

  const per = periodOf(f.period);
  const acOf = (email) => academyPercent(lessons, progress[email] || {});
  let rows = members.filter((m) => (f.status === 'all' || (f.status === 'active' ? !['Suspended', 'Inactive'].includes(m.status) : ['Suspended', 'Inactive'].includes(m.status))) && (f.agent === 'all' || m.email === f.agent))
    .map((m) => ({
      m,
      listings: listings.filter((l) => l.agent === m.email && inPeriod(l.date, per)).length,
      leads: leads.filter((l) => l.agent === m.email && inPeriod(l.d, per)).length,
      points: points.filter((p) => p.a === m.email && inPeriod(p.d, per)).reduce((s, p) => s + (p.p || 0), 0),
      attendance: attStats(att.filter((a) => a.who === m.email && inPeriod(a.d, per))).rate,
      academy: acOf(m.email),
    }));
  rows = rows.sort((x, y) => (f.sort === 'name' ? x.m.name.localeCompare(y.m.name) : ((y[f.sort] ?? -1) - (x[f.sort] ?? -1)) || x.m.name.localeCompare(y.m.name)));
  const pend = verifs.filter((v) => v.st === 'pending' && emails.includes(v.a) && (f.agent === 'all' || v.a === f.agent));
  const risk = atRisk(members, att, events, org.rules, acOf);
  const fri = { d: today(), t: FRIDAY, k: 'Friday', team: user.team, v: user.team };
  const todayEv = [fri, ...todaysEvents(programs, user).filter((e) => e.k === 'Monday' || (e.k === 'Manager' && e.team === user.team))];
  const setK = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const onScan = (txt) => {
    const p = parseCode(txt);
    if (!p || p.kind !== 'ag') return "That is not an agent's QR. Ask them to open Challenges → Show my QR.";
    const m = members.find((x) => x.email === p.email);
    if (!m) return 'That agent is not in your team.';
    setScan(false); setVm(m); return '';
  };
  const SORTS = [['name', 'Name'], ['listings', 'Listings'], ['leads', 'Leads'], ['points', 'Points'], ['attendance', 'Attendance'], ['academy', 'Academy']];

  return (
    <>
      <div className="card">
        <div className="hd"><h3>Team members</h3><span className="small muted">Listings, leads, points and attendance for: <b>{per.label}</b></span></div>
        <div className="filters" style={{ marginBottom: 10 }}>
          <select id="tmStatus" aria-label="Status" value={f.status} onChange={setK('status')}>{[['all', 'All statuses'], ['active', 'Active'], ['inactive', 'Not active']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <select id="tmAgent" aria-label="Agent" value={f.agent} onChange={setK('agent')}><option value="all">All agents</option>{members.map((m) => <option key={m.email} value={m.email}>{m.name}</option>)}</select>
          <select id="tmSort" aria-label="Sort by" value={f.sort} onChange={setK('sort')}>{SORTS.map(([v, l]) => <option key={v} value={v}>Sort: {l}</option>)}</select>
          <select id="tmPer" aria-label="Period" value={f.period} onChange={setK('period')}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
        <div className="tablewrap"><table id="tmTable"><thead><tr><th>Agent</th><th>Status</th><th>Academy</th><th className="num">Listings</th><th className="num">Leads</th><th className="num">Points</th><th className="num">Attendance</th></tr></thead><tbody>
          {rows.length ? rows.map((x) => (
            <tr key={x.m.email} data-agent={x.m.email}><td><b>{x.m.name}</b><div className="small muted">{x.m.role === 'leader' ? 'Team leader' : 'Agent'}</div></td><td>{statusChip(x.m.status)}</td>
              <td style={{ minWidth: 120 }}><div className="bar"><i style={{ width: x.academy + '%' }} /></div><span className="small muted num">{x.academy}%</span></td>
              <td className="num" data-c="listings">{x.listings}</td><td className="num" data-c="leads">{x.leads}</td><td className="num" data-c="points">{x.points}</td><td className="num" data-c="att">{pctTxt(x.attendance)}</td></tr>
          )) : <tr><td colSpan={7} className="muted">{members.length ? 'No agents match these filters.' : 'No agents in your team yet. HQ adds them in Agents.'}</td></tr>}
        </tbody></table></div>
      </div>

      <div className="card" id="verifyBox">
        <div className="hd"><h3>Verify a task</h3><span className={'chip num ' + (pend.length ? 'warn' : 'good')} id="vN">{pend.length} waiting</span></div>
        <p className="muted small" style={{ marginTop: 0 }}>Agents tap <b>Ask leader to verify</b> on their Challenges page. Scan their QR (Challenges → Show my QR), or tap Verify in the list below once you have checked it with them. Verifying adds the points to their challenge progress and ranking.</p>
        <div className="vbtns">
          <button type="button" className="btn primary" id="leaderScan" onClick={() => setScan(true)}>Scan agent QR</button>
          <span className="vsep" aria-hidden="true" />
          <div className="vgath"><span className="small muted">Friday Part Time Gathering · <b className="num" style={{ color: 'var(--warn)' }}>{shortDay(nextDow(5))} · 8:30 pm</b></span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button type="button" className="btn primary" id="ptQr" onClick={() => setGq(true)}>Show gathering QR</button><button type="button" className="btn" id="ptTake" onClick={() => setTake(true)}>Take attendance</button></div></div>
        </div>
        <ul className="list-reset" style={{ marginTop: 12 }} id="vPend">
          {pend.length ? pend.map((v) => (
            <li key={v.id} className="task"><span className="tname"><b style={{ fontWeight: 600 }}>{v.aName}</b> · {v.t}<div className="small muted">+{v.p} points · asked {relDay(v.d).toLowerCase()}</div></span>
              <button type="button" className="btn sm" data-ver={v.id} onClick={() => setVm(members.find((m) => m.email === v.a))}>Verify</button></li>
          )) : <li className="small muted">Nothing waiting for your scan.</li>}
        </ul>
      </div>

      <div className="card" id="progBox">
        <div className="hd"><h3>Program attendance</h3><span className="small muted">Your team · who came and who did not</span></div>
        <ProgramAttendance events={events} att={att} people={members} team={user.team} />
      </div>
      <div className="card" id="riskBox">
        <div className="hd"><h3>Needs attention</h3><span className={'chip num ' + (risk.length ? 'bad' : 'good')}>{risk.length}</span></div>
        <ul className="list-reset">
          {risk.length ? risk.map((r) => {
            const last = (sent || []).filter((n) => n.to === r.m.email).sort((a, b) => (b.at || 0) - (a.at || 0))[0];
            return (
              <li key={r.m.email} className="task"><span className="tname"><b style={{ fontWeight: 600 }}>{r.m.name}</b><div className="small muted">{r.why}{last ? ` · reminded ${relDay(last.d).toLowerCase()}` : ''}</div></span>
                <button type="button" className="btn sm" data-nudge={r.m.email} onClick={() => setNudge(r)}>Send reminder</button></li>
            );
          }) : <li className="small muted">Everyone is on track.</li>}
        </ul>
      </div>

      <ScanModal open={scan} title="Scan agent QR" hint="Point the camera at the agent's QR (Challenges → Show my QR)." onText={onScan} onClose={() => setScan(false)} />
      <VerifyModal member={vm} pend={vm ? verifs.filter((v) => v.st === 'pending' && v.a === vm.email) : []} me={user} toast={toast} onClose={() => setVm(null)} />
      <Modal open={gq} onClose={() => setGq(false)} size="wide" label="Friday gathering QR">
        {gq && <VenueQr user={user} ev={fri} sub="Today · your team" />}
        <div className="row"><button type="button" className="btn primary" data-close>Close</button></div>
      </Modal>
      <TakeModal open={take} me={user} members={members} events={todayEv} toast={toast} onClose={() => setTake(false)} />
      <NudgeModal to={nudge} me={user} toast={toast} onClose={() => setNudge(null)} />
    </>
  );
}
