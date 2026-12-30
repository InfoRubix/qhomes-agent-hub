'use client';
// /listings: all QHomes listings, open for co-broke, my listings, favourites, my deals.
// Open co-broke: the listing agent sets the split; the first agent who taps Accept becomes the co-agent at once.
// (The old request / approve / counter flow and its tab are gone; old records are kept.)
import { useMemo, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { useProfile, useDirectory } from '@/lib/profile';
import { useToast } from '@/components/Toast';
import { LCATS, LIST_STATUSES, catOf, gradesOf, useListings } from '@/lib/listings';
import { acceptCobroke, cobShareOf, myRequestOn, releaseCobroke, useMyCobroke, useOpenCobroke } from '@/lib/cobroke';
import { toggleFav, useFavs } from '@/lib/favs';
import { useOrg } from '@/lib/org';
import { useMyDeals } from '@/lib/deals';
import { useFirm } from '@/lib/publicPage';
import ListingCard from '@/components/listings/ListingCard';
import ListingModal from '@/components/listings/ListingModal';
import ListingView from '@/components/listings/ListingView';
import ShareModal from '@/components/listings/ShareModal';
import Modal from '@/components/Modal';
import Icon from '@/components/Icon';
import DealModal from '@/components/listings/DealModal';
import MyDeals from '@/components/listings/MyDeals';

export default function ListingsPage() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const toast = useToast();
  const people = useDirectory();
  const firm = useFirm();
  const { loading, error, listings } = useListings();
  const cob = useMyCobroke(user.email);
  const taken = useOpenCobroke();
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
  const [q, setQ] = useState(''); // search: title, area, agent, type, description
  const [show, setShow] = useState(12);
  const [edit, setEdit] = useState(null);       // null | 'new' | listing
  const [view, setView] = useState(null);
  const [share, setShare] = useState(null);
  const [accepting, setAccepting] = useState(null); // open listing being accepted
  const [releasing, setReleasing] = useState(null); // co-agent being removed
  const [busy, setBusy] = useState(false);
  const [deal, setDeal] = useState(null);       // { deal?, listing?, cobroke? }

  const renOf = useMemo(() => new Map((people || []).map((p) => [p.id, p.ren || ''])), [people]);
  const mine = (l) => l.agent === user.email;
  const reqOn = (l) => (mine(l) ? null : myRequestOn(cob.outgoing, l));
  const isFav = (l) => !!favs && favs.includes(l.id);
  const flipFav = (l) => toggleFav(user.email, l.id, !isFav(l)).then(() => toast(isFav(l) ? 'Removed from favourites.' : 'Saved to your favourites.'), fail);
  const takenOf = (l) => (taken ? taken.get(l.id) : undefined);
  const canAccept = (l) => user.role !== 'hq' && !mine(l) && l.cob && l.status === 'Active' && !!taken && !takenOf(l);

  const areas = ['All', ...[...new Set(listings.map((l) => l.area).filter(Boolean))].sort()];
  let rows = listings.filter((l) => (fArea === 'All' || l.area === fArea)
    && (fType === 'All' || (fType === 'Sale' ? !l.rent : l.rent)) && (fStatus === 'All' || l.status === fStatus)
    && (fCat === 'All' || catOf(l) === fCat) && (fGrade === 'All' || (fGrade === 'none' ? !l.grade : l.grade === fGrade)));
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length) rows = rows.filter((l) => { const hay = [l.title, l.area, l.agentName, l.type, l.desc, catOf(l)].join(' ').toLowerCase(); return words.every((w) => hay.includes(w)); });
  const filtered = fArea !== 'All' || fType !== 'All' || fStatus !== 'All' || fCat !== 'All' || fGrade !== 'All' || words.length > 0;
  const clearAll = () => { setFArea('All'); setFType('All'); setFStatus('All'); setFCat('All'); setFGrade('All'); setQ(''); setShow(12); };
  const myPending = listings.filter((l) => mine(l) && l.status === 'Pending approval');
  if (tab === 'mine') rows = rows.filter(mine);
  if (tab === 'fav') rows = rows.filter(isFav);
  if (tab === 'cob') rows = rows.filter((l) => l.cob && !mine(l) && l.status === 'Active' && !takenOf(l));
  const shown = rows.slice(0, show);

  const pick = (t) => { setTab(t); setShow(12); };
  const fail = (e) => toast(e.code === 'permission-denied' ? 'Not allowed. HQ needs to publish the new firestore.rules.' : 'Something went wrong: ' + e.message);

  const accept = async () => {
    const l = accepting; setBusy(true);
    try { await acceptCobroke(user, profile && profile.ren, l); toast(`You are now the co-agent on ${l.title}. Split ${100 - cobShareOf(l)} / ${cobShareOf(l)}.`); setAccepting(null); }
    catch (e) { toast(e.code === 'permission-denied' ? 'Sorry, another agent accepted this listing first (or it is no longer open).' : 'Something went wrong: ' + e.message); setAccepting(null); }
    finally { setBusy(false); }
  };
  const release = async () => {
    setBusy(true);
    try { await releaseCobroke(releasing); toast('Co-agent removed. The listing is open for co-broke again.'); setReleasing(null); }
    catch (e) { fail(e); } finally { setBusy(false); }
  };

  const listingSaved = (msg, extra) => {
    setEdit(null); toast(msg);
    if (extra && extra.sold && !(deals || []).some((d) => d.lid === extra.sold.id)) {
      const c = cob.incoming.find((q) => q.lid === extra.sold.id && q.state === 'approved');
      setDeal({ listing: extra.sold, cobroke: c });
    }
  };

  const tabs = [['all', 'All listings'], ['cob', 'Open for co-broke'], ['mine', 'My listings'], ...(user.role !== 'hq' ? [['fav', 'Favourites'], ['deals', 'My deals']] : [])];

  return (
    <>
      <div className="tabs" role="tablist">
        {tabs.map(([k, label]) => (
          <button type="button" key={k} className={'tab' + (tab === k ? ' on' : '')} data-tab={k} onClick={() => pick(k)}>
            {label}
            {k === 'mine' && myPending.length > 0 && <span className="tpill num" data-pendn aria-label={myPending.length + ' waiting for HQ'}>{myPending.length}</span>}
            {k === 'fav' && favs && favs.length > 0 && <span className="tpill num">{favs.length}</span>}
          </button>
        ))}
      </div>

      {tab === 'deals' ? (
        <MyDeals deals={deals} email={user.email} onNew={() => setDeal({})} onOpen={(d) => setDeal({ deal: d })} />
      ) : (
        <>
          <div className="lbar">
            <div className="lsearch">
              <Icon name="search" />
              <input id="lSearch" type="search" value={q} onChange={(e) => { setQ(e.target.value); setShow(12); }}
                placeholder={tab === 'fav' ? 'Search favourites: agent, place, title' : 'Search title, area, agent or type'} aria-label="Search listings" />
              {q && <button type="button" className="lsx" aria-label="Clear search" onClick={() => setQ('')}>✕</button>}
            </div>
            {user.role !== 'hq' && <button type="button" className="btn gold" id="newListing" onClick={() => setEdit('new')}>+ New listing</button>}
          </div>
          <div className="filters lfilters">
              <label className="lfilter" htmlFor="fArea"><span>Area</span>
                <select id="fArea" value={fArea} onChange={(e) => { setFArea(e.target.value); setShow(12); }}>{areas.map((a) => <option key={a} value={a}>{a === 'All' ? 'All areas' : a}</option>)}</select>
              </label>
              <label className="lfilter" htmlFor="fType"><span>Sale or rent</span>
                <select id="fType" value={fType} onChange={(e) => { setFType(e.target.value); setShow(12); }}>{[['All', 'Sale & rent'], ['Sale', 'For sale'], ['Rent', 'For rent']].map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
              </label>
              <label className="lfilter" htmlFor="fStatus"><span>Status</span>
                <select id="fStatus" value={fStatus} onChange={(e) => { setFStatus(e.target.value); setShow(12); }}>{LIST_STATUSES.map((a) => <option key={a} value={a}>{a === 'All' ? 'All statuses' : a}</option>)}</select>
              </label>
              <label className="lfilter" htmlFor="fCat"><span>Category</span>
                <select id="fCat" value={fCat} onChange={(e) => { setFCat(e.target.value); setShow(12); }}><option value="All">All categories</option>{LCATS.map((a) => <option key={a} value={a}>{a}</option>)}</select>
              </label>
              <label className="lfilter" htmlFor="fGrade"><span>Grade</span>
                <select id="fGrade" value={fGrade} onChange={(e) => { setFGrade(e.target.value); setShow(12); }}><option value="All">All grades</option>{grades.map((g) => <option key={g} value={g}>Grade {g}</option>)}<option value="none">Not graded</option></select>
              </label>
            {filtered && <button type="button" className="btn sm ghost lclear" id="lClear" onClick={clearAll}>Clear filters</button>}
          </div>
          {tab === 'mine' && myPending.length > 0 && (
            <div className="card" id="pendBox" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', borderColor: 'var(--warn)', padding: '12px 16px' }}>
              <span style={{ flex: 1, minWidth: 200 }}><b>{myPending.length} listing{myPending.length > 1 ? 's' : ''} waiting for HQ approval</b><div className="small muted">{myPending.map((l) => l.title).join(' · ')}</div></span>
              {fStatus !== 'Pending approval'
                ? <button type="button" className="btn sm" id="showPend" onClick={() => { setFStatus('Pending approval'); setShow(12); }}>Show only these</button>
                : <button type="button" className="btn sm ghost" onClick={() => setFStatus('All')}>Show all my listings</button>}
            </div>
          )}
          {error ? <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>Could not load listings{error.code === 'permission-denied' ? ': HQ needs to publish the new firestore.rules.' : '.'}</p>
            : <p className="small muted" style={{ margin: 0 }}>{loading ? 'Loading…' : `Showing ${shown.length} of ${rows.length} listing${rows.length === 1 ? '' : 's'}`}</p>}
          <div className="grid g3">
            {shown.map((l) => (
              <ListingCard key={l.id} l={l} mine={mine(l)} request={reqOn(l)} taken={takenOf(l)} me={user.email}
                onOpen={() => setView(l)} onEdit={() => setEdit(l)} onShare={() => setShare(l)}
                onAccept={canAccept(l) ? () => setAccepting(l) : null}
                onRelease={mine(l) && takenOf(l) ? () => setReleasing(takenOf(l)) : null}
                fav={isFav(l)} onFav={user.role !== 'hq' && !mine(l) ? () => flipFav(l) : null} />
            ))}
            {!loading && !shown.length && <p className="muted">{tab === 'fav' ? (favs && favs.length ? 'No favourite matches that search or these filters.' : 'No favourites yet. Tap ♡ on a listing to save it here.') : (filtered ? 'No listings match. Try another word or clear the filters.' : 'No listings here yet.')}</p>}
          </div>
          {rows.length > shown.length && (
            <div style={{ textAlign: 'center' }}><button type="button" className="btn" id="moreL" onClick={() => setShow((n) => n + 12)}>Show {Math.min(12, rows.length - shown.length)} more</button></div>
          )}
        </>
      )}

      <ListingModal open={!!edit} listing={edit === 'new' ? null : edit} user={user} grades={grades} onClose={() => setEdit(null)} onDone={listingSaved} />
      <ListingView l={view} user={user} mine={!!view && mine(view)} canCobroke={!!view && canAccept(view)} agentRen={view ? renOf.get(view.agent) : ''} firm={firm}
        onClose={() => setView(null)} onEdit={() => { setEdit(view); setView(null); }} onShare={() => { setShare(view); setView(null); }}
        onCobroke={() => { setAccepting(view); setView(null); }} fav={!!view && isFav(view)} onFav={view && user.role !== 'hq' && !mine(view) ? () => flipFav(view) : null} />
      <ShareModal l={share} user={user} ren={profile && profile.ren} onClose={() => setShare(null)} />
      <Modal open={!!accepting} onClose={() => setAccepting(null)} label="Accept co-broke">
        {accepting && <>
          <h3 style={{ margin: 0 }}>Accept co-broke?</h3>
          <p className="muted" style={{ margin: 0 }}>{accepting.title} · listed by {accepting.agentName}</p>
          <div className="card" style={{ background: '#f7f8fb', padding: 12 }}>
            <b className="num">Split {100 - cobShareOf(accepting)} / {cobShareOf(accepting)}</b>
            <div className="small muted">{accepting.agentName} {100 - cobShareOf(accepting)}% · you {cobShareOf(accepting)}%. Approved at once; the listing agent set this split.</div>
          </div>
          <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn primary" id="cobAcc" disabled={busy} onClick={accept}>Accept co-broke</button></div>
        </>}
      </Modal>
      <Modal open={!!releasing} onClose={() => setReleasing(null)} label="Remove co-agent">
        {releasing && <>
          <h3 style={{ margin: 0 }}>Remove {releasing.fromName} as co-agent?</h3>
          <p className="muted" style={{ margin: 0 }}>{releasing.listing} will be open for co-broke again, so another agent can accept it.</p>
          <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn dangerline" id="cobRelOk" disabled={busy} onClick={release}>Remove co-agent</button></div>
        </>}
      </Modal>
      <DealModal open={!!deal} deal={deal && deal.deal} listing={deal && deal.listing} cobroke={deal && deal.cobroke} user={user} people={people}
        onClose={() => setDeal(null)} onDone={(m) => { setDeal(null); toast(m); }} />
    </>
  );
}
