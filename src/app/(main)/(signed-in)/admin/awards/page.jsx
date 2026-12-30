'use client';
/* eslint-disable @next/next/no-img-element */
// /admin/awards (HQ): rank agents for the yearly awards from a sales CSV or the deals in the hub,
// optionally only those who met the attendance minimum; top 10 tables and posters for the top 3.
import { useState } from 'react';
import { useToast } from '@/components/Toast';
import { useOrg, useUsers } from '@/lib/org';
import { today } from '@/lib/dates';
import { downloadBlob } from '@/lib/qr';
import { RULES0, useAllAttendance, useEvents, went } from '@/lib/attendance';
import { awardsFromCsv, awardsFromDeals, clearAward, posterPng, salesNum, saveAward, useAllDeals, useAward } from '@/lib/awards';

const failMsg = (e) => (e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message);
const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const PLACES = ['1ST', '2ND', '3RD'];
const initials = (n) => String(n).split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

function Poster({ cat, r, place, yr }) {
  return (
    <div className="poster"><img className="pl" src="/brand/logo-mark.png" alt="" />
      <div className="pk">{place} · TOP {cat.toUpperCase()} AGENT {yr}</div>
      <div className="pa">{initials(r.n)}</div><div className="pn">{r.n}</div>
      <div className="pf">{[r.team, r.sales, r.vol].filter(Boolean).join(' · ')}</div>
      <div className="pf" style={{ color: 'var(--gold)', fontWeight: 600 }}>#STRONGERTOGETHER</div>
    </div>
  );
}

export default function Page() {
  const toast = useToast();
  const [yr, setYr] = useState(today().slice(0, 4));
  const award = useAward(yr);
  const deals = useAllDeals();
  const { list: users } = useUsers();
  const att = useAllAttendance();
  const events = useEvents();
  const org = useOrg();
  const [elig, setElig] = useState(true);
  const [err, setErr] = useState('');
  if (award === undefined || !deals || !users || !att || !events || !org) return <div className="card"><p className="muted" style={{ margin: 0 }}>Loading…</p></div>;
  const R = { ...RULES0, ...(org.rules || {}) };
  const byName = (n) => users.find((u) => String(u.name || '').toLowerCase() === String(n).toLowerCase());
  const metMin = (n, y) => {
    const u = byName(n);
    if (!u) return false;
    const held = events.filter((e) => e.k === 'QHomes' && e.d.startsWith(y)).map((e) => e.id);
    return att.filter((a) => a.who === u.email && held.includes(a.ev) && went(a)).length >= R.min;
  };
  const dealN = deals.filter((d) => String(d.d || '').startsWith(yr) && d.cat !== 'Rental').length;
  const store = async (rec) => { try { await saveAward(yr, { ...rec, elig }); setErr(''); toast('Awards ranked for ' + yr + '.'); } catch (e) { setErr(failMsg(e)); } };

  if (!award) {
    const onFile = (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => { const r = awardsFromCsv(String(rd.result)); if (r.err) { setErr(r.err); return; } store({ file: f.name, rows: r.rows, bad: r.bad }); };
      rd.readAsText(f);
    };
    return (
      <div className="card">
        <div className="hd"><h3>Yearly awards {yr}</h3></div>
        <p className="muted" style={{ marginTop: 0 }}>Upload the year&apos;s sales figures as a CSV file (save the Excel sheet as CSV first). Columns: <b>Name, Category, Sales, Volume</b>. Category is <i>subsale</i> or <i>project</i>. Agents are ranked in each category and QHomes posters are made for the top 3.</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label className="field" htmlFor="awYear">Year<input id="awYear" type="number" min="2020" max="2100" value={yr} onChange={(e) => setYr(String(e.target.value).slice(0, 4))} style={{ width: 110 }} /></label>
          <label className="field" htmlFor="awFile">Sales file (CSV)<input type="file" id="awFile" accept=".csv,text/csv" onChange={onFile} /></label>
        </div>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, marginTop: 12 }}><input type="checkbox" id="awElig" checked={elig} onChange={(e) => setElig(e.target.checked)} /> Only agents who met the yearly attendance minimum ({R.min} QHomes programs)</label>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 14, paddingTop: 12, borderTop: '1px dashed var(--line)' }}>
          <button type="button" className="btn" id="awDeals" onClick={() => { const rows = awardsFromDeals(deals, yr); if (!rows.length) { setErr('No subsale or project deals recorded for ' + yr + ' yet.'); return; } store({ file: 'deals recorded in the hub', rows, bad: [] }); }}>Rank from deals recorded in the hub</button>
          <span className="small muted">{dealN} subsale/project deal{dealN === 1 ? '' : 's'} recorded for {yr}. Agents record them in Listings → My deals.</span>
        </div>
        <p className="small" id="awErr" style={{ margin: '8px 0 0', color: 'var(--bad)' }}>{err}</p>
      </div>
    );
  }

  const teamOf = (n) => (byName(n) || {}).team || '';
  const cat = (c) => award.rows.filter((r) => r.cat === c && (!award.elig || metMin(r.n, award.year)))
    .sort((a, b) => salesNum(b.sales) - salesNum(a.sales)).map((r) => ({ ...r, team: teamOf(r.n) }));
  const left = award.elig ? award.rows.filter((r) => !metMin(r.n, award.year)).length : 0;
  const download = async (c, rows) => {
    const top = rows.slice(0, 3);
    toast('Making ' + top.length + ' poster' + (top.length === 1 ? '' : 's') + '…');
    for (let i = 0; i < top.length; i++) {
      const b = await posterPng(c, top[i], PLACES[i], award.year);
      downloadBlob(`QHomes-${c}-${i + 1}-${slug(top[i].n)}.png`, b);
      await new Promise((r) => setTimeout(r, 400));
    }
    toast('Posters downloaded. If only one appeared, allow multiple downloads for this site.');
  };
  const tbl = (c, rows) => (
    <div className="card" id={'aw-' + c}>
      <div className="hd"><h3>{c === 'subsale' ? 'Subsale' : 'Project'}</h3><span className="chip navy num">{rows.length}</span></div>
      {rows.length ? <>
        <div className="tablewrap"><table><thead><tr><th>#</th><th>Agent</th><th>Sales</th><th>Volume</th></tr></thead><tbody>
          {rows.slice(0, 10).map((r, i) => <tr key={r.n + i}><td className="num">{i + 1}</td><td><b>{r.n}</b><div className="small muted">{r.team || 'Not in the agent list'}</div></td><td className="num">{r.sales}</td><td className="num">{r.vol}</td></tr>)}
        </tbody></table></div>
        <div className="grid g3" style={{ marginTop: 12, gap: 10 }}>{rows.slice(0, 3).map((r, i) => <Poster key={r.n + i} cat={c} r={r} place={PLACES[i]} yr={award.year} />)}</div>
        <div style={{ marginTop: 10 }}><button type="button" className="btn sm" data-awdl={c} onClick={() => download(c, rows)}>Download {c} posters</button></div>
      </> : <p className="muted small" style={{ margin: 0 }}>No agents in this category.</p>}
    </div>
  );
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="small muted" id="awInfo">{award.year} · ranked from {award.file}{left ? ` · ${left} left out for attendance` : ''}{award.bad && award.bad.length ? ` · rows skipped (no category): ${award.bad.slice(0, 8).join(', ')}` : ''}</span>
        <button type="button" className="btn sm ghost" id="awReset" onClick={async () => { try { await clearAward(yr); } catch (e) { toast(failMsg(e)); } }}>Upload a different file</button>
      </div>
      <div className="grid g2">{tbl('subsale', cat('subsale'))}{tbl('project', cat('project'))}</div>
    </>
  );
}
