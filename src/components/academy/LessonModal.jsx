'use client';
// HQ: add a lesson, or edit everything about one (title, subject, video link, quiz).
/* eslint-disable @next/next/no-img-element */
import { useState } from 'react';
import Modal from '@/components/Modal';
import { useToast } from '@/components/Toast';
import { removeVideo, saveLesson } from '@/lib/academy';
import { linkHost, okUrl, thumb, ytId } from '@/lib/youtube';

export default function LessonModal({ open, lesson, number, subjectId, subjects, lessons, onClose }) {
  const toast = useToast();
  const l = lesson;
  const [t, setT] = useState(l ? l.t : '');
  const [d, setD] = useState(l ? l.d || '' : '');
  const [sub, setSub] = useState(l ? l.sub : subjectId || (subjects[0] && subjects[0].id));
  const [link, setLink] = useState(l && l.yt ? 'https://youtu.be/' + l.yt : (l && l.url) || '');
  const [hasQ, setHasQ] = useState(l ? !!l.quiz : true);
  const [question, setQuestion] = useState((l && l.q && l.q.question) || '');
  const [answers, setAnswers] = useState((l && l.q && l.q.answers) || ['', '', '']);
  const [correct, setCorrect] = useState((l && l.q && l.q.correct) || 0);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const id = ytId(link), url = okUrl(link);

  const save = async () => {
    const title = t.trim();
    if (!title) { setErr('Give the lesson a title.'); return; }
    let vid = {};
    if (id) vid = { yt: id };
    else if (url) vid = { url };
    else if (link.trim() || !l) { setErr(link.trim() ? 'Paste the full link, starting with https://' : 'Paste the video link.'); return; }
    let q = null;
    if (hasQ) {
      if (!question.trim()) { setErr('Write the quiz question, or untick "' + (l ? 'Has a quiz' : 'Add a quiz') + '".'); return; }
      if (answers.some((a) => !a.trim())) { setErr('Fill in all three answers.'); return; }
      q = { question: question.trim(), answers: answers.map((a) => a.trim()), correct };
    }
    const data = { t: title, d: d.trim(), sub, quiz: hasQ, q: q || null };
    if (l) {
      const sameVideo = (vid.yt && vid.yt === l.yt) || (vid.url && vid.url === l.url);
      // a new video means a new length (measured again on the Academy page)
      Object.assign(data, { yt: vid.yt || null, url: vid.url || null });
      if (!sameVideo) data.secs = null;
      if (sub !== l.sub) data.pos = Date.now(); // moved to another subject: put it at the end
    } else Object.assign(data, vid);
    setBusy(true);
    try {
      await saveLesson(lessons, l && l.id, data);
      toast(l ? 'Lesson ' + number + ' saved.' : 'Lesson added at the end of the subject.');
      onClose();
    } catch (e) { setErr('Could not save: ' + e.message); setBusy(false); }
  };
  const clearVideo = async () => {
    setBusy(true);
    try { await removeVideo(l.id); toast('Video removed from lesson ' + number + '.'); onClose(); }
    catch (e) { setErr('Could not remove: ' + e.message); setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} label={l ? 'Edit lesson' : 'Add lesson'}>
      <h3>{l ? 'Edit lesson ' + number : 'Add lesson'}</h3>
      <label className="field">Lesson title<input value={t} onChange={(e) => setT(e.target.value)} placeholder="e.g. Handling price objections" /></label>
      <label className="field">Short description (optional)<input value={d} onChange={(e) => setD(e.target.value)} placeholder="What the agent will learn" /></label>
      <label className="field">Subject
        <select value={sub} onChange={(e) => setSub(e.target.value)}>
          {subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </label>
      <label className="field">Video link
        <input inputMode="url" value={link} onChange={(e) => { setLink(e.target.value); setErr(''); }} placeholder="Paste a YouTube link, playlist or any https:// link" />
      </label>
      <div className="ytprev">
        {id ? (
          <><img src={thumb(id)} alt="Video thumbnail" /><span className="small chip good">YouTube video · plays in the app and progress is tracked</span></>
        ) : !link.trim() ? null : url ? (
          <>
            <span className="small chip info">{/[?&]list=/.test(link) ? 'YouTube playlist' : 'Link to ' + linkHost(url)} · opens in a new tab</span>
            <span className="small muted">Agents tap &quot;Open lesson&quot;, then &quot;I&apos;ve finished this lesson&quot; when done. The app can&apos;t see how much they watched there.</span>
          </>
        ) : <span className="small" style={{ color: 'var(--warn)' }}>Paste the full link, starting with https://</span>}
      </div>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, marginTop: 10 }}>
        <input type="checkbox" checked={hasQ} onChange={(e) => setHasQ(e.target.checked)} /> {l ? 'Has a quiz' : 'Add a quiz'}
      </label>
      {hasQ ? (
        <div className="eqz">
          <label className="field">Quiz question<input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="e.g. Who approves a co-broke split?" /></label>
          <span className="small muted">Answers: tick the correct one.</span>
          {[0, 1, 2].map((k) => (
            <div key={k} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="radio" name="lmCorrect" aria-label={'Answer ' + (k + 1) + ' is correct'} checked={correct === k} onChange={() => setCorrect(k)} />
              <input style={{ flex: 1 }} value={answers[k] || ''} placeholder={'Answer ' + (k + 1)}
                onChange={(e) => setAnswers((a) => a.map((x, j) => (j === k ? e.target.value : x)))} />
            </div>
          ))}
        </div>
      ) : null}
      <p className="small" style={{ color: 'var(--bad)', margin: '8px 0 0' }} role="alert">{err}</p>
      <div className="row">
        {l && (l.yt || l.url) ? <button type="button" className="btn" style={{ marginRight: 'auto' }} onClick={clearVideo} disabled={busy}>Remove video</button> : null}
        <button type="button" className="btn" data-close>Cancel</button>
        <button type="button" className="btn primary" onClick={save} disabled={busy}>{l ? 'Save changes' : 'Add to subject'}</button>
      </div>
    </Modal>
  );
}
