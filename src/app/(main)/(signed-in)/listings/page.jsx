'use client';
// /listings: all QHomes listings, co-broke, my listings, favourites, requests on my listings, my deals.
// Agents no longer send new co-broke requests (minutes 3.6): requests made before still show and can be answered.
import { useMemo, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { useProfile, useDirectory } from '@/lib/profile';
import { useToast } from '@/components/Toast';
import { LCATS, LIST_STATUSES, catOf, gradesOf, useListings } from '@/lib/listings';
import { answerCobroke, answerCounter, counterCobroke, myRequestOn, splitTxt, useMyCobroke } from '@/lib/cobroke';
import { toggleFav, useFavs } from '@/lib/favs';
import { useOrg } from '@/lib/org';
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
  const favs = useFavs(user.role === 'hq' ? null : user.email);
  const org = useOrg();
  const grades = gradesOf(org);

  const [tab, setTab] = useState('all');
  const [fArea, setFArea] = useState('All');
  const [fType, setFType] = useState('All');
  const [fStatus, setFStatus] = useState('All');
  const [fCat, setFCat] = useState('All');
  const [fGrade, setFGrade] = useState('All');
  const [favQ, setFavQ] = useState('');
  const [show, setShow] = useState(12);
  const [edit, setEdit] = useState(null);       // null | 'new' | listing
  const [view, setView] = useState(null);
  const [share, setShare] = useState(null);
  const [counter, setCounter] = useState(null); // incoming request to counter
  const [deal, setDeal] = useState(null);       // { deal?, listing?, cobroke? }

  const renOf = useMemo(() => new Map((people || []).map((p) => [p.id, p.ren || ''])), [people]);
  const mine = (l) => l.agent === user.email;
  const reqOn = (l) => (mine(l) ? null : myRequestOn(cob.outgoing, l));
  const isFav = (l) => !!favs && favs.includes(l.id);
  const flipFav = (l) => toggleFav(user.email, l.id, !isFav(l)).then(() => toast(isFav(l) ? 'Removed from favourites.' : 'Saved to your favourites.'), fail);
  const waiting = cob.incoming.filter((r) => r.state === 'requested').length;

  const areas = ['All', ...[...new Set(listings.map((l) => l.area).filter(Boolean))].sort()];
  let rows = listings.filter((l) => (fArea === 'All' || l.area === fArea)
    && (fType === 'All' || (fType === 'Sale' ? !l.rent : l.rent)) && (fStatus === 'All' || l.status === fStatus)
    && (fCat === 'All' || catOf(l) === fCat) && (fGrade === 'All' || (fGrade === 'none' ? !l.grade : l.grade === fGrade)));
  const myPending = listings.filter((l) => mine(l) && l.status === 'Pending approval');
  if (tab === 'mine') rows = rows.filter(mine);
  if (tab === 'fav') {
    const q = favQ.trim().toLowerCase();
    rows = rows.filter((l) => isFav(l) && (!q || [l.agentName, l.area, l.title].some((x) => String(x || '').toLowerCase().includes(q))));
  }
  if (tab === 'cob') rows = rows.filter((l) => l.cob && !mine(l) && l.status === 'Active');
  const shown = rows.slice(0, show);

  const pick = (t) => { setTab(t); setShow(12); };
  const fail = (e) => toast(e.code === 'permission-denied' ? 'Not allowed. HQ needs to publish the new firestore.rules.' : 'Something went wrong: ' + e.message);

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

  const tabs = [['all', 'All listings'], ['cob', 'Open for co-broke'], ['mine', 'My listings'], ...(user.role !== 'hq' ? [['fav', 'Favourites']] : []), ['req', 'Co-broke requests'], ...(user.role !== 'hq' ? [['deals', 'My deals']] : [])];

  return (
    <>
      <div className="tabs" role="tablist">
        {tabs.map(([k, label]) => (
          <button type="button" key={k} className={'tab' + (tab === k ? ' on' : '')} data-tab={k} onClick={() => pick(k)}>
            {label}{k === 'req' && waiting > 0 && <span className="tpill num" aria-label={waiting + ' new'}>{waiting}</span>}
            {k === 'mine' && myPending.length > 0 && <span className="tpill num" data-pendn aria-label={myPending.length + ' waiting for HQ'}>{myPending.length}</span>}
            {k === 'fav' && favs && favs.length > 0 && <span className="tpill num">{favs.length}</span>}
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
              <select id="fCat" aria-label="Category" value={fCat} onChange={(e) => { setFCat(e.target.value); setShow(12); }}>
                <option value="All">All categories</option>{LCATS.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
              <select id="fGrade" aria-label="Grade" value={fGrade} onChange={(e) => { setFGrade(e.target.value); setShow(12); }}>
                <option value="All">All grades</option>{grades.map((g) => <option key={g} value={g}>Grade {g}</option>)}<option value="none">Not graded</option>
              </select>
            </div>
            {user.role !== 'hq' && <button type="button" className="btn gold" id="newListing" onClick={() => setEdit('new')}>+ New listing</button>}
          </div>
          {tab === 'mine' && myPending.length > 0 && (
            <div className="card" id="pendBox" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', borderColor: 'var(--warn)', padding: '12px 16px' }}>
              <span style={{ flex: 1, minWidth: 200 }}><b>{myPending.length} listing{myPending.length > 1 ? 's' : ''} waiting for HQ approval</b><div className="small muted">{myPending.map((l) => l.title).join(' · ')}</div></span>
              {fStatus !== 'Pending approval'
                ? <button type="button" className="btn sm" id="showPend" onClick={() => { setFStatus('Pending approval'); setShow(12); }}>Show only these</button>
                : <button type="button" className="btn sm ghost" onClick={() => setFStatus('All')}>Show all my listings</button>}
            </div>
          )}
          {tab === 'fav' && (
            <div className="favbar"><input id="favQ" type="search" placeholder="Search favourites by agent name or place" value={favQ} onChange={(e) => { setFavQ(e.target.value); setShow(12); }} aria-label="Search favourites" /></div>
          )}
          {error ? <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>Could not load listings{error.code === 'permission-denied' ? ': HQ needs to publish the new firestore.rules.' : '.'}</p>
            : <p className="small muted" style={{ margin: 0 }}>{loading ? 'Loading…' : `Showing ${shown.length} of ${rows.length} listing${rows.length === 1 ? '' : 's'}`}</p>}
          <div className="grid g3">
            {shown.map((l) => (
              <ListingCard key={l.id} l={l} mine={mine(l)} request={reqOn(l)}
                onOpen={() => setView(l)} onEdit={() => setEdit(l)} onShare={() => setShare(l)}
                onCobroke={null} onCounter={onCounterAnswer}
                fav={isFav(l)} onFav={user.role !== 'hq' && !mine(l) ? () => flipFav(l) : null} />
            ))}
            {!loading && !shown.length && <p className="muted">{tab === 'fav' ? (favs && favs.length ? 'No favourite matches that search.' : 'No favourites yet. Tap ♡ on a listing to save it here.') : 'No listings match these filters.'}</p>}
          </div>
          {rows.length > shown.length && (
            <div style={{ textAlign: 'center' }}><button type="button" className="btn" id="moreL" onClick={() => setShow((n) => n + 12)}>Show {Math.min(12, rows.length - shown.length)} more</button></div>
          )}
        </>
      )}

      <ListingModal open={!!edit} listing={edit === 'new' ? null : edit} user={user} grades={grades} onClose={() => setEdit(null)} onDone={listingSaved} />
      <ListingView l={view} user={user} mine={!!view && mine(view)} canCobroke={false} agentRen={view ? renOf.get(view.agent) : ''} firm={firm}
        onClose={() => setView(null)} onEdit={() => { setEdit(view); setView(null); }} onShare={() => { setShare(view); setView(null); }}
        onCobroke={() => {}} fav={!!view && isFav(view)} onFav={view && user.role !== 'hq' && !mine(view) ? () => flipFav(view) : null} />
      <ShareModal l={share} user={user} ren={profile && profile.ren} onClose={() => setShare(null)} />
      <SplitModal open={!!counter} title="Counter the split" button="Send counter"
        sub={counter ? `${counter.fromName} · ${counter.listing}` : ''} onClose={() => setCounter(null)} onSend={sendCounter} />
      <DealModal open={!!deal} deal={deal && deal.deal} listing={deal && deal.listing} cobroke={deal && deal.cobroke} user={user} people={people}
        onClose={() => setDeal(null)} onDone={(m) => { setDeal(null); toast(m); }} />
    </>
  );
}
