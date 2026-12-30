'use client';
// Dashboard building blocks: KPI card, panel, chart, doughnut, progress row, leaderboard, attendance heatmap.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { fmtDate } from '@/lib/dates';
import { ATTC, addD, donutCfg } from '@/lib/dash';

const initials = (n) => String(n || '').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

export function Kpi({ href, icon, tone, title, now, value, sub, delta, id }) {
  return (
    <Link className="kpi card" href={href} id={id}>
      <div className="kh"><span className={'ki ' + (tone || '')} aria-hidden="true"><Icon name={icon} /></span><span className="kt">{title}</span>{now && <span className="know" title="Current state, not changed by the date filter">Now</span>}</div>
      <div className="kv num">{value}</div><div className="ks">{sub}</div>
      {delta && <span className={'dl ' + delta[1]}>{delta[0]}</span>}
    </Link>
  );
}
export function Panel({ title, sub, extra, cls, children, id }) {
  return (
    <section className={'card dpanel ' + (cls || '')} id={id}>
      <div className="hd"><div style={{ minWidth: 0 }}><h3>{title}</h3>{sub && <div className="small muted">{sub}</div>}</div>{extra}</div>
      {children}
    </section>
  );
}
export const Empty = ({ msg, err }) => <div className={'empty' + (err ? ' err' : '')}><b>{err ? "Chart couldn't load" : 'No data'}</b><span>{msg}</span></div>;
export const GoLink = ({ href, children, cls }) => <Link className={cls || 'small'} href={href}>{children}</Link>;

let chartLib = null;
const loadChart = () => chartLib || (chartLib = import('chart.js/auto').then((m) => {
  const Chart = m.default;
  const D = Chart.defaults;
  D.font.family = 'Figtree, "Segoe UI", Arial, sans-serif'; D.color = '#5b6782'; D.animation = false; D.maintainAspectRatio = false;
  D.plugins.legend.position = 'bottom'; D.plugins.legend.labels.usePointStyle = true; D.plugins.legend.labels.boxWidth = 8;
  D.plugins.tooltip.backgroundColor = '#071c4a'; D.plugins.tooltip.padding = 10;
  return Chart;
}));

// A Chart.js chart. cfg is rebuilt each render; the chart is redrawn when its data changes.
export function ChartBox({ cfg, h, label, id }) {
  const cv = useRef(null);
  const chart = useRef(null);
  const [err, setErr] = useState(false);
  const key = JSON.stringify(cfg.data) + JSON.stringify(cfg.options && cfg.options.indexAxis);
  useEffect(() => {
    let live = true;
    loadChart().then((Chart) => {
      if (!live || !cv.current) return;
      if (chart.current) chart.current.destroy();
      try { chart.current = new Chart(cv.current, cfg); } catch (e) { console.error(e); setErr(true); }
    }).catch(() => setErr(true));
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (chart.current) chart.current.destroy(); }, []);
  if (err) return <Empty err msg="The chart library didn't load. Check the internet connection and refresh the page." />;
  return <div className="chartbox" style={{ height: h || 260 }}><canvas ref={cv} id={id} role="img" aria-label={label} /></div>;
}

export function Donut({ items, label, center, id }) {
  const total = items.reduce((s, x) => s + x[1], 0);
  if (!total) return <Empty msg="Nothing to show for this period and filter." />;
  const c = typeof center === 'string' ? [total, center] : center;
  return (
    <div className="donut">
      <ChartBox cfg={donutCfg(items, c)} h={210} label={label} id={id} />
      <ul className="list-reset dleg">
        {items.map((x) => <li key={x[0]}><i style={{ background: x[2] }} /><span>{x[0]}</span><b className="num">{x[1]}</b><span className="muted num">{Math.round(x[1] / total * 100)}%</span></li>)}
        <li className="dtot"><i /><span>Total</span><b className="num">{total}</b><span className="muted num">100%</span></li>
      </ul>
    </div>
  );
}

export function ProgRow({ name, done, total, extra, must }) {
  const tag = must ? <span className="chip bad" style={{ marginLeft: 6 }} data-must>Mandatory</span> : null;
  if (!total) return <div className="pgrow"><div className="pgh"><b>{name}{tag}</b><span className="muted">No tasks to count</span></div></div>;
  const pc = Math.round(done / total * 100);
  return (
    <div className="pgrow">
      <div className="pgh"><b>{name}{tag}</b><span className="num">{done} of {total} tasks · <b>{pc}%</b></span></div>
      <div className="bar good" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pc} aria-label={`${name} ${pc}% complete`}><i style={{ width: pc + '%' }} /></div>
      {extra && <div className="small muted" style={{ marginTop: 4 }}>{extra}</div>}
    </div>
  );
}

// rows: [{ key, name, sub, v }]
export function Board({ rows, hi, n = 5, unit, tag }) {
  if (!rows.length) return <Empty msg="No one to rank yet." />;
  const i = rows.findIndex((r) => r.key === hi);
  const row = (r, k) => (
    <div key={r.key} className={'rank' + (r.key === hi ? ' me-row' : '')}>
      <span className="pos num">{k + 1}</span><div className="avatar" style={{ width: 30, height: 30, fontSize: 12 }}>{initials(r.name)}</div>
      <div style={{ flex: 1, minWidth: 0 }}><b style={{ fontWeight: 600 }}>{r.name}</b>{r.key === hi && <> <span className="chip gold">{tag}</span></>}<div className="small muted">{r.sub}</div></div>
      <span className="pts num">{r.v} <span className="small muted" style={{ fontWeight: 500 }}>{unit}</span></span>
    </div>
  );
  return <div className="lb">{rows.slice(0, n).map(row)}{i >= n && <><div className="lbgap">⋯</div>{row(rows[i], i)}</>}</div>;
}

// recs: [{ d, t, m }]
export function Heatmap({ recs, r }) {
  const [tip, setTip] = useState('Tap or hover over a coloured day to see the session.');
  const byDay = {};
  recs.forEach((x) => { (byDay[x.d] = byDay[x.d] || []).push(x); });
  const start = addD(r.from, -((new Date(r.from + 'T00:00:00').getDay() + 6) % 7));
  const cells = [];
  for (let d = start; d <= r.to; d = addD(d, 1)) {
    if (d < r.from) { cells.push(<span key={d} className="hc out" />); continue; }
    const x = byDay[d];
    if (!x) { cells.push(<span key={d} className="hc" title={fmtDate(d) + ': no session'} />); continue; }
    const m = ['A', 'L', 'E', 'P'].find((k) => x.some((y) => y.m === k)) || 'P';
    const t = `${fmtDate(d)} · ${x.map((y) => y.t + ': ' + ATTC[y.m || 'P'][0]).join(' · ')}`;
    cells.push(<button type="button" key={d} className="hc on" style={{ background: ATTC[m][1] }} title={t} aria-label={t} onClick={() => setTip(t)} onMouseEnter={() => setTip(t)} onFocus={() => setTip(t)}>{m}</button>);
  }
  return (
    <>
      <div className="hmwrap"><div className="hmdays" aria-hidden="true"><span>Mon</span><span /><span>Wed</span><span /><span>Fri</span><span /><span>Sun</span></div>
        <div className="hm" style={{ gridTemplateColumns: `repeat(${Math.ceil(cells.length / 7)},var(--hc))` }}>{cells}</div></div>
      <div className="hmleg">{Object.entries(ATTC).map(([k, s]) => <span key={k}><i style={{ background: s[1] }} />{k} = {s[0]}</span>)}<span><i className="nos" />No session</span></div>
      <p className="small muted hmtip" aria-live="polite">{tip}</p>
    </>
  );
}

export function Seg({ value, opts, onChange }) {
  return <div className="seg" role="group">{opts.map(([v, l]) => <button type="button" key={v} className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}</div>;
}
export const metricOpts = [['listings', 'Listings'], ['leads', 'Leads'], ['points', 'Points']];
