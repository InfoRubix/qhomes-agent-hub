'use client';
// One listing in the grid. Tap it for the details.
import Photo from '../Photo';
import House from './House';
import { Facts } from './Facts';
import { LCAT_CHIP, STATUS_CHIP, catOf, rm } from '@/lib/listings';
import { COB_SHARES } from '@/lib/cobroke';

// taken: the open co-broke record if an agent accepted it. me: my gmail. onAccept: accept an open listing.
export default function ListingCard({ l, mine, request, taken, me, onOpen, onEdit, onShare, onAccept, onRelease, fav, onFav }) {
  const rq = request;
  const share = COB_SHARES.includes(+l.cobShare) ? +l.cobShare : 50;
  let action;
  if (mine) {
    action = (
      <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className="chip navy">Your listing</span>
        {taken && <span className="chip good" data-coagent={l.id}>Co-agent: {taken.fromName} · {100 - taken.share} / {taken.share}</span>}
        {taken && onRelease && <button type="button" className="btn sm ghost" data-cobrel={l.id} onClick={onRelease}>Remove co-agent</button>}
        <button type="button" className="btn sm" data-lstedit={l.id} onClick={onEdit}>Edit</button>
        {l.status === 'Active' && <button type="button" className="btn sm" onClick={onShare}>Share</button>}
      </span>
    );
  } else if (taken && taken.from === me) {
    action = <span className="chip good" data-cobmine={l.id}>You are the co-agent · {taken.share}% to you</span>;
  } else if (taken) {
    action = <span className="chip info" data-cobtaken={l.id}>Co-broke taken by {taken.fromName}</span>;
  } else if (rq && rq.state === 'approved') {
    action = <span className="chip good">Co-broke approved</span>;
  } else if (l.cob && l.status === 'Active' && onAccept) {
    action = <button type="button" className="btn sm primary" data-cobok={l.id} onClick={onAccept}>Accept co-broke · {share}% to you</button>;
  } else {
    action = <span className="small muted">{l.cob ? '' : 'Not open for co-broke'}</span>;
  }
  const open = (e) => { if (!e.target.closest('button,a,select,input,label')) onOpen(); };
  return (
    <article className="card lcard" data-lview={l.id} style={{ cursor: 'pointer' }} onClick={open}>
      <div className="photo">
        <span className={'chip ' + (STATUS_CHIP[l.status] || 'navy')}>{l.status}</span>
        {l.ph && l.ph.length ? <Photo id={l.ph[0]} thumb alt={l.title} /> : <House hue={l.hue} />}
        {l.ph && l.ph.length > 1 && <span className="phcount">{l.ph.length} photos</span>}
        {onFav && <button type="button" className={'favbtn' + (fav ? ' on' : '')} data-fav={l.id} aria-pressed={!!fav} aria-label={fav ? 'Remove from favourites' : 'Add to favourites'} onClick={onFav}>{fav ? '♥' : '♡'}</button>}
      </div>
      <div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}><span className={'chip ' + LCAT_CHIP[catOf(l)]} data-cat>{catOf(l)}</span>{l.grade && <span className="chip navy" data-grade>Grade {l.grade}</span>}</div>
        <div className="price num">{rm(l.price, l.rent)}</div>
        <b>{l.title}</b>
        <div className="small muted">{l.type} · {l.rent ? 'For rent' : 'For sale'}{l.area ? ' · ' + l.area : ''}</div>
        {l.desc && <div className="small lddesc">{l.desc}</div>}
        {mine && l.status === 'Rejected' && (
          <div className="small" style={{ color: 'var(--bad)', marginTop: 4 }}>
            HQ declined this listing{l.why ? ': ' + l.why : ''}. Press Edit to fix it and send it again.
          </div>
        )}
      </div>
      <Facts l={l} date />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <span className="small muted">Listed by {l.agentName}</span>{action}
      </div>
      {l.cob && !mine && !taken && <span className="chip gold" style={{ alignSelf: 'flex-start' }}>Open for co-broke · split {100 - share} / {share}</span>}
    </article>
  );
}
