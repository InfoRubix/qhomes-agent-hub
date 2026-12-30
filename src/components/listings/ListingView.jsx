'use client';
// Listing details pop-up.
import { useEffect, useState } from 'react';
import Modal from '../Modal';
import Gallery from './Gallery';
import { FactList } from './Facts';
import { fmtDate } from '@/lib/dates';
import { LCAT_CHIP, STATUS_CHIP, catOf, getOwnerContact, psfOf, rm } from '@/lib/listings';
import { firmLine } from '@/lib/publicPage';

export default function ListingView({ l, user, mine, canCobroke, agentRen, firm, onClose, onEdit, onShare, onCobroke, fav, onFav }) {
  const [owner, setOwner] = useState(null);
  const hq = user.role === 'hq';
  useEffect(() => {
    setOwner(null);
    if (l && (mine || hq)) getOwnerContact(l.id).then(setOwner).catch(() => {});
  }, [l, mine, hq]);
  if (!l) return <Modal open={false} onClose={onClose} />;
  const p = psfOf(l);
  return (
    <Modal open={!!l} onClose={onClose} size="wide" label={l.title}>
      <Gallery ph={l.ph} title={l.title} hue={l.hue} />
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div>
          <div className="price num" style={{ fontSize: 24 }}>{rm(l.price, l.rent)}</div>
          {!!p && <div className="small muted num">RM{p.toLocaleString()} per sq ft</div>}
        </div>
        <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span className={'chip ' + LCAT_CHIP[catOf(l)]}>{catOf(l)}</span>
          {l.grade && <span className="chip navy">Grade {l.grade}</span>}
          <span className={'chip ' + (STATUS_CHIP[l.status] || 'navy')}>{l.status}</span>
        </span>
      </div>
      <h3 style={{ margin: 0 }}>{l.title}</h3>
      {l.desc && <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{l.desc}</p>}
      <FactList l={l} />
      <p className="small muted" style={{ margin: 0 }}>
        Marketed by <b>{l.agentName}</b>{agentRen ? ' (' + agentRen + ')' : ''} · {firmLine(firm)}{l.date ? ' · listed ' + fmtDate(l.date) : ''}
      </p>
      {(mine || hq) && owner && (owner.name || owner.phone) && (
        <div className="card" style={{ background: '#f7f8fb', padding: 12 }}>
          <div className="small muted">Owner (only {mine ? 'you' : 'the agent'} and HQ see this)</div>
          <b>{owner.name}</b>{owner.phone && <> · <a href={'tel:' + owner.phone.replace(/[^\d+]/g, '')}>{owner.phone}</a></>}
        </div>
      )}
      <div className="row">
        {mine && <button type="button" className="btn" onClick={onEdit}>Edit</button>}
        {mine && l.status === 'Active' && <button type="button" className="btn" onClick={onShare}>Share with a client</button>}
        {canCobroke && <button type="button" className="btn gold" id="lvCob" onClick={onCobroke}>Accept co-broke</button>}
        {onFav && <button type="button" className="btn" id="lvFav" aria-pressed={!!fav} onClick={onFav}>{fav ? '♥ Saved to favourites' : '♡ Add to favourites'}</button>}
        <button type="button" className="btn primary" data-close>Close</button>
      </div>
    </Modal>
  );
}
