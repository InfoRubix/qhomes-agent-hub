'use client';
// /qhomeprop: a preview of my public page (what buyers see), and my leads.
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { requestBio, useProfile } from '@/lib/profile';
import { useToast } from '@/components/Toast';
import Modal from '@/components/Modal';
import Photo from '@/components/Photo';
import House from '@/components/listings/House';
import { Facts } from '@/components/listings/Facts';
import LeadModal from '@/components/listings/LeadModal';
import AddLeadModal from '@/components/listings/AddLeadModal';
import { rm, useListings } from '@/lib/listings';
import { useMyCobroke } from '@/lib/cobroke';
import { LEAD_CH, LEAD_ST, followUps, leadOpen, leadSt, sourceChip, useMyLeads } from '@/lib/leads';
import { firmLine, pageUrl, useFirm, waLink } from '@/lib/publicPage';
import { fmtDate, relDay, today } from '@/lib/dates';

function BioModal({ open, current, onClose, onSend }) {
  const [bio, setBio] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setBio(current); setBusy(false); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal open={open} onClose={onClose} label="Edit bio">
      <h3>Edit bio</h3>
      <label className="field" htmlFor="bio">Bio<textarea id="bio" maxLength={240} value={bio} onChange={(e) => setBio(e.target.value)} /></label>
      <p className="small muted" style={{ margin: 0 }}>HQ checks changes before they go live.</p>
      <div className="row">
        <button type="button" className="btn" data-close>Cancel</button>
        <button type="button" className="btn primary" id="saveBio" disabled={busy}
          onClick={async () => { setBusy(true); if (!(await onSend(bio.trim()))) setBusy(false); }}>Send for approval</button>
      </div>
    </Modal>
  );
}

function Leads({ leads, onOpen, onAdd }) {
  const [stF, setStF] = useState('open');
  const due = followUps(leads);
  const rows = (leads || []).filter((l) => stF === 'all' || (stF === 'open' ? leadOpen(l) : leadSt(l) === stF));
  return (
    <>
      {due.length > 0 && (
        <div className="card nudge" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          <b>Follow-ups due ({due.length})</b>
          <ul className="list-reset">
            {due.slice(0, 5).map((l) => (
              <li className="task" key={l.id}>
                <span className="tname"><b style={{ fontWeight: 600 }}>{l.who}</b>
                  <div className="small muted">{l.fu < today() ? 'Overdue since ' + fmtDate(l.fu) : 'Today'} · {l.l} · <span className={'chip ' + LEAD_CH[leadSt(l)]}>{leadSt(l)}</span></div>
                </span>
                <button type="button" className="btn sm primary" onClick={() => onOpen(l)}>Open</button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="card" id="myLeads">
        <div className="hd"><h3>My leads</h3>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="chip info num">{(leads || []).length} lead{(leads || []).length === 1 ? '' : 's'}</span>
            <button type="button" className="btn sm gold" id="addLead" onClick={onAdd}>+ Add lead</button>
          </div>
        </div>
        {leads === null ? <p className="muted" style={{ margin: 0 }}>Loading…</p> : leads.length ? (
          <>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
              <label className="small muted" htmlFor="leadStF">Show</label>
              <select id="leadStF" value={stF} onChange={(e) => setStF(e.target.value)}>
                {[['open', 'Still open'], ['all', 'All leads'], ...LEAD_ST.map((x) => [x, x])].map((o) => <option key={o[0]} value={o[0]}>{o[1]}</option>)}
              </select>
              <span className="small muted">Tap a lead to update its status, add notes or set a follow-up date.</span>
            </div>
            {rows.length ? (
              <div className="tablewrap"><table>
                <thead><tr><th>Date</th><th>Source</th><th>About</th><th>Status</th><th>Follow up</th></tr></thead>
                <tbody>
                  {rows.slice(0, 50).map((l) => {
                    const late = l.fu && l.fu <= today() && leadOpen(l);
                    return (
                      <tr key={l.id} data-leadopen={l.id} style={{ cursor: 'pointer' }} onClick={() => onOpen(l)}>
                        <td className="num" style={{ whiteSpace: 'nowrap' }}>{relDay(l.d)}</td>
                        <td><span className={'chip ' + sourceChip(l.s)}>{l.s}</span></td>
                        <td>{l.l}<div className="small muted">{[l.who, l.ph].filter(Boolean).join(' · ')}</div>
                          {(l.notes || []).length > 0 && <div className="small muted">📝 {l.notes[l.notes.length - 1].t.slice(0, 60)}</div>}</td>
                        <td><span className={'chip ' + LEAD_CH[leadSt(l)]}>{leadSt(l)}</span></td>
                        <td className="num" style={{ whiteSpace: 'nowrap', ...(late ? { color: 'var(--bad)', fontWeight: 600 } : {}) }}>{l.fu && leadOpen(l) ? fmtDate(l.fu) : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table></div>
            ) : <p className="muted" style={{ margin: 0 }}>No leads with this status.</p>}
          </>
        ) : <p className="muted" style={{ margin: 0 }}>No leads yet. When a buyer contacts you on WhatsApp or by phone, add them here with + Add lead. Enquiries from your public page arrive here by themselves.</p>}
      </div>
    </>
  );
}

export default function QHomePropPage() {
  const { user } = useAuth();
  const { profile, openProfile } = useProfile();
  const toast = useToast();
  const firm = useFirm();
  const { listings } = useListings();
  const cob = useMyCobroke(user.email);
  const leads = useMyLeads(user.email);
  const [tab, setTab] = useState('page');
  const [bioOpen, setBioOpen] = useState(false);
  const [lead, setLead] = useState(null);
  const [adding, setAdding] = useState(false);

  const p = profile || {};
  const cobIds = new Set(cob.outgoing.filter((r) => r.state === 'approved').map((r) => r.lid));
  const mine = listings.filter((l) => l.agent === user.email && l.status === 'Active');
  const cobL = listings.filter((l) => cobIds.has(l.id) && l.status === 'Active');
  const about = [...listings.filter((l) => l.agent === user.email), ...listings.filter((l) => cobIds.has(l.id))].map((l) => l.title);
  const bio0 = `I help buyers and owners around ${user.branch || 'the Klang Valley'}, from the first viewing to the keys.`;
  const url = pageUrl(user.slug);

  const sendBio = async (bio) => {
    if (!bio) { toast('Write your bio first.'); return false; }
    try { await requestBio(user.email, bio); setBioOpen(false); toast('Bio sent to HQ for approval.'); return true; }
    catch (e) { toast('Could not send: ' + e.message); return false; }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(url); toast('Link copied: ' + url); } catch (_) { toast('Your link: ' + url); } };
  const wa = () => {
    if (!p.phone) { toast('Add your phone number first (Edit profile).'); return; }
    window.open(waLink(p.phone, `Hi ${user.first}, I found your QHomes page. I would like to ask about a property.`), '_blank', 'noopener');
  };

  const tabs = (
    <div className="tabs" role="tablist">
      <button type="button" className={'tab' + (tab === 'page' ? ' on' : '')} role="tab" aria-selected={tab === 'page'} data-qptab="page" onClick={() => setTab('page')}>My page</button>
      <button type="button" className={'tab' + (tab === 'leads' ? ' on' : '')} role="tab" aria-selected={tab === 'leads'} data-qptab="leads" onClick={() => setTab('leads')}>
        My leads <span className="chip info num" style={{ marginLeft: 4 }}>{(leads || []).length}</span>
      </button>
    </div>
  );

  return (
    <>
      {tabs}
      {tab === 'leads' ? <Leads leads={leads} onOpen={setLead} onAdd={() => setAdding(true)} /> : (
        <>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="muted small">This is how your public page looks to buyers. It updates itself from your listings.
              {p.bioPending != null && <> <span className="chip warn">New bio waiting for HQ</span></>}</span>
            <div className="spacer" style={{ flex: 1 }} />
            <button type="button" className="btn sm" id="copyLink" onClick={copy}>Copy page link</button>
            <a className="btn sm" id="openPub" href={url} target="_blank" rel="noopener noreferrer">Open my public page ↗</a>
            <button type="button" className="btn sm" data-profile onClick={openProfile}>Edit profile</button>
            <button type="button" className="btn sm" id="editBio" onClick={() => setBioOpen(true)}>Edit bio</button>
          </div>
          <div className="browser">
            <div className="urlbar"><span className="dots"><i /><i /><i /></span><span className="u">{url.replace(/^https?:\/\//, '')}</span></div>
            <div className="zhero">
              <div className="big">{p.pic ? <Photo id={p.pic} alt={user.name} /> : user.initials}</div>
              <div style={{ flex: 1, minWidth: 220 }}>
                <div className="tag small">QHomes Realty{user.branch ? ' · ' + user.branch : ''}</div>
                <h2>{user.name}</h2>
                <div style={{ color: '#c9d4ee' }} className="small">{p.ren || 'REN number not added yet'} · Serving {user.branch || 'Klang Valley'} and nearby areas</div>
                <p style={{ margin: '10px 0 0', maxWidth: '56ch', color: '#e3e9f7' }} id="bioText">{p.bio || bio0}</p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button type="button" className="btn wa" id="waBtn" onClick={wa}>WhatsApp {user.first}</button>
                <span className="small" style={{ color: '#c9d4ee' }}>{p.phone}</span>
              </div>
            </div>
            <div className="zbody">
              {mine.length + cobL.length ? (
                <div className="grid g3">
                  {[...mine, ...cobL].map((l) => (
                    <article className="card lcard" style={{ padding: 12 }} key={l.id}>
                      <div className="photo">{l.ph && l.ph.length ? <Photo id={l.ph[0]} thumb alt={l.title} /> : <House hue={l.hue} />}</div>
                      <div className="price num">{rm(l.price, l.rent)}</div><b>{l.title}</b><Facts l={l} />
                    </article>
                  ))}
                </div>
              ) : <p className="muted" style={{ margin: 0, textAlign: 'center' }}>Your active listings show here once HQ approves them.</p>}
              <form className="card" id="enquiry" style={{ display: 'grid', gap: 12, gridTemplateColumns: '1fr 1fr' }}
                onSubmit={(e) => { e.preventDefault(); toast('This is a preview. Open your public page (button above) to try it as a buyer. Enquiries there become leads here.'); }}>
                <h3 style={{ gridColumn: '1/-1' }}>Ask {user.first} about a property</h3>
                <label className="field" htmlFor="eName">Name<input id="eName" required /></label>
                <label className="field" htmlFor="ePhone">Phone<input id="ePhone" required inputMode="tel" /></label>
                <label className="field" htmlFor="eMsg" style={{ gridColumn: '1/-1' }}>Message<textarea id="eMsg" defaultValue="Hi, I'm interested in one of your listings. Is it still available?" /></label>
                <div style={{ gridColumn: '1/-1' }}><button className="btn primary" type="submit">Send enquiry</button></div>
              </form>
              <div className="small muted" style={{ textAlign: 'center' }}>{firmLine(firm)} · Your Quality Home Begins Here</div>
            </div>
          </div>
        </>
      )}
      <BioModal open={bioOpen} current={p.bioPending || p.bio || bio0} onClose={() => setBioOpen(false)} onSend={sendBio} />
      <LeadModal lead={lead} user={user} onClose={() => setLead(null)} onDone={(m) => { setLead(null); toast(m); }} />
      <AddLeadModal open={adding} user={user} about={about} onClose={() => setAdding(false)} onDone={(m) => { setAdding(false); toast(m); }} />
    </>
  );
}
