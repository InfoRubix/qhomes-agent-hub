'use client';
// Agent dashboard: own KPIs, listings chart, attendance heatmap, challenge progress, branch ranking,
// next steps, recent leads and my co-broke listings.
import Link from 'next/link';
import { useEffect } from 'react';
import Icon from '@/components/Icon';
import { useToast } from '@/components/Toast';
import { useListings } from '@/lib/listings';
import { useMyLeads } from '@/lib/leads';
import { useMyCobroke } from '@/lib/cobroke';
import { useDirectory } from '@/lib/profile';
import { useAcademy, useProgress, academyPercent, isDone, recOf } from '@/lib/academy';
import { usePrograms } from '@/lib/takwim';
import { fmtDate, relDay, today } from '@/lib/dates';
import { ACADEMY_DAYS, academyIdleDays } from '@/lib/reminders';
import { boardFor, hasPoint, liveFor, runAutoPoints, useChallenges, useMySubs, usePoints } from '@/lib/challenges';
import { attStats, upcoming, useEvents, useMyAttendance } from '@/lib/attendance';
import { seenNudge, useMyNudges } from '@/lib/team';
import { HC, barCfg, buckets, delta, inR, pctTxt, perTxt, prevOf, series } from '@/lib/dash';
import Header, { usePeriod } from './Header';
import { Board, ChartBox, Empty, GoLink, Heatmap, Kpi, Panel, ProgRow } from './parts';

// My attendance marks, with held Monday circles I have no record for counted as absent.
export function marksOf(email, recs, events, joined) {
  const out = recs.filter((x) => x.who === email).map((x) => ({ d: x.d, t: x.t, m: x.m, k: x.k }));
  (events || []).filter((e) => e.k === 'Monday' && e.d <= today() && (!joined || e.d >= joined)).forEach((e) => {
    if (!recs.some((x) => x.who === email && x.ev === e.id)) out.push({ d: e.d, t: e.t, m: 'A', k: 'Monday' });
  });
  return out;
}

export default function AgentDash({ user }) {
  const toast = useToast();
  const [r, period, setPeriod] = usePeriod();
  const { listings, loading } = useListings();
  const leads = useMyLeads(user.email);
  const cob = useMyCobroke(user.email);
  const people = useDirectory();
  const { lessons, loading: aLoading } = useAcademy();
  const progress = useProgress(user.email);
  const { list: programs } = usePrograms();
  const chs = useChallenges();
  const points = usePoints();
  const subs = useMySubs(user.email);
  const att = useMyAttendance(user.email);
  const events = useEvents();
  const nudges = useMyNudges(user.email);

  const liveKey = (chs || []).filter((c) => c.status === 'Live').map((c) => c.id).join(',');
  useEffect(() => {
    if (!liveKey) return;
    runAutoPoints(user).then((n) => { if (n) toast(`+${n} challenge points for tasks you have done.`); }).catch(() => {});
  }, [liveKey, user, toast]);

  if (loading || !leads || cob.loading || !people || aLoading || !progress || !programs || !chs || !points || !subs || !att || !events || !nudges) {
    return <div className="card"><p className="muted" style={{ margin: 0 }}>Loading your dashboard…</p></div>;
  }
  const p = prevOf(r), per = perTxt(r);
  const mine = listings.filter((l) => l.agent === user.email);
  const act = mine.filter((l) => l.status === 'Active'), bs = mine.filter((l) => l.status === 'Booked' || l.status === 'Sold'), pen = mine.filter((l) => l.status === 'Pending approval'); // older listings only
  const L = mine.filter((l) => inR(l.date, r)), Lp = mine.filter((l) => inR(l.date, p));
  const ld = leads.filter((l) => inR(l.d, r)), ldp = leads.filter((l) => inR(l.d, p));
  const myPts = points.filter((x) => x.a === user.email);
  const pts = myPts.filter((x) => inR(x.d, r)).reduce((s, x) => s + (x.p || 0), 0), ptsp = myPts.filter((x) => inR(x.d, p)).reduce((s, x) => s + (x.p || 0), 0);
  const bd = boardFor(user.branch, people, points, chs), pos = bd.findIndex((x) => x.email === user.email) + 1;
  const all = marksOf(user.email, att, events);
  const marks = all.filter((x) => inR(x.d, r)), at = attStats(marks), atp = attStats(all.filter((x) => inR(x.d, p)));
  const done = lessons.filter((l) => isDone(l, recOf(progress, l))).length, tot = lessons.length;
  const b = buckets(r);
  const lives = liveFor(chs, user);
  const up = upcoming(programs, user, att);
  const ne = up.find((e) => !e.done);
  const np = programs.filter((x) => x.d >= today() && (x.k !== 'Manager' || !x.team || x.team === user.team))[0];
  const cur = lessons.find((l) => l.id === progress.current && !isDone(l, recOf(progress, l))) || lessons.find((l) => !isDone(l, recOf(progress, l)));
  const curRec = cur && recOf(progress, cur);
  const weekAgo = Date.now() - 7 * 864e5;
  const waiting = cob.incoming.filter((x) => x.kind === 'open' && (x.at || 0) >= weekAgo); // new co-agents on my listings this week
  const unseen = nudges.filter((n) => !n.seen);
  const cobOn = [...cob.incoming, ...cob.outgoing].filter((x) => x.state === 'approved').sort((a, b) => (b.at || 0) - (a.at || 0));

  const notes = [];
  waiting.forEach((x) => notes.push({ t: `${x.fromName} is now your co-agent on ${x.listing} (split ${100 - x.share} / ${x.share})`, href: '/listings' }));
  lives.filter((c) => c.must && (c.tasks || []).some((t, ti) => !hasPoint(points, c.id, ti, user.email))).forEach((c) => notes.push({ t: `Mandatory challenge: ${c.name}, ends ${fmtDate(c.end)}`, href: '/challenges' }));
  if (pen.length) notes.push({ t: `${pen.length} older listing${pen.length > 1 ? 's are' : ' is'} not live yet. Open ${pen.length > 1 ? 'them' : 'it'} and save to make ${pen.length > 1 ? 'them' : 'it'} live.`, href: '/listings' });
  subs.filter((s) => s.state === 'rejected').forEach((s) => notes.push({ t: `HQ rejected your proof for "${s.t}". Resubmit it.`, href: '/challenges' }));
  const openNow = up.find((e) => !e.done && e.open);
  if (openNow) notes.push({ t: `Check in for ${openNow.t}, ${openNow.dl}`, href: '/attendance' });
  const acIdle = tot ? academyIdleDays(user, progress) : null;
  if (acIdle != null) notes.push({ t: `You have not watched an Academy lesson for ${acIdle} days`, href: '/academy' });
  unseen.forEach((n) => notes.push({ t: `Reminder from ${n.fromName}: ${n.msg}`, href: '/dashboard' }));

  return (
    <>
      {unseen.map((n) => (
        <div key={n.id} className="card" style={{ display: 'flex', gap: 12, alignItems: 'center', borderColor: 'var(--warn)' }} data-nudge={n.id}>
          <span className="ki warn" aria-hidden="true" style={{ width: 22, height: 22, display: 'block' }}><Icon name="bell" /></span>
          <span style={{ flex: 1 }}><b>Reminder from {n.fromName}</b><div className="small">{n.msg}</div></span>
          <button type="button" className="btn sm" onClick={() => seenNudge(n).catch(() => {})}>Got it</button>
        </div>
      ))}
      {acIdle != null && (
        <div className="card" id="acRemind" style={{ display: 'flex', gap: 12, alignItems: 'center', borderColor: 'var(--warn)', flexWrap: 'wrap' }}>
          <span className="ki warn" aria-hidden="true" style={{ width: 22, height: 22, display: 'block' }}><Icon name="play" /></span>
          <span style={{ flex: 1, minWidth: 200 }}><b>Time for the Academy</b><div className="small">You have not watched a lesson for {acIdle} days. Agents are asked to keep learning at least every {ACADEMY_DAYS} days.</div></span>
          <GoLink cls="btn sm primary" href="/academy">{cur ? 'Continue: ' + cur.t : 'Open the Academy'}</GoLink>
        </div>
      )}
      <Header first={user.first} roleLbl={['Agent', user.team, user.branch && user.branch + ' office'].filter(Boolean).join(' · ')} notes={notes} period={period} setPeriod={setPeriod}
        note="Your own figures. The ranking compares you with agents in your office." />
      <div className="kpis" id="kpis">
        <Kpi id="kList" href="/listings" icon="list" title="Total listings" value={L.length} sub={`Added ${per}`} delta={delta(L.length, Lp.length)} />
        <Kpi href="/listings" icon="checkc" tone="good" title="Active listings" now value={act.length} sub={`${act.filter((l) => l.cob).length} open for co-broke`} />
        <Kpi href="/listings" icon="flag" tone="info" title="Booked & sold" now value={bs.length} sub={bs.length ? `${bs.filter((l) => l.status === 'Booked').length} booked · ${bs.filter((l) => l.status === 'Sold').length} sold` : 'None booked or sold yet'} />
        <Kpi id="kLeads" href="/qhomeprop" icon="chat" tone="info" title="Total leads" value={ld.length} sub={ld.length ? `${ld.filter((l) => l.s === 'WhatsApp').length} via WhatsApp` : `No leads ${per}`} delta={delta(ld.length, ldp.length)} />
        <Kpi id="kPts" href="/challenges" icon="star" tone="gold" title="Challenge points" value={pts} sub={`Earned ${per}`} delta={delta(pts, ptsp)} />
        <Kpi id="kRank" href="/challenges" icon="trophy" tone="gold" title="Current ranking" now value={pos ? '#' + pos : '—'} sub={pos ? `of ${bd.length} in ${user.branch} office · live challenge` : 'Not in a live challenge'} />
        <Kpi id="kAtt" href="/attendance" icon="calcheck" tone="good" title="Attendance rate" value={pctTxt(at.rate)} sub={at.total ? `${at.P + at.L} of ${at.P + at.L + at.A} sessions attended${at.E ? ` · ${at.E} excused` : ''}` : `No sessions ${per}`} delta={at.rate == null ? null : delta(at.rate, atp.rate, true)} />
        <Kpi id="kAc" href="/academy" icon="grad" title="Academy progress" now value={tot ? academyPercent(lessons, progress) + '%' : '—'} sub={tot ? `${done} of ${tot} lessons done` : "HQ hasn't added lessons yet"} />
      </div>
      <div className="agrid">
        <div className="acol">
          <Panel title="Monthly listing performance" sub={`Listings you added, by ${b.gran} · ${r.label}`} extra={<GoLink href="/listings">My listings</GoLink>}>
            {L.length ? <ChartBox id="cA1" cfg={barCfg(b.map((x) => x.label), [{ label: 'Listings added', data: series(b, L.map((l) => l.date)), backgroundColor: HC.navy }])} h={190} label={`Bar chart: listings you added per ${b.gran}`} /> : <Empty msg={`You didn't add any listings ${per}.`} />}
          </Panel>
          <Panel title="Attendance performance" sub={`Your sessions ${per} · ${at.total ? `${pctTxt(at.rate)} attended` : 'no sessions'}`} extra={<GoLink href="/attendance">Events &amp; attendance</GoLink>}>
            {marks.length ? <Heatmap recs={marks} r={r} /> : <Empty msg={`No attendance sessions ${per}.`} />}
          </Panel>
          <div className="card"><div className="hd"><h3>Your next steps</h3></div>
            <ul className="list-reset actlist">
              {cur && <li><span className="ki" aria-hidden="true"><Icon name="play" /></span><span className="tname"><b>{curRec && curRec.prog >= 90 && cur.quiz ? 'Take the quiz' : curRec && curRec.prog ? 'Continue' : 'Start'}: {cur.t}</b><div className="small muted">{curRec && curRec.prog ? curRec.prog + '% watched' : 'Video Academy'}</div></span><Link className="btn sm gold" href="/academy">{curRec && curRec.prog ? 'Resume' : 'Start'}</Link></li>}
              {ne && <li><span className="ki good" aria-hidden="true"><Icon name="pin" /></span><span className="tname"><b>Check in: {ne.t}</b><div className="small muted">{ne.dl}{ne.time ? ' · ' + ne.time : ''} · {ne.v}</div></span><Link className="btn sm primary" href="/attendance">{ne.open ? 'Check in' : 'View'}</Link></li>}
              {np && <li><span className="ki gold" aria-hidden="true"><Icon name="cal" /></span><span className="tname"><b>Upcoming programme: {np.t}</b><div className="small muted">{fmtDate(np.d)} · {np.v}</div></span><Link className="btn sm" href="/takwim">Takwim</Link></li>}
              {!cur && !ne && !np && <li className="small muted">Nothing to do right now. New lessons, events and programmes show up here.</li>}
            </ul>
          </div>
        </div>
        <div className="acol">
          <Panel title="Challenge progress" sub="Live challenges · tasks you have completed" extra={<GoLink href="/challenges">Open challenges</GoLink>} id="pCh">
            {lives.length ? lives.map((c) => <ProgRow key={c.id} name={c.name} must={c.must} done={(c.tasks || []).filter((t, ti) => hasPoint(points, c.id, ti, user.email)).length} total={(c.tasks || []).length}
              extra={`${myPts.filter((x) => x.c === c.id).reduce((s, x) => s + (x.p || 0), 0)} points earned · ends ${fmtDate(c.end)}`} />) : <Empty msg="There is no live challenge for you right now." />}
          </Panel>
          <Panel title="Personal ranking" sub={`Live challenge points · ${user.branch ? user.branch + ' office' : 'no office'}`} extra={<GoLink href="/challenges">Full leaderboard</GoLink>}>
            <Board rows={bd.map((x) => ({ key: x.email, name: x.name, sub: x.team, v: x.pts }))} hi={user.email} n={5} unit="pts" tag="You" />
          </Panel>
          <div className="card"><div className="hd"><h3>Recent leads</h3><GoLink href="/qhomeprop">All my leads</GoLink></div>
            <ul className="list-reset">{leads.length ? [...leads].sort((a, b2) => (a.d < b2.d ? 1 : a.d > b2.d ? -1 : 0)).slice(0, 3).map((l) => <li key={l.id} className="task"><div className="tname">{l.l}<div className="small muted">{l.s}</div></div><span className="small muted">{relDay(l.d)}</span></li>) : <li className="small muted">No leads yet.</li>}</ul>
          </div>
        </div>
      </div>
      <div className="card" id="cobBox"><div className="hd"><h3>My co-broke {cobOn.length > 0 && <span className="tpill num">{cobOn.length}</span>}</h3><GoLink href="/listings">Open for co-broke</GoLink></div>
        {cobOn.length ? <ul className="list-reset">{cobOn.slice(0, 5).map((x) => <li key={x.id} className="task"><span className="tname"><b>{x.listing}</b><div className="small muted">{x.owner === user.email ? `Co-agent: ${x.fromName} · split ${100 - x.share} / ${x.share} (you / them)` : `Listed by ${x.ownerName} · ${x.share}% to you`}</div></span></li>)}</ul>
          : <p className="muted" style={{ margin: 0 }}>No co-broke yet. Accept a listing that is open for co-broke, or open one of yours.</p>}
      </div>
    </>
  );
}
