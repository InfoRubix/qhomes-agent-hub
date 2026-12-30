'use client';
// /admin/academy: HQ manages Academy subjects and lessons.
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { useToast } from '@/components/Toast';
import YtThumb from '@/components/academy/YtThumb';
import SubjectModal from '@/components/academy/SubjectModal';
import LessonModal from '@/components/academy/LessonModal';
import ImportPlaylistModal from '@/components/academy/ImportPlaylistModal';
import Modal from '@/components/Modal';
import {
  deleteLesson, lessonLength, lessonsIn, setLessonLength, sourceOf, subjectLength, swapLessons, useAcademy,
} from '@/lib/academy';
import { copyAcademyFromLegacy } from '@/lib/migrate-academy';
import { ytDuration } from '@/lib/youtube';

const sourceChip = (s) => !s ? <span className="chip grey">No video yet</span>
  : s.kind === 'url' ? <span className="chip gold">Website link</span>
  : <span className="chip info">YouTube</span>;

// The ⋮ menu on a lesson row.
function MoreMenu({ label, onDelete }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!ref.current || !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('click', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="kmenu" ref={ref}>
      <button type="button" className="btn sm ghost ico" aria-haspopup="menu" aria-expanded={open} aria-label={label} title="More" onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>
      </button>
      <div className="kpop" role="menu" hidden={!open}>
        <button type="button" role="menuitem" className="red" onClick={() => { setOpen(false); onDelete(); }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>Delete
        </button>
      </div>
    </div>
  );
}

export default function AdminAcademyPage() {
  const toast = useToast();
  const { loading, error, subjects, lessons } = useAcademy();
  const [openSub, setOpenSub] = useState(null);
  const [modal, setModal] = useState(null); // { kind: 'subject'|'lesson'|'import'|'delete'|'copy', ... }
  const [busy, setBusy] = useState(false);
  const tried = useRef(new Set());

  // Measure the length of YouTube lessons that don't have one yet, one at a time.
  useEffect(() => {
    const todo = lessons.filter((l) => l.yt && !l.secs && !tried.current.has(l.yt));
    if (!todo.length) return undefined;
    let stop = false;
    (async () => {
      for (const l of todo) {
        if (stop) return;
        tried.current.add(l.yt);
        const d = await ytDuration(l.yt);
        if (d > 0 && !stop) await setLessonLength(l.id, d).catch(() => {});
      }
    })();
    return () => { stop = true; };
  }, [lessons]);

  if (error) return <div className="card"><h3>Could not open the Academy</h3><p className="muted">{error.code === 'permission-denied' ? 'No permission. The new firestore.rules must be published in Firebase.' : error.message}</p></div>;
  if (loading) return <div className="muted" style={{ padding: 24 }}>Loading…</div>;

  const close = () => setModal(null);
  const move = async (ix, p, dir) => {
    const a = ix[p], b = ix[p + dir];
    if (!a || !b) return;
    try { await swapLessons(a, b); } catch (e) { toast('Could not move: ' + e.message); }
  };
  const copyOld = async () => {
    setBusy(true);
    try {
      const r = await copyAcademyFromLegacy();
      toast(r.lessons ? `Copied ${r.subjects} subject${r.subjects === 1 ? '' : 's'}, ${r.lessons} lessons and the progress of ${r.people} people.` : 'The old version has no lessons to copy.');
      if (r.skipped.length) setModal({ kind: 'skipped', names: r.skipped });
      else close();
    } catch (e) { toast('Could not copy: ' + e.message); close(); }
    setBusy(false);
  };

  return (
    <>
      <div className="card">
        <div className="hd">
          <h3>Academy subjects</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={() => setModal({ kind: 'subject' })}>+ New subject</button>
            <button type="button" className="btn gold" onClick={() => setModal({ kind: 'import' })}>Import YouTube playlist</button>
          </div>
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          Each subject is a group of lessons, for example one YouTube playlist. Agents pick a subject, then watch its videos.{' '}
          {subjects.length
            ? `${subjects.length} subject${subjects.length === 1 ? '' : 's'}, ${lessons.length} lesson${lessons.length === 1 ? '' : 's'}.`
            : 'Start with Import YouTube playlist, or + New subject.'}
        </p>
        {!subjects.length ? (
          <p className="small" style={{ margin: '10px 0 0' }}>
            Already set up lessons in the old version?{' '}
            <button type="button" className="btn sm" onClick={() => setModal({ kind: 'copy' })}>Copy the Academy from the old version</button>
          </p>
        ) : null}
      </div>

      {subjects.length ? (
        <div className="card" style={{ padding: 10 }}>
          <div className="small muted" style={{ padding: '2px 6px 8px' }}>Click a subject to see and edit its lessons.</div>
          {subjects.map((sb) => {
            const ix = lessonsIn(lessons, sb.id), len = subjectLength(lessons, sb.id), open = openSub === sb.id, first = ix[0];
            return (
              <div className={'subrow' + (open ? ' open' : '')} key={sb.id}>
                <div className="subhd">
                  <button type="button" className="subtog" aria-expanded={open} onClick={() => setOpenSub(open ? null : sb.id)}>
                    {first && first.yt ? <YtThumb id={first.yt} className="ythumb" /> : <span className="ythumb subph2"><Icon name="play" /></span>}
                    <span className="t">
                      <b>{sb.name}</b>
                      <span className="small muted">{ix.length} lesson{ix.length === 1 ? '' : 's'}{len ? ' · ' + len : ''} · {sb.order ? 'in order' : 'any order'}</span>
                    </span>
                    <span className="chev" aria-hidden="true">{open ? '▴' : '▾'}</span>
                  </button>
                  <div className="lacts">
                    <button type="button" className="btn sm" onClick={() => setModal({ kind: 'subject', subject: sb })}>Edit subject</button>
                    <button type="button" className="btn sm gold" onClick={() => { setOpenSub(sb.id); setModal({ kind: 'lesson', subjectId: sb.id }); }}>+ Add lesson</button>
                  </div>
                </div>
                {open ? (
                  <div className="sublist">
                    {sb.desc ? <p className="small muted" style={{ margin: '0 0 6px' }}>{sb.desc}</p> : null}
                    {ix.length ? ix.map((l, p) => {
                      const s = sourceOf(l);
                      return (
                        <div className="lesson lc" key={l.id}>
                          {s && s.kind === 'yt' ? <YtThumb id={l.yt} className="ythumb" /> : <div className="n">{p + 1}</div>}
                          <div className="t">
                            <b>{s && s.kind === 'yt' ? p + 1 + '. ' : ''}{l.t}</b>
                            <span className="small muted">{[s && s.kind === 'url' ? '' : lessonLength(l, true), l.quiz ? 'Quiz, pass mark 1/1' : 'No quiz'].filter(Boolean).join(' · ')}</span>
                          </div>
                          <div className="lacts">
                            {sourceChip(s)}
                            <button type="button" className="btn sm" onClick={() => setModal({ kind: 'lesson', lesson: l, number: p + 1 })}>
                              {s ? (s.kind === 'url' ? 'Change link' : 'Change video') : 'Add video'}
                            </button>
                            <MoreMenu label={'More actions for lesson ' + (p + 1)} onDelete={() => setModal({ kind: 'delete', lesson: l, number: p + 1 })} />
                            <button type="button" className="btn sm ghost" disabled={p === 0} aria-label="Move up" onClick={() => move(ix, p, -1)}>↑</button>
                            <button type="button" className="btn sm ghost" disabled={p === ix.length - 1} aria-label="Move down" onClick={() => move(ix, p, 1)}>↓</button>
                          </div>
                        </div>
                      );
                    }) : <p className="small muted" style={{ margin: 0 }}>No lessons yet. Use + Add lesson.</p>}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
      <p className="small muted" style={{ margin: 0 }}>YouTube links play for every agent. Unlisted YouTube videos work too, private ones don&apos;t. Other links (Google Drive, websites) open in a new tab.</p>

      {modal && modal.kind === 'subject' ? (
        <SubjectModal open subject={modal.subject} subjects={subjects} lessons={lessons} onClose={close} onSaved={(id) => setOpenSub(id)} />
      ) : null}
      {modal && modal.kind === 'lesson' ? (
        <LessonModal open lesson={modal.lesson} number={modal.number} subjectId={modal.subjectId} subjects={subjects} lessons={lessons} onClose={close} />
      ) : null}
      {modal && modal.kind === 'import' ? (
        <ImportPlaylistModal open subjects={subjects} lessons={lessons} onClose={close} onDone={(id) => setOpenSub(id)} />
      ) : null}
      <Modal open={!!modal && modal.kind === 'delete'} onClose={close} label="Delete lesson">
        {modal && modal.kind === 'delete' ? (
          <>
            <h3>Delete lesson {modal.number}?</h3>
            <p style={{ margin: '6px 0 0' }}><b>{modal.lesson.t}</b> will be removed from the Academy{sourceOf(modal.lesson) ? ', together with its video link' : ''}.</p>
            <p className="small muted" style={{ margin: '8px 0 0' }}>Agents&apos; progress on this lesson is removed too. The lessons below it move up one place. This can&apos;t be undone.</p>
            <div className="row">
              <button type="button" className="btn" data-close>Cancel</button>
              <button type="button" className="btn danger" onClick={async () => {
                try { await deleteLesson(modal.lesson.id); toast('Lesson deleted.'); } catch (e) { toast('Could not delete: ' + e.message); }
                close();
              }}>Delete lesson</button>
            </div>
          </>
        ) : null}
      </Modal>
      <Modal open={!!modal && (modal.kind === 'copy' || modal.kind === 'skipped')} onClose={close} label="Copy the Academy">
        {modal && modal.kind === 'copy' ? (
          <>
            <h3>Copy the Academy from the old version?</h3>
            <p style={{ margin: '6px 0 0' }}>This copies every subject and lesson, and each agent&apos;s progress, from the old version into the new one.</p>
            <p className="small muted" style={{ margin: '8px 0 0' }}>The old version is not changed. Running it again copies the same things again; nothing is doubled.</p>
            <div className="row">
              <button type="button" className="btn" data-close>Cancel</button>
              <button type="button" className="btn primary" disabled={busy} onClick={copyOld}>{busy ? 'Copying…' : 'Copy now'}</button>
            </div>
          </>
        ) : modal && modal.kind === 'skipped' ? (
          <>
            <h3>Some progress wasn&apos;t copied</h3>
            <p style={{ margin: '6px 0 0' }}>These names in the old version don&apos;t match anyone invited under Agents, so their progress was left out:</p>
            <ul className="small">{modal.names.map((n) => <li key={n}>{n}</li>)}</ul>
            <p className="small muted" style={{ margin: 0 }}>Invite them (or fix the name to match), then copy again.</p>
            <div className="row"><button type="button" className="btn primary" data-close>OK</button></div>
          </>
        ) : null}
      </Modal>
    </>
  );
}
