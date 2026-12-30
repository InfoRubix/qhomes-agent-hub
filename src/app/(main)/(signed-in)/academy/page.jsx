'use client';
// /academy: the agent's Video Academy. Subjects → lessons → video (or website link) → quiz.
// Progress saves by itself to progress/{gmail} while the agent watches.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { useToast } from '@/components/Toast';
import SubjectGrid from '@/components/academy/SubjectGrid';
import QuizCard from '@/components/academy/QuizCard';
import YouTubeLesson from '@/components/academy/YouTubeLesson';
import { useAuth } from '@/lib/auth';
import { fmtDate } from '@/lib/dates';
import { clock, linkHost } from '@/lib/youtube';
import {
  firstOpenIn, isDone, isLocked, lessonLength, lessonsIn, recOf, saveCurrentLesson, saveLessonProgress,
  sourceOf, useAcademy, useProgress,
} from '@/lib/academy';

const relDay = (d) => {
  const n = Math.round((new Date() - new Date(d + 'T00:00:00')) / 864e5);
  return n === 0 ? 'today' : n === 1 ? 'yesterday' : n > 1 && n < 7 ? n + ' days ago' : fmtDate(d);
};

export default function AcademyPage() {
  const { user } = useAuth();
  const toast = useToast();
  const { loading, error, subjects: allSubjects, lessons } = useAcademy();
  const saved = useProgress(user.email);
  // Changes made on this screen show straight away, before Firestore confirms them.
  const [local, setLocal] = useState({});
  const [subId, setSubId] = useState(undefined); // undefined = not decided yet, null = subject list
  const [curId, setCurId] = useState(null);
  const [opened, setOpened] = useState(() => new Set()); // website lessons opened this visit

  const progress = useMemo(() => {
    const ls = { ...((saved && saved.lessons) || {}) };
    Object.entries(local).forEach(([id, r]) => { ls[id] = { ...(ls[id] || {}), ...r }; });
    return { ...(saved || {}), lessons: ls };
  }, [saved, local]);

  const subjects = useMemo(() => allSubjects.filter((s) => lessonsIn(lessons, s.id).length), [allSubjects, lessons]);
  const ready = !loading && saved !== null;

  // First visit: open the only subject, and the lesson the agent was on (or the first unfinished one).
  useEffect(() => {
    if (!ready || subId !== undefined) return;
    const cur = lessons.find((l) => l.id === saved.current);
    setSubId(subjects.length === 1 ? subjects[0].id : null);
    if (cur) setCurId(isDone(cur, recOf(progress, cur)) ? (firstOpenIn(lessons, cur.sub, progress) || cur).id : cur.id);
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- saving ---------- */
  const pending = useRef(null); // { lesson, change } waiting to be saved
  const timer = useRef(null);
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    saveLessonProgress(user.email, p.lesson, recOf(progressRef.current, p.lesson), p.change, p.lesson.id)
      .catch((e) => toast('Could not save your progress: ' + e.message));
  }, [user.email, toast]);
  const queue = useCallback((lesson, change, now) => {
    if (pending.current && pending.current.lesson.id !== lesson.id) flush();
    pending.current = { lesson, change: { ...(pending.current ? pending.current.change : {}), ...change } };
    clearTimeout(timer.current);
    if (now) flush(); else timer.current = setTimeout(flush, 3000);
  }, [flush]);
  useEffect(() => {
    const onHide = () => flush();
    window.addEventListener('pagehide', onHide);
    const onVis = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { window.removeEventListener('pagehide', onHide); document.removeEventListener('visibilitychange', onVis); flush(); };
  }, [flush]);

  if (error) return <div className="card"><h3>Could not open the Academy</h3><p className="muted">{error.code === 'permission-denied' ? 'No permission. The new firestore.rules must be published in Firebase.' : error.message}</p></div>;
  if (!ready || subId === undefined) return <div className="muted" style={{ padding: 24 }}>Loading…</div>;
  if (!lessons.length) {
    return <div className="card"><h3>No lessons yet</h3><p className="muted" style={{ margin: '6px 0 0' }}>HQ has not added any onboarding lessons yet. They will appear here when HQ adds them.</p></div>;
  }

  const openSubject = (sid, lessonId) => {
    const c = lessons.find((l) => l.id === (lessonId || curId));
    const keep = lessonId || (c && c.sub === sid && !isDone(c, recOf(progress, c)));
    const target = keep ? c : firstOpenIn(lessons, sid, progress);
    setSubId(sid);
    if (target) setCurId(target.id);
    window.scrollTo(0, 0);
  };

  const current = lessons.find((l) => l.id === curId);
  if (!subId || !subjects.some((s) => s.id === subId)) {
    return <SubjectGrid subjects={subjects} lessons={lessons} progress={progress} current={current} onOpen={openSubject} />;
  }

  const sb = subjects.find((s) => s.id === subId);
  const IX = lessonsIn(lessons, subId);
  const cur = current && current.sub === subId ? current : firstOpenIn(lessons, subId, progress);
  const rec = recOf(progress, cur) || { prog: 0, quiz: false };
  const pos = IX.indexOf(cur), n = IX.length;
  const watched = rec.prog >= 90, needQuiz = cur.quiz && !rec.quiz, src = sourceOf(cur);

  const choose = (l) => { flush(); setCurId(l.id); saveCurrentLesson(user.email, l.id).catch(() => {}); };
  const setLocalRec = (l, change) => setLocal((m) => ({ ...m, [l.id]: { ...(m[l.id] || {}), ...change } }));
  const finished = (l, r) => {
    if (!l.quiz) toast('Lesson complete and saved. The next lesson is unlocked.');
    else if (!r.quiz) toast('Watched. The quiz is ready below the video.');
  };
  const onVideoProgress = (pct) => {
    const before = (recOf(progressRef.current, cur) || {}).prog || 0;
    setLocalRec(cur, { prog: pct });
    queue(cur, { prog: pct }, pct >= 90 && before < 90);
    if (pct >= 90 && before < 90) finished(cur, rec);
  };
  const onVideoStop = (sec, leaving) => {
    flush();
    const p = (recOf(progressRef.current, cur) || {}).prog || 0;
    if (!leaving && p < 90 && sec > 5) toast('Saved at ' + clock(sec) + ' (' + p + '%). Next time you carry on from here.');
  };
  const passQuiz = () => {
    setLocalRec(cur, { quiz: true });
    queue(cur, { quiz: true }, true);
    toast('Correct, quiz passed and saved.' + (IX[IX.length - 1] !== cur ? ' The next lesson is now unlocked.' : ''));
  };
  const linkDone = () => {
    setLocalRec(cur, { prog: 100 });
    queue(cur, { prog: 100 }, true);
    finished(cur, rec);
  };

  const resumeNote = () => {
    const last = rec.w ? relDay(rec.w) : '';
    if (rec.prog >= 90) return <p className="small" style={{ margin: '8px 0 0', color: 'var(--good)' }}>✓ Watched{rec.d ? ' on ' + fmtDate(rec.d) : ''}. Your progress is saved.</p>;
    if (rec.prog > 0) {
      return (
        <p className="small" style={{ margin: '8px 0 0' }}>
          {cur.secs ? <b>You stopped at about {clock((rec.prog / 100) * cur.secs)}</b> : <b>You stopped part-way</b>} ({rec.prog}% watched){last ? ', last watched ' + last : ''}. Press play to carry on from there.
        </p>
      );
    }
    return <p className="small muted" style={{ margin: '8px 0 0' }}>Your progress saves by itself as you watch. If you stop or close the page part-way, it is recorded and you carry on from the same spot next time.</p>;
  };

  return (
    <>
      {subjects.length > 1 ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn sm" onClick={() => { flush(); setSubId(null); window.scrollTo(0, 0); }}>← All subjects</button>
          <b style={{ fontSize: 16 }}>{sb.name}</b>
        </div>
      ) : null}
      <div className="split">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {src && src.kind === 'url' ? (
            <div className="player" aria-label="Lesson link">
              <div style={{ textAlign: 'center', padding: '0 24px', maxWidth: 460 }}>
                <b>This lesson is on {linkHost(src.url)}</b>
                <div className="small" style={{ opacity: 0.85, margin: '6px 0 14px' }}>It opens in a new tab. Come back here when you have finished it.</div>
                <a className="btn gold" href={src.url} target="_blank" rel="noopener noreferrer"
                  onClick={() => setOpened((s) => new Set(s).add(cur.id))}>Open lesson ↗</a>
              </div>
              <div className="ttl">
                <div><div className="small" style={{ color: 'var(--gold)' }}>Lesson {pos + 1} of {n}</div><b>{cur.t}</b></div>
                <span className="small num">{rec.prog >= 90 ? 'Finished' : 'Not finished yet'}</span>
              </div>
            </div>
          ) : src ? (
            <>
              <YouTubeLesson key={cur.id} lesson={cur} startPct={rec.prog} onProgress={onVideoProgress} onStop={onVideoStop} />
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
                <span className="small muted">Lesson {pos + 1} of {n} · YouTube</span>
                <span className="small num">{rec.prog}% watched</span>
              </div>
            </>
          ) : (
            <div className="player" aria-label="Video player">
              <span className="wm">QHomes Realty</span>
              <div style={{ textAlign: 'center', padding: '0 24px', maxWidth: 420 }}>
                <b>Video not added yet</b>
                <div className="small" style={{ opacity: 0.8, marginTop: 6 }}>HQ has not added the video for this lesson. Check back later.</div>
              </div>
              <div className="ttl">
                <div><div className="small" style={{ color: 'var(--gold)' }}>Lesson {pos + 1} of {n}</div><b>{cur.t}</b></div>
                <span className="small num">{rec.prog}% watched</span>
              </div>
            </div>
          )}
          <div className="bar gold"><i style={{ width: rec.prog + '%' }} /></div>
          <div className="card">
            <h3>{cur.t}</h3>
            <p className="muted" style={{ margin: '6px 0 12px' }}>{cur.d || ''}</p>
            <p className="small muted" style={{ margin: 0 }}>
              {src && src.kind === 'url' ? 'Open the lesson, go through it, then tap "I\'ve finished this lesson".' : 'Skipping ahead is turned off. The lesson counts as watched at 90%.'}
              {cur.quiz ? ' Then pass the short quiz to unlock the next one.' : ''}
            </p>
            {src && src.kind === 'yt' ? resumeNote() : null}
            <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
              {!watched && src && src.kind === 'url' ? (
                <>
                  <button type="button" className="btn primary" disabled={!opened.has(cur.id)} title={opened.has(cur.id) ? undefined : 'Open the lesson first'} onClick={linkDone}>
                    I&apos;ve finished this lesson
                  </button>
                  {opened.has(cur.id) ? null : <span className="small muted" style={{ alignSelf: 'center' }}>Open the lesson first.</span>}
                </>
              ) : null}
              {watched && needQuiz ? <span className="chip info">Watched. Quiz below</span> : null}
              {watched && !needQuiz ? <span className="chip good">Completed · progress saved</span> : null}
              {watched && !needQuiz && pos < n - 1 ? (
                <button type="button" className="btn gold" onClick={() => choose(IX[pos + 1])}>Go to lesson {pos + 2}</button>
              ) : null}
              {watched && !needQuiz && pos === n - 1 && IX.every((l) => isDone(l, recOf(progress, l))) ? <span className="chip good">Subject complete</span> : null}
              {watched && !needQuiz && pos === n - 1 && subjects.length > 1 ? (
                <button type="button" className="btn" onClick={() => setSubId(null)}>Back to all subjects</button>
              ) : null}
            </div>
          </div>
          {watched && needQuiz ? <QuizCard key={cur.id} quiz={cur.q} onPass={passQuiz} /> : null}
        </div>
        <div className="card">
          <div className="hd">
            <h3>{sb.name}</h3>
            <span className="chip navy num">{IX.filter((l) => isDone(l, recOf(progress, l))).length} / {n}</span>
          </div>
          {IX.map((l, k) => {
            const r = recOf(progress, l) || {}, done = isDone(l, r), locked = isLocked(l, sb, lessons, progress);
            const cls = done ? 'done' : locked ? 'locked' : l === cur ? 'current' : '';
            const meta = [lessonLength(l, false), l.quiz ? 'quiz' : ''].filter(Boolean).join(' · ');
            return (
              <button type="button" key={l.id} className={'lesson ' + cls} disabled={locked} aria-disabled={locked || undefined} onClick={() => !locked && choose(l)}>
                <div className="n">{done ? <Icon name="check" /> : k + 1}</div>
                <div className="t">
                  <b>{l.t}</b>
                  <span className={'small' + (locked ? '' : ' muted')}>{meta}{locked ? ' · locked' : ''}{done && r.d ? ' · done ' + fmtDate(r.d) : ''}</span>
                </div>
                {locked ? <Icon name="lock" /> : done ? <span className="chip good">Done</span> : r.prog ? <span className="chip warn num">{r.prog}%</span> : null}
              </button>
            );
          })}
          {sb.desc ? <p className="small muted" style={{ margin: '14px 0 0' }}>{sb.desc}</p> : null}
        </div>
      </div>
    </>
  );
}
