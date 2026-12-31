'use client';
// Agents' Challenges page: "Winners announced" cards (newest first, from the last 60 days).
import Photo from '@/components/Photo';
import { fmtDate } from '@/lib/dates';
import PosterDownload from './PosterDownload';

const DAYS = 60;
const ORD = ['1st', '2nd', '3rd'];
const ordinal = (n) => ORD[n - 1] || n + 'th';

export default function Announcements({ list, user }) {
  const since = Date.now() - DAYS * 864e5;
  const shown = (list || []).filter((c) => c.announce && c.announce.at >= since && (c.winners || []).length)
    .sort((a, b) => b.announce.at - a.announce.at);
  if (!shown.length) return null;
  return (
    <div className="annlist" id="annList">
      {shown.map((c) => {
        const a = c.announce, me = (c.winners || []).findIndex((w) => w.email === user.email);
        return (
          <article key={c.id} className="card annc" data-annc={c.id}>
            {me >= 0 && <div className="annme" data-annme>🎉 Congratulations, {String(user.name || '').split(' ')[0] || 'you'}! You are {(c.winners.length > 1 ? 'in ' + ordinal(me + 1) + ' place' : 'the winner')} of {c.name}.</div>}
            <div className={'chtop' + (a.poster ? ' has' : '')}>
              {a.poster && <div className="chposter chthumb"><Photo id={a.poster} alt={c.name + ' winners poster'} /><PosterDownload id={a.poster} name={c.name + ' winners'} /></div>}
              <div className="chinfo">
                <div><span className="chip gold">🏆 Winners announced</span></div>
                <div><h3>{c.name}</h3><div className="small muted">{fmtDate(new Date(a.at).toISOString().slice(0, 10))}{c.reward ? ' · ' + c.reward : ''}</div></div>
                {a.note && <p className="annnote">{a.note}</p>}
                <ol className="list-reset annw">
                  {c.winners.map((w, i) => (
                    <li key={w.email} className={w.email === user.email ? 'mine' : ''}>
                      <span className={'wplace' + (i < 3 ? ' p' + (i + 1) : '')}>{ordinal(i + 1)}</span>
                      <b>{w.name}</b>{w.team ? <span className="small muted"> · {w.team}</span> : null}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
