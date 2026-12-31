'use client';
// /admin/challenges (HQ): proof to review, and the challenges (publish, end). New, edit and run again
// open their own page, /admin/challenges/edit.
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import PosterDownload from '@/components/challenge/PosterDownload';
import FileView from '@/components/FileView';
import Modal from '@/components/Modal';
import Photo from '@/components/Photo';
import { useToast } from '@/components/Toast';
import { fmtDate, relDay } from '@/lib/dates';
import { ST_CHIP, TYPE, whoText, approveSub, mustChip, rejectSub, setChallengeStatus, useChallenges, usePendingSubs, usePoints } from '@/lib/challenges';

const failMsg = (e) => (e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message);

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
  const toast = useToast();
  const list = useChallenges();
  const pend = usePendingSubs();
  const points = usePoints();
  const router = useRouter();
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
        <Link href="/admin/challenges/edit" className="btn gold" id="newCh">+ New challenge</Link>
      </div>
      {!list.length && <div className="card"><p className="muted" style={{ margin: 0 }}>No challenges yet. Make the first one with + New challenge.</p></div>}
      <div className="grid g2" id="chCards">
        {list.map((c) => {
          const mix = Object.keys(TYPE).map((k) => [k, (c.tasks || []).filter((t) => t.type === k).length]).filter((x) => x[1]);
          const n = joined(c);
          return (
            <article key={c.id} className="card" data-chid={c.id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className={'chtop' + (c.poster ? ' has' : '')}>
              {c.poster && <div className="chposter chthumb" data-poster><Photo id={c.poster} alt={c.name + ' poster'} /><PosterDownload id={c.poster} name={c.name} /></div>}
              <div className="chinfo">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div><h3>{c.name}</h3><div className="small muted" data-forwho>{fmtDate(c.start)} to {fmtDate(c.end)} · {forWho(c)}</div></div>
                <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}><span className={'chip ' + mustChip(c)[1]} data-must>{mustChip(c)[0]}</span><span className={'chip ' + (ST_CHIP[c.status] || 'navy')} data-st>{c.status}</span>{c.announce && <span className="chip gold" data-annchip>Winners announced</span>}</span>
              </div>
              <div className="small"><b>Reward:</b> {c.reward || 'Not set'}</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{mix.map(([k, m]) => <span key={k} className={'chip num ' + TYPE[k][1]}>{m} × {TYPE[k][0]}</span>)}</div>
              </div></div>
              <ul className="list-reset small">
                {(c.tasks || []).map((t, i) => <li key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '4px 0', borderBottom: '1px dashed var(--line)' }}><span>{t.t}{t.type === 'auto' && t.trig ? <span className="muted"> ({t.trig})</span> : null}</span><span className="pts num">+{t.pts}</span></li>)}
              </ul>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="small muted num" style={{ marginRight: 'auto' }}>{c.status === 'Draft' ? 'Not started' : `${n} agent${n === 1 ? '' : 's'} taking part`} · {(c.tasks || []).reduce((a, t) => a + (+t.pts || 0), 0)} pts available</span>
                {c.status !== 'Ended' && <button type="button" className="btn sm" data-chedit={c.id} onClick={() => router.push('/admin/challenges/edit?id=' + c.id)}>Edit</button>}
                {c.status !== 'Draft' && <button type="button" className={'btn sm' + (c.status === 'Ended' && !c.announce ? ' gold' : '')} data-chwin={c.id} onClick={() => router.push('/admin/challenges/winners?id=' + c.id)}>{c.announce ? 'Edit winners' : 'Announce winners'}</button>}
                {c.status === 'Draft' && <button type="button" className="btn sm primary" data-chpub={c.id} onClick={() => status(c, 'Live')}>Publish</button>}
                {c.status === 'Live' && <button type="button" className="btn sm ghost" data-chend={c.id} onClick={() => status(c, 'Ended')}>End</button>}
                {c.status === 'Ended' && <button type="button" className="btn sm" data-chdup={c.id} onClick={() => router.push('/admin/challenges/edit?again=' + c.id)}>Run again</button>}
              </div>
            </article>
          );
        })}
      </div>
      <RejectModal s={rej} toast={toast} onClose={() => setRej(null)} />
      <FileView id={view && view.file} title={view ? view.aName + ' · ' + view.t : ''} onClose={() => setView(null)} />
    </>
  );
}
