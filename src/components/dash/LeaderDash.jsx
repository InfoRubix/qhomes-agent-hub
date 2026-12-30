'use client';
// Team leader dashboard: team KPIs, team performance over time, per-agent performance,
// challenge completion, top agents and what needs the leader's attention.
import { useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { useListings } from '@/lib/listings';
import { useAcademy, academyPercent } from '@/lib/academy';
import { useOrg } from '@/lib/org';
import { useTeamRequests } from '@/lib/requests';
import { fmtDate } from '@/lib/dates';
import { byMust, covers, hasPoint, useChallenges, usePoints, useTeamVerifs } from '@/lib/challenges';
import { attStats, atRisk, useEvents, useTeamAttendance } from '@/lib/attendance';
import { useLeadsOf, useProgressOf, useTeamUsers } from '@/lib/team';
import { METRIC, barCfg, buckets, delta, inR, lineCfg, pctTxt, perTxt, prevOf, seriesV } from '@/lib/dash';
import Header, { Fsel, usePeriod } from './Header';
import { Board, ChartBox, Empty, GoLink, Kpi, Panel, ProgRow, Seg, metricOpts } from './parts';
import { marksOf } from './AgentDash';

const isActive = (m) => !['Suspended', 'Inactive', 'Invited'].includes(m.status || 'Active');

export default function LeaderDash({ user }) {
  const [r, period, setPeriod] = usePeriod();
  const [agent, setAgent] = useState('all');
  const [tp, setTp] = useState('listings');
  const [ia, setIa] = useState('listings');
  const users = useTeamUsers(user.team);
  const team = useMemo(() => (users || []).filter((u) => u.role !== 'hq' && u.email !== user.email), [users, user.email]);
  const emails = useMemo(() => team.map((m) => m.email), [team]);
  const { listings, loading } = useListings();
  const leads = useLeadsOf(emails);
  const points = usePoints();
  const chs = useChallenges();
  const att = useTeamAttendance(user.team);
  const events = useEvents();
  const verifs = useTeamVerifs(user.team);
  const reqs = useTeamRequests(user.team);
  const progress = useProgressOf(emails);
  const { lessons } = useAcademy();
  const org = useOrg();

  if (!user.team) return <div className="card"><h3>No team yet</h3><p className="muted">HQ hasn&apos;t put you in charge of a team. Ask HQ to set your team in Agents.</p></div>;
  if (!users || loading || !leads || !points || !chs || !att || !events || !verifs || !reqs || !progress || !org) return <div className="card"><p className="muted" style={{ margin: 0 }}>Loading your dashboard…</p></div>;

  const sel = agent !== 'all' && team.some((m) => m.email === agent) ? agent : 'all';
  const one = sel !== 'all', sc = one ? team.filter((m) => m.email === sel) : team, inSc = new Set(sc.map((m) => m.email));
  const p = prevOf(r), per = perTxt(r);
  const act = team.filter(isActive), ina = team.filter((m) => !isActive(m));
  const L = listings.filter((l) => inSc.has(l.agent) && inR(l.date, r));
  const ldAll = leads.filter((l) => inSc.has(l.agent));
  const pend = verifs.filter((v) => v.st === 'pending' && inSc.has(v.a));
  const marksAll = sc.flatMap((m) => marksOf(m.email, att, events, m.joined));
  const at = attStats(marksAll.filter((x) => inR(x.d, r))), atp = attStats(marksAll.filter((x) => inR(x.d, p)));
  const items = (emailsIn, m, rr) => {
    if (m === 'listings') return listings.filter((l) => emailsIn.has(l.agent) && inR(l.date, rr)).map((l) => ({ d: l.date, v: 1 }));
    if (m === 'leads') return leads.filter((l) => emailsIn.has(l.agent) && inR(l.d, rr)).map((l) => ({ d: l.d, v: 1 }));
    return points.filter((x) => emailsIn.has(x.a) && inR(x.d, rr)).map((x) => ({ d: x.d, v: x.p || 0 }));
  };
  const total = (e, m) => items(new Set([e]), m, r).reduce((s, i) => s + i.v, 0);
  const b = buckets(r), tpItems = items(inSc, tp, r);
  const indiv = team.map((m) => [m, total(m.email, ia)]).sort((x, y) => y[1] - x[1]);
  const lives = chs.filter((c) => c.status === 'Live' && team.some((m) => covers(c, m))).sort(byMust);
  let cd = 0, ct = 0;
  const chRows = lives.map((c) => {
    const el = sc.filter((m) => isActive(m) && covers(c, m));
    const d = el.reduce((s, m) => s + (c.tasks || []).filter((t, ti) => hasPoint(points, c.id, ti, m.email)).length, 0), t = el.length * (c.tasks || []).length;
    cd += d; ct += t;
    return <ProgRow key={c.id} name={c.name} must={c.must} done={d} total={t} extra={`${el.length} agent${el.length === 1 ? '' : 's'} × ${(c.tasks || []).length} tasks · ends ${fmtDate(c.end)}`} />;
  });
  const top = act.map((m) => ({ key: m.email, name: m.name, sub: m.status === 'Onboarding' ? 'Onboarding' : m.role === 'leader' ? 'Team leader' : 'Agent', v: total(m.email, 'points') })).sort((x, y) => y.v - x.v || x.name.localeCompare(y.name));
  const cards = reqs.filter((x) => x.kind === 'card' && x.status === 'pending').length, baju = reqs.filter((x) => x.kind === 'baju' && x.st === 0).length;
  const risk = atRisk(team, att, events, org.rules, (e) => academyPercent(lessons, progress[e] || {}));
  const brk = ['Inactive', 'Suspended', 'Invited'].map((s) => [ina.filter((m) => m.status === s).length, s.toLowerCase()]).filter((x) => x[0]).map((x) => x.join(' ')).join(' · ');
  const branch = (org.teams.find((t) => t.name === user.team) || {}).branch || user.branch;

  const notes = [];
  if (verifs.filter((v) => v.st === 'pending').length) notes.push({ t: `${verifs.filter((v) => v.st === 'pending').length} task(s) waiting for your verification`, href: '/team' });
  if (cards + baju) notes.push({ t: `${cards + baju} business card or baju request${cards + baju > 1 ? 's' : ''} to approve`, href: '/requests' });
  if (risk.length) notes.push({ t: `${risk.length} agent${risk.length > 1 ? 's are' : ' is'} at risk this week`, href: '/team' });

  return (
    <>
      <Header first={user.first} roleLbl={`Team leader · ${user.team}${branch ? ' · ' + branch + ' branch' : ''}`} notes={notes} period={period} setPeriod={setPeriod}
        filters={<Fsel id="fAgent" label="Agent" value={sel} opts={[['all', 'Entire team'], ...team.map((m) => [m.email, m.name])]} onChange={setAgent} />}
        note="The agent filter changes listings, leads, verifications, attendance and the charts. Member counts always show the whole team." />
      <div className="kpis" id="kpis">
        <Kpi id="kTeam" href="/team" icon="team" title="Total team members" now value={team.length} sub={`People in ${user.team}, not counting you`} />
        <Kpi id="kActive" href="/team" icon="userok" tone="good" title="Active agents" now value={act.length} sub={`${ina.length ? brk : 'No inactive agents'} · ${act.filter((m) => m.status === 'Onboarding').length} still onboarding`} />
        <Kpi id="kVer" href="/team" icon="shield" tone="warn" title="Pending verifications" now value={pend.length} sub={pend.length ? 'Tasks waiting for your scan' : 'Nothing to verify'} />
        <Kpi id="kAtt" href="/team" icon="calcheck" tone="good" title="Team attendance rate" value={pctTxt(at.rate)} sub={at.total ? `${at.P + at.L} of ${at.P + at.L + at.A} check-ins${at.E ? ` · ${at.E} excused` : ''}` : `No sessions ${per}`} delta={at.rate == null ? null : delta(at.rate, atp.rate, true)} />
      </div>
      <div className="charts">
        <Panel cls="span2" title="Team performance" sub={`${METRIC[tp][0]} by ${b.gran} · ${one ? sc[0].name : user.team} · ${r.label}`} extra={<Seg value={tp} opts={metricOpts} onChange={setTp} />}>
          {tpItems.length ? <ChartBox id="cL1" cfg={lineCfg(b.map((x) => x.label), [{ label: METRIC[tp][0], data: seriesV(b, tpItems), borderColor: METRIC[tp][1], backgroundColor: METRIC[tp][1] }])} h={260} label={`Line chart: team ${METRIC[tp][0].toLowerCase()} over time`} /> : <Empty msg={`No ${METRIC[tp][0].toLowerCase()} ${per}.`} />}
        </Panel>
        <Panel title="Individual agent performance" sub={`${METRIC[ia][0]} per agent · ${r.label}${one ? ' · selected agent in gold' : ''}`} extra={<Seg value={ia} opts={metricOpts} onChange={setIa} />}>
          {indiv.some((x) => x[1]) ? <ChartBox id="cL2" cfg={barCfg(indiv.map((x) => x[0].name), [{ label: METRIC[ia][0], data: indiv.map((x) => x[1]), backgroundColor: indiv.map((x) => (x[0].email === sel ? '#e9b52e' : METRIC[ia][1])) }], { horizontal: true })} h={Math.max(220, indiv.length * 30 + 40)} label={`Horizontal bar chart: ${METRIC[ia][0].toLowerCase()} per agent`} /> : <Empty msg={`No ${METRIC[ia][0].toLowerCase()} ${per}.`} />}
        </Panel>
        <Panel title="Challenge completion" sub={`Live challenges · ${one ? sc[0].name : 'active agents in ' + user.team}`} id="pChL">
          {lives.length ? <><div className="bigpct num">{ct ? Math.round(cd / ct * 100) + '%' : '—'}</div><div className="small muted" style={{ marginBottom: 6 }}>{cd} of {ct} assigned tasks completed</div>{chRows}</> : <Empty msg="There is no live challenge for your team right now." />}
        </Panel>
      </div>
      <div className="agrid" style={{ alignItems: 'stretch' }}>
        <div className="card" id="needs"><div className="hd"><h3>Needs your attention</h3><GoLink href="/team">Open my team</GoLink></div>
          <ul className="list-reset actlist">
            <li><span className="ki" aria-hidden="true"><Icon name="idcard" /></span><span className="tname"><b>Business card approvals</b><div className="small muted">{cards ? cards + ' waiting' : 'Nothing waiting'}</div></span><GoLink cls="btn sm" href="/requests">Review</GoLink></li>
            <li><span className="ki gold" aria-hidden="true"><Icon name="idcard" /></span><span className="tname"><b>Baju order approvals</b><div className="small muted">{baju ? baju + ' waiting' : 'Nothing waiting'}</div></span><GoLink cls="btn sm" href="/requests">Review</GoLink></li>
            <li><span className="ki bad" aria-hidden="true"><Icon name="userx" /></span><span className="tname"><b>At-risk agents</b><div className="small muted">{risk.length ? risk.map((x) => x.m.name).join(', ') : 'No one at risk this week'}</div></span><GoLink cls="btn sm" href="/team">Send reminders</GoLink></li>
          </ul>
        </div>
        <Panel title="Top performing agents" sub={`Challenge points earned ${per}`} extra={<GoLink href="/team">View all</GoLink>}>
          <Board rows={top} hi={one ? sel : ''} n={5} unit="pts" tag="Selected" />
        </Panel>
      </div>
      <p className="small muted" style={{ margin: 0 }}>{ldAll.length} lead{ldAll.length === 1 ? '' : 's'} recorded by {one ? sc[0].name : 'your team'} in total.</p>
    </>
  );
}
