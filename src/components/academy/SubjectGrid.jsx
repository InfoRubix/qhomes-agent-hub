'use client';
// The agent's list of subjects, with a "Continue where you left off" card on top.
import Icon from '@/components/Icon';
import YtThumb from './YtThumb';
import { isDone, lessonsIn, recOf, subjectLength } from '@/lib/academy';

export default function SubjectGrid({ subjects, lessons, progress, current, onOpen }) {
  const curRec = current && recOf(progress, current);
  const resume = current && curRec && curRec.prog > 0 && !isDone(current, curRec) && subjects.find((s) => s.id === current.sub);
  return (
    <>
      {resume ? (
        <div className="card" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div className="small muted">Continue where you left off</div>
            <b>{current.t}</b>
            <div className="small muted">{resume.name} · {curRec.prog}% watched</div>
          </div>
          <button type="button" className="btn gold" onClick={() => onOpen(resume.id, current.id)}>Resume</button>
        </div>
      ) : null}
      <p className="muted" style={{ margin: 0 }}>Pick a subject to see its videos.</p>
      <div className="grid g3">
        {subjects.map((sb) => {
          const ix = lessonsIn(lessons, sb.id), n = ix.length;
          const d = ix.filter((l) => isDone(l, recOf(progress, l))).length;
          const started = ix.some((l) => (recOf(progress, l) || {}).prog > 0);
          const first = ix[0], len = subjectLength(lessons, sb.id);
          return (
            <button type="button" className="card subcard" key={sb.id} onClick={() => onOpen(sb.id)}>
              {first && first.yt ? <YtThumb id={first.yt} hd /> : <div className="subph"><Icon name="play" /></div>}
              <b className="subname">{sb.name}</b>
              {sb.desc ? <span className="small muted">{sb.desc}</span> : null}
              <span className="small muted">{n} video{n === 1 ? '' : 's'}{len ? ' · ' + len : ''}{sb.order ? ' · in order' : ''}</span>
              <div className="bar gold"><i style={{ width: Math.round(d / n * 100) + '%' }} /></div>
              <span className={'small' + (d === n ? '' : ' muted')} style={d === n ? { color: 'var(--good)', fontWeight: 600 } : undefined}>
                {d === n ? '✓ Complete' : d + ' of ' + n + ' done'}
              </span>
              <span className={'btn sm' + (d === n ? '' : ' gold')} style={{ alignSelf: 'flex-start' }}>
                {d === n ? 'Review' : started ? 'Continue' : 'Start'}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
