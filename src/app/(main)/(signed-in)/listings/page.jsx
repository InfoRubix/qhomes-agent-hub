'use client';
// /listings: all QHomes listings, co-broke, my listings, requests on my listings, my deals.
import { useMemo, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { useProfile, useDirectory } from '@/lib/profile';
import { useToast } from '@/components/Toast';
import { LIST_STATUSES, rm, useListings } from '@/lib/listings';
import { answerCobroke, answerCounter, counterCobroke, myRequestOn, requestCobroke, splitTxt, useMyCobroke } from '@/lib/cobroke';
import { useMyDeals } from '@/lib/deals';
import { useFirm } from '@/lib/publicPage';
import ListingCard from '@/components/listings/ListingCard';
import ListingModal from '@/components/listings/ListingModal';
import ListingView from '@/components/listings/ListingView';
import ShareModal from '@/components/listings/ShareModal';
import SplitModal from '@/components/listings/SplitModal';
import DealModal from '@/components/listings/DealModal';
import MyDeals from '@/components/listings/MyDeals';

const stateChip = (s) => (s === 'approved' ? 'good' : s === 'rejected' || s === 'declined' ? 'bad' : 'warn');

function Incoming({ rows, onApprove, onCounter, onReject }) {
  if (!rows.length) return <p className="muted" style={{ margin: 0 }}>No co-broke requests on your listings yet.</p>;
  return (
    <div className="tablewrap"><table className="cobtbl">
      <thead><tr><th>From</th><th>Listing</th><th>Proposed split</th><th>Note</th><th className="act"><span className="sr-only">Actions</span></th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <td><b>{r.fromName}</b><div className="small muted">{r.fromRen}</div></td>
            <td>{r.listing}</td>
            <td><span className="chip navy num">{splitTxt(r)}</span></td>
            <td className="small muted">{r.note}</td>
            <td className="act">
              {r.state === 'requested' ? (
                <div className="actbtns">
                  <button type="button" className="btn sm primary" data-acc={r.id} onClick={() => onApprove(r)}>Approve</button>
                  <button type="button" className="btn sm" data-ctr={r.id} onClick={() => onCounter(r)}>Counter</button>
                  <button type="button" className="btn sm dangerline" data-rej={r.id} onClick={() => onReject(r)}>Reject</button>
                </div>
              ) : <span className={'chip ' + stateChip(r.state)}>{r.state[0].toUpperCase() + r.state.slice(1)}</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}

export default function ListingsPage() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const toast = useToast();
  const people = useDirectory();
  const firm = useFirm();
  const { loading, error, listings } = useListings();
  const cob = useMyCobroke(user.email);
  const deals = useMyDeals(user.email);

  const [tab, setTab] = useState('all');
  const [fArea, setFArea] = useState('All');
  const [fType, setFType] = useState('All');
  const [fStatus, setFStatus] = useState('All');
  const [show, setShow] = useState(12);
  const [edit, setEdit] = useState(null);       // null | 'new' | listing
  const [view, setView] = useState(null);
  const [share, setShare] = useState(null);
  const [ask, setAsk] = useState(null);         // listing to request co-broke on
  const [counter, setCounter] = useState(null); // incoming request to counter
  const [deal, setDeal] = useState(null);       // { deal?, listing?, cobroke? }

  const renOf = useMemo(() => new Map((people || []).map((p) => [p.id, p.ren || ''])), [people]);
  const mine = (l) => l.agent === user.email;
  const reqOn = (l) => (mine(l) ? null : myRequestOn(cob.outgoing, l));
  const canAsk = (l) => {
    const rq = reqOn(l);
    return !mine(l) && user.role !== 'hq' && l.cob && l.status === 'Active' && (!rq || rq.state === 'rejected' || rq.state === 'declined');
  };
  const waiting = cob.incoming.filter((r) => r.state === 'requested').length;

  const areas = ['All', ...[...new Set(listings.map((l) => l.area).filter(Boolean))].sort()];
  let rows = listings.filter((l) => (fArea === 'All' || l.area === fArea)
    && (fType === 'All' || (fType === 'Sale' ? !l.rent : l.rent)) && (fStatus === 'All' || l.status === fStatus));
  if (tab === 'mine') rows = rows.filter(mine);
  if (tab === 'cob') rows = rows.filter((l) => l.cob && !mine(l) && l.status === 'Active');
  const shown = rows.slice(0, show);

  const pick = (t) => { setTab(t); setShow(12); };
  const fail = (e) => toast(e.code === 'permission-denied' ? 'Not allowed. HQ needs to publish the new firestore.rules.' : 'Something went wrong: ' + e.message);

  const sendRequest = async (split, note) => {
    try { await requestCobroke(user, profile && profile.ren, ask, split, note); toast('Request sent to ' + ask.agentName + '.'); setAsk(null); }
    catch (e) { fail(e); throw e; }
  };
  const sendCounter = async (mineShare) => {
    try { await counterCobroke(counter, 100 - mineShare); toast('Counter sent. Waiting for their reply.'); setCounter(null); }
    catch (e) { fail(e); throw e; }
  };
  const approve = (r) => answerCobroke(r, 'approved').then(() => toast('Co-broke approved. The split is locked and the agent gets the listing pack.'), fail);
  const reject = (r) => answerCobroke(r, 'rejected').then(() => toast('Request rejected. The agent has been told.'), fail);
  const onCounterAnswer = (r, ok) => answerCounter(r, ok).then(() => toast(ok ? 'Counter accepted. The split is locked.' : 'Counter declined.'), fail);

  const listingSaved = (msg, extra) => {
    setEdit(null); toast(msg);
    if (extra && extra.sold && !(deals || []).some((d) => d.lid === extra.sold.id)) {
      const c = cob.incoming.find((q) => q.lid === extra.sold.id && q.state === 'approved');
      setDeal({ listing: extra.sold, cobroke: c });
    }
  };

  const tabs = [['all', 'All listings'], ['cob', 'Open for co-broke'], ['mine', 'My listings'], ['req', 'Co-broke requests'], ...(user.role !== 'hq' ? [['deals', 'My deals']] : [])];

  return (
    <>
      <div className="tabs" role="tablist">
        {tabs.map(([k, label]) => (
          <button type="button" key={k} className={'tab' + (tab === k ? ' on' : '')} data-tab={k} onClick={() => pick(k)}>
            {label}{k === 'req' && waiting > 0 && <span className="tpill num" aria-label={waiting + ' new'}>{waiting}</span>}
          </button>
        ))}
      </div>

      {tab === 'deals' ? (
        <MyDeals deals={deals} email={user.email} onNew={() => setDeal({})} onOpen={(d) => setDeal({ deal: d })} />
      ) : tab === 'req' ? (
        <div className="card">
          <div className="hd"><h3>Requests on your listings</h3><span className="small muted">Owner contact is never shared with co-agents</span></div>
          <Incoming rows={cob.incoming} onApprove={approve} onReject={reject} onCounter={setCounter} />
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="filters">
              <select id="fArea" aria-label="Area" value={fArea} onChange={(e) => { setFArea(e.target.value); setShow(12); }}>{areas.map((a) => <option key={a}>{a}</option>)}</select>
              <select id="fType" aria-label="Sale or rent" value={fType} onChange={(e) => { setFType(e.target.value); setShow(12); }}>{['All', 'Sale', 'Rent'].map((a) => <option key={a}>{a}</option>)}</select>
              <select id="fStatus" aria-label="Status" value={fStatus} onChange={(e) => { setFStatus(e.target.value); setShow(12); }}>
                {LIST_STATUSES.map((a) => <option key={a} value={a}>{a === 'All' ? 'All statuses' : a}</option>)}
              </select>
            </div>
            {user.role !== 'hq' && <button type="button" className="btn gold" id="newListing" onClick={() => setEdit('new')}>+ New listing</button>}
          </div>
          {error ? <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>Could not load listings{error.code === 'permission-denied' ? ': HQ needs to publish the new firestore.rules.' : '.'}</p>
            : <p className="small muted" style={{ margin: 0 }}>{loading ? 'Loading…' : `Showing ${shown.length} of ${rows.length} listing${rows.length === 1 ? '' : 's'}`}</p>}
          <div className="grid g3">
            {shown.map((l) => (
              <ListingCard key={l.id} l={l} mine={mine(l)} request={reqOn(l)}
                onOpen={() => setView(l)} onEdit={() => setEdit(l)} onShare={() => setShare(l)}
                onCobroke={canAsk(l) ? () => setAsk(l) : null} onCounter={onCounterAnswer} />
            ))}
            {!loading && !shown.length && <p className="muted">No listings match these filters.</p>}
          </div>
          {rows.length > shown.length && (
            <div style={{ textAlign: 'center' }}><button type="button" className="btn" id="moreL" onClick={() => setShow((n) => n + 12)}>Show {Math.min(12, rows.length - shown.length)} more</button></div>
          )}
        </>
      )}

      <ListingModal open={!!edit} listing={edit === 'new' ? null : edit} user={user} onClose={() => setEdit(null)} onDone={listingSaved} />
      <ListingView l={view} user={user} mine={!!view && mine(view)} canCobroke={!!view && canAsk(view)} agentRen={view ? renOf.get(view.agent) : ''} firm={firm}
        onClose={() => setView(null)} onEdit={() => { setEdit(view); setView(null); }} onShare={() => { setShare(view); setView(null); }}
        onCobroke={() => { setAsk(view); setView(null); }} />
      <ShareModal l={share} user={user} ren={profile && profile.ren} onClose={() => setShare(null)} />
      <SplitModal open={!!ask} title="Request co-broke" button="Send request"
        sub={ask ? `${ask.title} · ${rm(ask.price, ask.rent)} · listed by ${ask.agentName}` : ''}
        note={ask ? 'Note for ' + String(ask.agentName || '').split(' ')[0] : ''}
        hint="Once approved you get the photos and viewing notes. The owner's contact stays with the listing agent."
        onClose={() => setAsk(null)} onSend={sendRequest} />
      <SplitModal open={!!counter} title="Counter the split" button="Send counter"
        sub={counter ? `${counter.fromName} · ${counter.listing}` : ''} onClose={() => setCounter(null)} onSend={sendCounter} />
      <DealModal open={!!deal} deal={deal && deal.deal} listing={deal && deal.listing} cobroke={deal && deal.cobroke} user={user} people={people}
        onClose={() => setDeal(null)} onDone={(m) => { setDeal(null); toast(m); }} />
    </>
  );
}
