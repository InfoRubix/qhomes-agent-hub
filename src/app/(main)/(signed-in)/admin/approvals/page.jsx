'use client';
// /admin/approvals: HQ approves new listings and QHomeProp bio changes.
import { useEffect, useState } from 'react';
import Modal from '@/components/Modal';
import { useToast } from '@/components/Toast';
import ListingView from '@/components/listings/ListingView';
import { useAuth } from '@/lib/auth';
import { relDay } from '@/lib/dates';
import { approveListing, declineListing, rm, usePendingListings } from '@/lib/listings';
import { approveBio, declineBio, usePendingBios } from '@/lib/profile';
import { publishPageOf, useFirm } from '@/lib/publicPage';

function DeclineModal({ item, onClose, onSend }) {
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (item) { setWhy(''); setBusy(false); } }, [item]);
  return (
    <Modal open={!!item} onClose={onClose} label="Decline">
      <h3>Decline this listing?</h3>
      <p className="small muted" style={{ margin: 0 }}>{item ? item.title + ' · ' + item.agentName : ''}</p>
      <label className="field" htmlFor="dcWhy">Reason for the agent (optional)
        <input id="dcWhy" maxLength={200} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="e.g. Please add photos and the land area" />
      </label>
      <div className="row">
        <button type="button" className="btn" data-close>Cancel</button>
        <button type="button" className="btn danger" id="dcSend" disabled={busy} onClick={async () => { setBusy(true); await onSend(why.trim()); }}>Decline</button>
      </div>
    </Modal>
  );
}

export default function ApprovalsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const firm = useFirm();
  const listings = usePendingListings();
  const bios = usePendingBios();
  const [view, setView] = useState(null);
  const [decline, setDecline] = useState(null);
  const fail = (e) => toast(e.code === 'permission-denied' ? 'Not allowed. HQ needs to publish the new firestore.rules.' : 'Something went wrong: ' + e.message);

  const okListing = async (l) => {
    try {
      await approveListing(l);
      toast('Listing approved.');
      publishPageOf(l.agent).catch((e) => console.warn(e));
    } catch (e) { fail(e); }
  };
  const noListing = async (why) => {
    try { await declineListing(decline, why); toast('Listing declined. ' + String(decline.agentName || '').split(' ')[0] + ' will see the reason.'); setDecline(null); }
    catch (e) { fail(e); setDecline(null); }
  };
  const okBio = async (p) => {
    try { await approveBio(p); toast('Bio approved.'); publishPageOf(p.id).catch((e) => console.warn(e)); } catch (e) { fail(e); }
  };
  const noBio = (p) => declineBio(p).then(() => toast('Bio declined.'), fail);

  const items = [
    ...(listings || []).map((l) => ({ key: 'l' + l.id, kind: 'Listing', at: l.at || 0, l })),
    ...(bios || []).map((p) => ({ key: 'b' + p.id, kind: 'QHomeProp bio', at: p.bioAt || 0, p })),
  ].sort((a, b) => b.at - a.at);
  const loading = listings === null || bios === null;

  return (
    <div className="card">
      <div className="hd"><h3>Approvals</h3><span className="chip navy num">{items.length} waiting</span></div>
      {loading ? <p className="muted">Loading…</p> : !items.length ? <p className="muted">Nothing waiting. All caught up.</p> : (
        <ul className="list-reset">
          {items.map((it) => it.l ? (
            <li className="task appr" key={it.key}>
              <span className="chip info">Listing</span>
              <span className="tname">
                <button type="button" className="linkbtn" style={{ background: 'none', border: 0, padding: 0, font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer', textDecoration: 'underline' }}
                  onClick={() => setView(it.l)}>{it.l.title}, {rm(it.l.price, it.l.rent)}</button>
                <div className="small muted">{it.l.agentName}{it.l.date ? ' · ' + relDay(it.l.date) : ''}{it.l.ph && it.l.ph.length ? ` · ${it.l.ph.length} photo${it.l.ph.length === 1 ? '' : 's'}` : ' · no photos'}</div>
              </span>
              <button type="button" className="btn sm primary" data-appr={it.key} onClick={() => okListing(it.l)}>Approve</button>
              <button type="button" className="btn sm ghost" data-decl={it.key} onClick={() => setDecline(it.l)}>Decline</button>
            </li>
          ) : (
            <li className="task appr" key={it.key}>
              <span className="chip navy">QHomeProp bio</span>
              <span className="tname">New bio for {it.p.name}
                <div className="small" style={{ margin: '4px 0' }}>&ldquo;{it.p.bioPending}&rdquo;</div>
                <div className="small muted">{it.p.bio ? 'Replaces: “' + it.p.bio + '”' : 'First bio'}</div>
              </span>
              <button type="button" className="btn sm primary" data-appr={it.key} onClick={() => okBio(it.p)}>Approve</button>
              <button type="button" className="btn sm ghost" data-decl={it.key} onClick={() => noBio(it.p)}>Decline</button>
            </li>
          ))}
        </ul>
      )}
      <ListingView l={view} user={user} mine={false} canCobroke={false} firm={firm} onClose={() => setView(null)} />
      <DeclineModal item={decline} onClose={() => setDecline(null)} onSend={noListing} />
    </div>
  );
}
