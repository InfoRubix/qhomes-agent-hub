'use client';
// /admin/challenges (HQ): proof to review, and the challenges (new, edit, publish, end, run again).
import { useRef, useState } from 'react';
import FileView from '@/components/FileView';
import Modal from '@/components/Modal';
import Photo from '@/components/Photo';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { useOrg, useUsers } from '@/lib/org';
import { POSTER_MB, removePhoto, savePoster } from '@/lib/photos';
import { fmtDate, relDay, today } from '@/lib/dates';
import {
  ST_CHIP, TRIGS, TYPE, TYPE_OPTS, whoText, approveSub, mustChip, scopesFor, targeted, rejectSub, saveChallenge, setChallengeStatus,
  useChallenges, usePendingSubs, usePoints,
} from '@/lib/challenges';

const failMsg = (e) => (e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message);
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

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

function AgentPicker({ people, scope, picked, onChange }) {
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
        <input id="cAgSearch" className="agsearch" type="search" placeholder="Search agents by name, Gmail, team or branch" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search agents" />
        <span className="chip navy num" id="cAgN">{picked.length} picked</span>
        {pool.length > 0 && picked.length < pool.length && <button type="button" className="btn sm ghost" id="cAgAll" onClick={() => onChange([...new Set([...picked, ...pool.map((u) => u.email)])])}>Pick all</button>}
        {picked.length > 0 && <button type="button" className="btn sm ghost" id="cAgClear" onClick={() => onChange([])}>Clear</button>}
      </div>
      {(teams.length > 0 || branches.length > 0) && (
        <div className="grppick">
          {branches.length > 0 && <div className="grprow" id="cAgBranches"><span className="small muted grplbl">Branch</span>{branches.map(([k, m]) => <GroupChip key={k} kind="branch" name={k} members={m} picked={picked} onChange={onChange} />)}</div>}
          {teams.length > 0 && <div className="grprow" id="cAgTeams"><span className="small muted grplbl">Team</span>{teams.map(([k, m]) => <GroupChip key={k} kind="team" name={k} members={m} picked={picked} onChange={onChange} />)}</div>}
          <span className="small muted">Tick a branch or team to pick all its agents at once. You can still untick single agents below.</span>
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

function Builder({ open, c, org, me, people, onClose, toast }) {
  const isNew = !c || !c.id;
  const base = c || { name: '', start: today(), end: addDays(today(), 30), scope: 'All branches', reward: '', status: 'Draft', tasks: [{ t: 'Attend the kick-off meeting', type: 'venue', pts: 20 }, { t: 'Post a listing video on TikTok or Instagram', type: 'link', pts: 30 }] };
  const [f, setF] = useState({ ...base, agents: base.agents || [], must: !!base.must, poster: base.poster || '' });
  const [who, setWho] = useState(targeted(base) ? 'some' : 'all');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [upl, setUpl] = useState(false);
  const fresh = useRef([]); // posters uploaded in this window (removed again if not kept)
  const posterIn = useRef(null);
  const kept = useRef(null); // the poster saved with the challenge
  const close = () => { fresh.current.forEach((id) => { if (id !== kept.current) removePhoto(id); }); onClose(); };
  const pickPoster = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setUpl(true); setErr('');
    try { const id = await savePoster(file, me.name); fresh.current.push(id); setF((x) => ({ ...x, poster: id })); } catch (x) { setErr(x.message); }
    setUpl(false);
  };
  const scopes = ['All branches', ...(org ? org.branches.map((b) => b + ' branch') : []), ...(org ? org.teams.map((t) => t.name) : [])];
  if (f.scope && !scopes.includes(f.scope)) scopes.push(f.scope);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setT = (i, k, v) => setF({ ...f, tasks: f.tasks.map((t, j) => (j === i ? { ...t, [k]: v } : t)) });
  // One "Who joins" choice: all agents, one branch, one team, or agents picked by hand (then the scope is all branches).
  const PICK = '__pick';
  const whoVal = who === 'some' ? PICK : f.scope;
  const pickWho = (v) => { if (v === PICK) { setWho('some'); setF({ ...f, scope: 'All branches' }); } else { setWho('all'); setF({ ...f, scope: v }); } };
  const whoLabel = (s) => (s === 'All branches' ? 'All agents' : s + ' only');
  const save = async (status) => {
    const tasks = f.tasks.map((t) => ({ ...t, t: String(t.t || '').trim() })).filter((t) => t.t);
    if (!f.name.trim()) { setErr('Give the challenge a name.'); return; }
    if (!tasks.length) { setErr('Add at least one task.'); return; }
    if (f.end < f.start) { setErr('The end date is before the start date.'); return; }
    if (who !== 'some' && !f.scope) { setErr('Choose who joins.'); return; }
    const agents = who === 'some' ? f.agents : [];
    if (who === 'some' && !agents.length) { setErr('Pick at least one agent, or choose "All agents" in Who joins.'); return; }
    setBusy(true);
    try {
      await saveChallenge(me, c, { ...f, scope: who === 'some' ? 'All branches' : f.scope, name: f.name.trim(), reward: f.reward.trim(), tasks, status, agents });
      kept.current = f.poster;
      if (base.poster && base.poster !== f.poster) removePhoto(base.poster);
      close();
      toast(status === 'Live' ? `${f.name.trim()} is live. Agents can see it now.` : `${f.name.trim()} saved as a draft.`);
    } catch (e) { setErr(failMsg(e)); setBusy(false); }
  };
  return (
    <Modal open={open} onClose={close} size="xwide" label={isNew ? 'New challenge' : 'Edit challenge'}>
      <h3>{isNew ? 'New challenge' : 'Edit challenge'}</h3>
      <div className="cbf">
      <label className="field cbname" htmlFor="cName">Challenge name<input id="cName" maxLength={80} value={f.name} onChange={set('name')} placeholder="e.g. December Listing Sprint" /></label>
      <label className="field" htmlFor="cStart">Starts<input id="cStart" type="date" value={f.start} onChange={set('start')} /></label><label className="field" htmlFor="cEnd">Ends<input id="cEnd" type="date" value={f.end} onChange={set('end')} /></label>
        <label className="field" htmlFor="cScope">Who joins<select id="cScope" value={whoVal} onChange={(e) => pickWho(e.target.value)}>
          {scopes.map((x) => <option key={x} value={x}>{whoLabel(x)}</option>)}
          <option value={PICK}>Only agents I pick (by branch, team or name)</option>
        </select></label>
        <label className="field" htmlFor="cMust">Optional or mandatory<select id="cMust" value={f.must ? 'm' : 'o'} onChange={(e) => setF({ ...f, must: e.target.value === 'm' })}><option value="o">Optional</option><option value="m">Mandatory</option></select></label>
        <label className="field cbreward" htmlFor="cReward">Reward<input id="cReward" maxLength={120} value={f.reward} onChange={set('reward')} placeholder="e.g. Top 10 win a Hatyai trip" /></label>
      </div>
      {who === 'some' && <AgentPicker people={people} scope="All branches" picked={f.agents} onChange={(agents) => setF({ ...f, agents })} />}
      <p className="small muted" style={{ margin: 0 }}>Everyone can see a live challenge. Only the agents in &quot;Who joins&quot; can take part; others see it as view only.</p>
      <div className="field">Poster (optional, JPG or PNG, up to {POSTER_MB} MB)
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          {f.poster ? <div id="cPosterPrev" style={{ width: 120, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--line)' }}><Photo id={f.poster} thumb alt="Challenge poster" className="poster-img" /></div> : <span className="small muted">No poster</span>}
          <input id="cPoster" type="file" accept="image/jpeg,image/png" ref={posterIn} onChange={pickPoster} style={{ display: 'none' }} />
          <button type="button" className="btn sm" id="cPosterBtn" disabled={upl} onClick={() => posterIn.current && posterIn.current.click()}>{upl ? 'Uploading…' : f.poster ? 'Replace poster' : 'Upload poster'}</button>
          {f.poster && <button type="button" className="btn sm ghost" id="cPosterDel" onClick={() => setF({ ...f, poster: '' })}>Remove</button>}
        </div>
      </div>
      <div className="field">Tasks and how agents prove them
        <div id="tRows" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {f.tasks.map((t, i) => (
            <div className="trow" key={i}>
              <input className="tn" maxLength={120} placeholder="e.g. Post a listing video on TikTok" value={t.t} aria-label="Task name" onChange={(e) => setT(i, 't', e.target.value)} />
              <select className="tt" aria-label="How agents prove it" value={t.type} onChange={(e) => setT(i, 'type', e.target.value)}>{TYPE_OPTS.map((o) => <option key={o[0]} value={o[0]}>{o[1]}</option>)}</select>
              <input className="tp num" type="number" min="5" step="5" value={t.pts} aria-label="Points" onChange={(e) => setT(i, 'pts', e.target.value)} />
              <button type="button" className="btn sm ghost tx" aria-label="Remove task" onClick={() => f.tasks.length > 1 && setF({ ...f, tasks: f.tasks.filter((x, j) => j !== i) })}>✕</button>
              {t.type === 'auto' && <select className="tg" aria-label="What ticks it automatically" value={t.trig || TRIGS[0]} onChange={(e) => setT(i, 'trig', e.target.value)}>{TRIGS.map((x) => <option key={x} value={x}>Ticks when: {x}</option>)}</select>}
            </div>
          ))}
        </div>
        <button type="button" className="btn sm" id="addT" style={{ alignSelf: 'flex-start' }} onClick={() => setF({ ...f, tasks: [...f.tasks, { t: '', type: 'link', pts: 20 }] })}>+ Add task</button>
      </div>
      <p className="small muted" style={{ margin: 0 }}>Photo and link tasks go to &quot;Proof to review&quot; before points are given. Changing a task&apos;s name or order on a live challenge keeps the points already given.</p>
      <p className="small" id="cErr" style={{ margin: 0, color: 'var(--bad)' }}>{err}</p>
      <div className="row">
        <button type="button" className="btn" onClick={close}>Cancel</button>
        {base.status !== 'Live' && <button type="button" className="btn" id="cDraft" disabled={busy || upl} onClick={() => save('Draft')}>Save draft</button>}
        <button type="button" className="btn primary" id="cPub" disabled={busy || upl} onClick={() => save('Live')}>{base.status === 'Live' ? 'Save changes' : 'Publish to agents'}</button>
      </div>
    </Modal>
  );
}

function RejectModal({ s, onClose, toast }) {
  const [why, setWhy] = useState('');
  return (
    <Modal open={!!s} onClose={onClose} label="Reject proof">
      {s && <>
        <h3>Reject proof?</h3>
        <p style={{ margin: 0 }}><b>{s.aName}</b> · {s.t}</p>
        <label className="field" htmlFor="rjWhy">Reason (the agent sees it)<input id="rjWhy" maxLength={160} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="e.g. The link does not open" /></label>
        <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn danger" id="rjOk" onClick={async () => { try { await rejectSub(s, why.trim()); onClose(); toast('Rejected. ' + s.aName.split(' ')[0] + ' can send it again.'); } catch (e) { toast(failMsg(e)); } }}>Reject</button></div>
      </>}
    </Modal>
  );
}

export default function Page() {
  const { user } = useAuth();
  const toast = useToast();
  const list = useChallenges();
  const pend = usePendingSubs();
  const points = usePoints();
  const org = useOrg();
  const { list: people } = useUsers();
  const [edit, setEdit] = useState(null); // null closed, {} new, challenge
  const [view, setView] = useState(null);
  const [rej, setRej] = useState(null);
  const [busy, setBusy] = useState('');
  if (!list || !pend || !points) return <div className="card"><p className="muted" style={{ margin: 0 }}>Loading…</p></div>;

  const approve = async (s) => {
    setBusy(s.id);
    try { await approveSub(s); toast(`Approved. +${s.pts} points for ${s.aName.split(' ')[0]}.`); } catch (e) { toast(failMsg(e)); }
    setBusy('');
  };
  const status = async (c, st) => {
    try { await setChallengeStatus(c, st); toast(st === 'Live' ? c.name + ' is live.' : c.name + ' has ended.'); } catch (e) { toast(failMsg(e)); }
  };
  const joined = (c) => new Set(points.filter((p) => p.c === c.id).map((p) => p.a)).size;
  const forWho = (c) => whoText(c);

  return (
    <>
      <div className="card" id="proofBox">
        <div className="hd"><h3>Proof to review</h3><span className={'chip num ' + (pend.length ? 'warn' : 'good')} id="proofN">{pend.length} waiting</span></div>
        {pend.length ? (
          <ul className="list-reset">
            {pend.map((s) => (
              <li key={s.id} className="task appr" data-sub={s.id}>
                <span className={'chip ' + (TYPE[s.kind] || TYPE.link)[1]}>{(TYPE[s.kind] || TYPE.link)[0]}</span>
                <span className="tname"><b style={{ fontWeight: 600 }}>{s.aName}</b> · {s.t}
                  <div className="small" style={{ marginTop: 2 }}>
                    {s.kind === 'link'
                      ? <a href={/^https?:\/\//.test(s.val) ? s.val : '#'} target="_blank" rel="noopener noreferrer" style={{ wordBreak: 'break-all' }}>{s.val}</a>
                      : <><span className="chip navy">File</span> {s.val}{s.file && <> · <a href="#" data-fview={s.file} onClick={(e) => { e.preventDefault(); setView(s); }}>View</a></>}</>}
                  </div>
                  <div className="small muted">{s.cName} · {s.d ? relDay(s.d) : ''}{s.note ? ' · "' + s.note + '"' : ''}</div>
                </span>
                <button type="button" className="btn sm primary" data-subok={s.id} disabled={busy === s.id} onClick={() => approve(s)}>Approve +{s.pts}</button>
                <button type="button" className="btn sm ghost" data-subno={s.id} onClick={() => setRej(s)}>Reject</button>
              </li>
            ))}
          </ul>
        ) : <p className="muted" style={{ margin: 0 }}>Nothing to review. All caught up.</p>}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <h3 style={{ fontSize: 18 }}>Challenges</h3>
        <button type="button" className="btn gold" id="newCh" onClick={() => setEdit({})}>+ New challenge</button>
      </div>
      {!list.length && <div className="card"><p className="muted" style={{ margin: 0 }}>No challenges yet. Make the first one with + New challenge.</p></div>}
      <div className="grid g2" id="chCards">
        {list.map((c) => {
          const mix = Object.keys(TYPE).map((k) => [k, (c.tasks || []).filter((t) => t.type === k).length]).filter((x) => x[1]);
          const n = joined(c);
          return (
            <article key={c.id} className="card" data-chid={c.id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {c.poster && <div className="chposter" data-poster><Photo id={c.poster} alt={c.name + ' poster'} /></div>}
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
                <div><h3>{c.name}</h3><div className="small muted" data-forwho>{fmtDate(c.start)} to {fmtDate(c.end)} · {forWho(c)}</div></div>
                <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}><span className={'chip ' + mustChip(c)[1]} data-must>{mustChip(c)[0]}</span><span className={'chip ' + (ST_CHIP[c.status] || 'navy')} data-st>{c.status}</span></span>
              </div>
              <div className="small"><b>Reward:</b> {c.reward || 'Not set'}</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{mix.map(([k, m]) => <span key={k} className={'chip num ' + TYPE[k][1]}>{m} × {TYPE[k][0]}</span>)}</div>
              <ul className="list-reset small">
                {(c.tasks || []).map((t, i) => <li key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '4px 0', borderBottom: '1px dashed var(--line)' }}><span>{t.t}{t.type === 'auto' && t.trig ? <span className="muted"> ({t.trig})</span> : null}</span><span className="pts num">+{t.pts}</span></li>)}
              </ul>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="small muted num" style={{ marginRight: 'auto' }}>{c.status === 'Draft' ? 'Not started' : `${n} agent${n === 1 ? '' : 's'} taking part`} · {(c.tasks || []).reduce((a, t) => a + (+t.pts || 0), 0)} pts available</span>
                {c.status !== 'Ended' && <button type="button" className="btn sm" data-chedit={c.id} onClick={() => setEdit(c)}>Edit</button>}
                {c.status === 'Draft' && <button type="button" className="btn sm primary" data-chpub={c.id} onClick={() => status(c, 'Live')}>Publish</button>}
                {c.status === 'Live' && <button type="button" className="btn sm ghost" data-chend={c.id} onClick={() => status(c, 'Ended')}>End</button>}
                {c.status === 'Ended' && <button type="button" className="btn sm" data-chdup={c.id} onClick={() => setEdit({ ...c, id: undefined, poster: '', name: c.name + ' (again)', status: 'Draft', start: today(), end: addDays(today(), dayCount(c)) })}>Run again</button>}
              </div>
            </article>
          );
        })}
      </div>
      {edit && <Builder key={edit.id || 'new'} open c={edit.name !== undefined ? edit : null} org={org} me={user} people={people} toast={toast} onClose={() => setEdit(null)} />}
      <RejectModal s={rej} toast={toast} onClose={() => setRej(null)} />
      <FileView id={view && view.file} title={view ? view.aName + ' · ' + view.t : ''} onClose={() => setView(null)} />
    </>
  );
}
const dayCount = (c) => Math.max(1, Math.round((Date.parse(c.end) - Date.parse(c.start)) / 864e5));
