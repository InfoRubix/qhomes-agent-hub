'use client';
// HQ dashboard: company KPIs and nine charts, filtered by branch, team and agent.
import { useMemo, useState } from 'react';
import { useListings, usePendingListings } from '@/lib/listings';
import { useAllLeads } from '@/lib/leads';
import { usePendingBios } from '@/lib/profile';
import { useAcademy, academyPercent } from '@/lib/academy';
import { useOrg, useUsers } from '@/lib/org';
import { covers, useChallenges, usePendingSubs, usePoints } from '@/lib/challenges';
import { attStats, useAllAttendance, useEvents } from '@/lib/attendance';
import { useAllProgress } from '@/lib/team';
import { ACADEMY_DAYS, INACTIVE_DAYS, openReminders, useHqReminders } from '@/lib/reminders';
import { ATTC, CATS, HC, METRIC, barCfg, buckets, catOf, delta, inR, lineCfg, pctTxt, perTxt, prevOf, series } from '@/lib/dash';
import Header, { Fsel, usePeriod } from './Header';
import { ChartBox, Donut, Empty, GoLink, Kpi, Panel, Seg, metricOpts } from './parts';
import { marksOf } from './AgentDash';

const isActive = (m) => !['Suspended', 'Inactive', 'Invited'].includes(m.status || 'Active');

export default function HQDash() {
  const [r, period, setPeriod] = usePeriod();
  const [f, setF] = useState({ branch: 'all', team: 'all', agent: 'all' });
  const [ht, setHt] = useState('listings');
  const [lg, setLg] = useState('month');
  const { list: rem } = useHqReminders(true);
  const { list: users } = useUsers();
  const { listings, loading } = useListings();
  const pendL = usePendingListings();
  const bios = usePendingBios();
  const leads = useAllLeads();
  const att = useAllAttendance();
  const events = useEvents();
  const prog = useAllProgress();
  const { lessons } = useAcademy();
  const org = useOrg();
  const chs = useChallenges();
  const points = usePoints();
  const subs = usePendingSubs();
  const people = useMemo(() => (users || []).filter((u) => u.role !== 'hq'), [users]);

  if (!users || loading || !pendL || !bios || !leads || !att || !events || !prog || !org || !chs || !points || !subs) return <div className="card"><p className="muted" style={{ margin: 0 }}>Loading the company dashboard…</p></div>;

  // filters (a team outside the branch, or an agent outside both, falls back to all)
  const branchOf = (t) => (org.teams.find((x) => x.name === t) || {}).branch || '';
  const sc = { ...f };
  if (sc.branch !== 'all' && sc.team !== 'all' && branchOf(sc.team) !== sc.branch) sc.team = 'all';
  if (sc.agent !== 'all') { const a = people.find((x) => x.email === sc.agent); if (!a || (sc.branch !== 'all' && a.branch !== sc.branch) || (sc.team !== 'all' && a.team !== sc.team)) sc.agent = 'all'; }
  const all = people.filter((a) => (sc.branch === 'all' || a.branch === sc.branch) && (sc.team === 'all' || a.team === sc.team) && (sc.agent === 'all' || a.email === sc.agent));
  const names = new Set(all.map((a) => a.email));
  const lbl = sc.agent !== 'all' ? (all[0] || {}).name : sc.team !== 'all' ? sc.team : sc.branch !== 'all' ? sc.branch + ' branch' : 'Whole company';
  const p = prevOf(r), per = perTxt(r);
  const act = all.filter(isActive), leaders = all.filter((a) => a.role === 'leader'), joined = all.filter((a) => inR(a.joined, r));
  const ld = leads.filter((l) => names.has(l.agent) && inR(l.d, r)), ldp = leads.filter((l) => names.has(l.agent) && inR(l.d, p));
  const L = listings.filter((l) => names.has(l.agent) && inR(l.date, r));
  const apprL = pendL.filter((l) => names.has(l.agent)).length, apprB = bios.filter((b) => names.has(b.id)).length, appr = apprL + apprB;
  const marksAll = all.flatMap((a) => marksOf(a.email, att, events, a.joined));
  const at = attStats(marksAll.filter((x) => inR(x.d, r))), atp = attStats(marksAll.filter((x) => inR(x.d, p)));
  const acOf = (e) => academyPercent(lessons, prog[e] || {});
  const pool = all.filter((a) => a.status !== 'Invited'), comp = pool.filter((a) => lessons.length && acOf(a.email) >= 100);
  const avg = pool.length ? Math.round(pool.reduce((s, a) => s + acOf(a.email), 0) / pool.length) : 0;
  const nTeams = new Set(all.map((a) => a.team).filter(Boolean)).size;

  const b = buckets(r);
  const teams = org.teams.filter((t) => (sc.branch === 'all' || t.branch === sc.branch) && (sc.team === 'all' || t.name === sc.team));
  const hiTeam = sc.agent !== 'all' ? (all[0] || {}).team : '';
  const inTeam = (t) => new Set(people.filter((a) => a.team === t.name).map((a) => a.email));
  const metricTotal = (set, m) => (m === 'listings' ? listings.filter((l) => set.has(l.agent) && inR(l.date, r)).length
    : m === 'leads' ? leads.filter((l) => set.has(l.agent) && inR(l.d, r)).length
      : points.filter((x) => set.has(x.a) && inR(x.d, r)).reduce((s, x) => s + (x.p || 0), 0));
  const teamVals = teams.map((t) => metricTotal(inTeam(t), ht));
  const stS = [['Active', act.length, HC.good], ['Inactive', all.filter((a) => a.status === 'Inactive' || a.status === 'Invited').length, HC.grey], ['Suspended', all.filter((a) => a.status === 'Suspended').length, HC.bad]];
  const lgB = buckets(r, lg), lgP = buckets(p, lg);
  const cur = series(lgB, ld.map((l) => l.d)), prv = series(lgP, ldp.map((l) => l.d)).slice(0, lgB.length);
  const attT = teams.map((t) => { const s = inTeam(t); return attStats(people.filter((a) => s.has(a.email) && (sc.agent === 'all' || a.email === sc.agent)).flatMap((a) => marksOf(a.email, att, events, a.joined)).filter((x) => inR(x.d, r))); });
  const acT = teams.map((t) => { const m = people.filter((a) => a.team === t.name && a.status !== 'Invited'); return [m.length && lessons.length ? Math.round(m.filter((a) => acOf(a.email) >= 100).length / m.length * 100) : 0, m.length ? Math.round(m.reduce((s, a) => s + acOf(a.email), 0) / m.length) : 0]; });
  const live = chs.filter((c) => c.status === 'Live');
  const elig = act.filter((a) => live.some((c) => covers(c, a)));
  const part = elig.filter((a) => points.some((x) => x.a === a.email && live.some((c) => c.id === x.c && covers(c, a))));

  const notes = [];
  if (appr) notes.push({ t: `${appr} item${appr > 1 ? 's' : ''} waiting for approval`, href: '/admin/approvals' });
  const remOpen = openReminders(rem), remIn = remOpen.filter((x) => x.kind === 'inactive').length, remAc = remOpen.filter((x) => x.kind === 'academy').length;
  if (remIn) notes.push({ t: `${remIn} agent${remIn > 1 ? 's' : ''} inactive for ${INACTIVE_DAYS}+ days`, href: '/admin/reminders' });
  if (remAc) notes.push({ t: `${remAc} agent${remAc > 1 ? 's have' : ' has'} not watched the Academy for ${ACADEMY_DAYS}+ days`, href: '/admin/reminders' });
  if (subs.length) notes.push({ t: `${subs.length} challenge proof${subs.length > 1 ? 's' : ''} to review`, href: '/admin/challenges' });
  const noTeam = people.filter((a) => !a.team).length;
  if (noTeam) notes.push({ t: `${noTeam} person${noTeam > 1 ? 's have' : ' has'} no team yet`, href: '/admin/agents' });

  const tmOpts = [['all', 'All teams'], ...org.teams.filter((t) => sc.branch === 'all' || t.branch === sc.branch).map((t) => [t.name, t.name])];
  const agOpts = [['all', 'All agents'], ...people.filter((a) => (sc.branch === 'all' || a.branch === sc.branch) && (sc.team === 'all' || a.team === sc.team)).sort((x, y) => String(x.name).localeCompare(String(y.name))).map((a) => [a.email, a.name])];
  const filters = <>
    <Fsel id="fBranch" label="Branch" value={sc.branch} opts={[['all', 'All branches'], ...org.branches.map((x) => [x, x])]} onChange={(v) => setF({ ...f, branch: v })} />
    <Fsel id="fTeam" label="Team" value={sc.team} opts={tmOpts} onChange={(v) => setF({ ...f, team: v })} />
    <Fsel id="fAgent" label="Agent" value={sc.agent} opts={agOpts} onChange={(v) => setF({ ...f, agent: v })} />
  </>;

  return (
    <>
      <Header first="HQ team" roleLbl={'HQ admin · ' + lbl} notes={notes} period={period} setPeriod={setPeriod} filters={filters}
        note="Branch, team and agent filters change every card and chart. Team comparison charts show all teams in the selected branch." />
      {remOpen.length > 0 && (
        <div className="card" id="hqRemind" style={{ display: 'flex', gap: 12, alignItems: 'center', borderColor: 'var(--warn)', flexWrap: 'wrap' }}>
          <span style={{ flex: 1, minWidth: 220 }}><b>Reminders</b><div className="small">{[remIn && `${remIn} inactive for ${INACTIVE_DAYS}+ days (ask their team leader why)`, remAc && `${remAc} not watching the Academy for ${ACADEMY_DAYS}+ days`].filter(Boolean).join(' · ')}</div></span>
          <GoLink cls="btn sm primary" href="/admin/reminders">Open reminders</GoLink>
        </div>
      )}
      <div className="kpis k3" id="kpis">
        <Kpi id="kAll" href="/admin/agents" icon="team" title="Total registered agents" now value={all.length} sub={joined.length ? `${joined.length} joined ${per}` : `No new agents ${per}`} />
        <Kpi id="kAct" href="/admin/agents" icon="userok" tone="good" title="Active agents" now value={act.length} sub={all.length ? `${Math.round(act.length / all.length * 100)}% of registered · ${act.filter((a) => a.status === 'Onboarding').length} onboarding` : 'No agents in this filter'} />
        <Kpi id="kLead" href="/admin/agents" icon="badge" title="Total team leaders" now value={leaders.length} sub={`${nTeams} team${nTeams === 1 ? '' : 's'} in this view`} />
        <Kpi id="kAppr" href="/admin/approvals" icon="clock" tone="warn" title="Pending approvals" now value={appr} sub={appr ? `${apprL} listing${apprL === 1 ? '' : 's'} · ${apprB} other` : 'All caught up'} />
        <Kpi id="kAtt" href="/admin/attendance" icon="calcheck" tone="good" title="Overall attendance" value={pctTxt(at.rate)} sub={at.total ? `${at.P + at.L} of ${at.P + at.L + at.A} check-ins · excused not counted` : `No sessions ${per}`} delta={at.rate == null ? null : delta(at.rate, atp.rate, true)} />
        <Kpi id="kAc" href="/admin/academy" icon="grad" title="Academy completion" now value={pool.length && lessons.length ? Math.round(comp.length / pool.length * 100) + '%' : '—'} sub={pool.length ? `${comp.length} of ${pool.length} agents finished · average ${avg}%` : 'No agents in this filter'} />
      </div>
      <div className="charts">
        <Panel title="Agent growth" sub={`New agent registrations by ${b.gran} · ${lbl} · ${r.label}`}>
          {joined.length ? <ChartBox id="cH1" cfg={lineCfg(b.map((x) => x.label), [{ label: 'New agents', data: series(b, joined.map((a) => a.joined)), borderColor: HC.navy, backgroundColor: HC.navy }])} h={250} label="Line chart: new agents over time" /> : <Empty msg={`No new agents joined ${per}.`} />}
        </Panel>
        <Panel title="Company listing performance" sub={`Listings added by ${b.gran} · ${lbl} · ${r.label}`}>
          {L.length ? <ChartBox id="cH2" cfg={barCfg(b.map((x) => x.label), [{ label: 'Listings added', data: series(b, L.map((l) => l.date)), backgroundColor: HC.navy }])} h={250} label="Bar chart: listings added over time" /> : <Empty msg={`No listings added ${per}.`} />}
        </Panel>
        <Panel title="Property categories" sub={`Listings added ${per} · ${lbl}`}>
          <Donut id="cH3" items={CATS.map(([c, col]) => [c, L.filter((l) => catOf(l.type) === c).length, col])} label="Doughnut chart: property categories" center="listings" />
        </Panel>
        <Panel title="Agent status" sub={`Registered agents now · ${lbl}`}>
          <Donut id="cH5" items={stS} label="Doughnut chart: agent status" center="agents" />
        </Panel>
        <Panel title="Team performance" sub={`${METRIC[ht][0]} per team · ${r.label}${hiTeam ? ' · ' + lbl + "'s team highlighted" : ''}`} extra={<Seg value={ht} opts={metricOpts} onChange={setHt} />}>
          {teamVals.some((v) => v) ? <ChartBox id="cH4" cfg={barCfg(teams.map((t) => t.name), [{ label: METRIC[ht][0], data: teamVals, backgroundColor: teams.map((t) => (hiTeam && t.name !== hiTeam ? METRIC[ht][1] + '66' : METRIC[ht][1])) }], { horizontal: true })} h={Math.max(200, teams.length * 44 + 40)} label="Horizontal bar chart: team performance" /> : <Empty msg={`No ${METRIC[ht][0].toLowerCase()} ${per}.`} />}
        </Panel>
        <Panel title="Lead generation" sub={`Incoming enquiries by ${lg} · ${lbl} · ${r.label} vs the period before`} extra={<Seg value={lg} opts={[['month', 'Monthly'], ['week', 'Weekly']]} onChange={setLg} />}>
          {cur.some((v) => v) || prv.some((v) => v) ? <ChartBox id="cH6" cfg={lineCfg(lgB.map((x) => x.label), [{ label: r.label, data: cur, borderColor: HC.info, backgroundColor: HC.info }, { label: 'Previous period', data: prv, borderColor: HC.grey, backgroundColor: HC.grey, borderDash: [5, 4] }])} h={250} label="Line chart: leads over time compared with the previous period" /> : <Empty msg={`No leads ${per} or in the period before.`} />}
        </Panel>
        <Panel title="Attendance analysis" sub={`Check-ins per team ${per}`}>
          {attT.some((a) => a.total) ? <ChartBox id="cH7" cfg={barCfg(teams.map((t) => t.name), Object.entries(ATTC).map(([k, s]) => ({ label: s[0], data: attT.map((a) => a[k]), backgroundColor: s[1] })), { stacked: true })} h={260} label="Stacked bar chart: attendance per team" /> : <Empty msg={`No attendance sessions ${per}.`} />}
        </Panel>
        <Panel title="Academy performance" sub="Onboarding track per team, now">
          {teams.length ? <ChartBox id="cH8" cfg={barCfg(teams.map((t) => t.name), [{ label: 'Finished the track', data: acT.map((x) => x[0]), backgroundColor: HC.good }, { label: 'Average progress', data: acT.map((x) => x[1]), backgroundColor: HC.info }], { pct: true, max: 100 })} h={260} label="Bar chart: academy completion per team" /> : <Empty msg="No teams in this filter." />}
        </Panel>
        <Panel title="Challenge participation" sub={`Active agents in live challenges · ${lbl}`} extra={<GoLink href="/admin/challenges">Challenges</GoLink>}>
          {elig.length ? <Donut id="cH9" items={[['Participating', part.length, HC.good], ['Not participating', elig.length - part.length, HC.grey]]} label="Doughnut chart: challenge participation" center={[Math.round(part.length / elig.length * 100) + '%', 'taking part']} /> : <Empty msg="There is no live challenge for these agents." />}
        </Panel>
      </div>
    </>
  );
}
