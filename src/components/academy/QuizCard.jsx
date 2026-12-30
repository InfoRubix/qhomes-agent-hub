'use client';
// The one-question quiz under a watched lesson.
import { useState } from 'react';

export default function QuizCard({ quiz, onPass }) {
  const [pick, setPick] = useState(null);
  const [msg, setMsg] = useState(null);
  const q = quiz || { question: 'Ready?', answers: ['Yes'], correct: 0 };
  const submit = (e) => {
    e.preventDefault();
    if (pick == null) { setMsg({ t: 'Pick an answer first.', c: 'var(--warn)' }); return; }
    if (pick === q.correct) onPass();
    else setMsg({ t: 'Not quite. Rewatch the part on this and try again.', c: 'var(--bad)' });
  };
  return (
    <form className="card quiz" onSubmit={submit}>
      <h3>Quick check</h3>
      <p style={{ margin: '6px 0 0' }}>{q.question}</p>
      {q.answers.map((o, k) => (
        <label key={k}><input type="radio" name="q" checked={pick === k} onChange={() => { setPick(k); setMsg(null); }} /> {o}</label>
      ))}
      <div style={{ marginTop: 12, display: 'flex', gap: 10, alignItems: 'center' }}>
        <button className="btn primary" type="submit">Submit answer</button>
        {msg ? <span className="small" style={{ color: msg.c }}>{msg.t}</span> : null}
      </div>
    </form>
  );
}
