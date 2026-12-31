'use client';
// /p#agent-slug, /p#agent-slug/listing-id or /p#agent-slug/sell: an agent's public QHomeProp page. No sign-in needed.
// Buyers can WhatsApp the agent or send an enquiry; owners can ask the agent to sell their property (sell page).
// Both forms need the visitor to tick that the agent may contact them. Enquiries become the agent's leads.
import { useEffect, useState } from 'react';
import { addDoc, collection, doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import Logo from '@/components/Logo';
import Icon from '@/components/Icon';
import Photo from '@/components/Photo';
import House from '@/components/listings/House';
import Gallery from '@/components/listings/Gallery';
import { FactList } from '@/components/listings/Facts';
import { psfOf, rm } from '@/lib/listings';
import { FIRM0, firmLine, waLink } from '@/lib/publicPage';
import { initialsOf } from '@/lib/auth';

const readHash = () => {
  const [slug, lid] = decodeURIComponent(window.location.hash.replace(/^#/, '')).split('/');
  return { slug: slug || '', lid: lid || '' };
};

// "FATIMAH BINTI AHMAD" → "Fatimah Binti Ahmad" (names typed in capitals read better on the public page).
const nice = (n) => { const t = String(n || '').trim(); return t && t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : t; };

const CONSENT = (first) => `I agree that ${first} from QHomes Realty may contact me by phone or WhatsApp about this enquiry.`;
function Consent({ id, first, ok, setOk }) {
  return (
    <label className="consent" htmlFor={id} style={{ gridColumn: '1/-1' }}>
      <input type="checkbox" id={id} checked={ok} onChange={(e) => setOk(e.target.checked)} /> <span>{CONSENT(first)}</span>
    </label>
  );
}

function Enquiry({ slug, first, listings, one }) {
  const [ok, setOk] = useState(false);
  const [n, setN] = useState('');
  const [p, setP] = useState('');
  const [l, setL] = useState('General enquiry');
  const [m, setM] = useState('');
  const [msg, setMsg] = useState({ t: '', c: '' });
  useEffect(() => {
    setM(one ? `Hi, I'm interested in ${one.t}. Is it still available?` : "Hi, I'm interested in one of your listings. Is it still available?");
    setMsg({ t: '', c: '' });
  }, [one]);
  const send = (e) => {
    e.preventDefault();
    if (!ok) { setMsg({ t: 'Tick the box first.', c: 'var(--bad)' }); return; }
    if (!n.trim() || p.replace(/\D/g, '').length < 9) { setMsg({ t: 'Add your name and a phone number.', c: 'var(--bad)' }); return; }
    setMsg({ t: 'Sending…', c: '' });
    addDoc(collection(db, 'public', slug, 'enq'), {
      k: 'form', n: n.trim().slice(0, 80), p: p.trim().slice(0, 30), l: (one ? one.t : l).slice(0, 200), m: m.trim().slice(0, 800), ok: true, at: Date.now(),
    }).then(() => { setN(''); setP(''); setOk(false); setMsg({ t: `Sent. ${first} will contact you soon.`, c: 'var(--good)' }); })
      .catch(() => setMsg({ t: 'Could not send. Please WhatsApp instead.', c: 'var(--bad)' }));
  };
  return (
    <form className="card pp-form" id="pEnq" onSubmit={send}>
      <div className="pp-fhd"><span className="pp-fic"><Icon name="chat" /></span><div><h3>Ask {first} about {one ? 'this property' : 'a property'}</h3><p className="small muted">{first} usually replies within the day.</p></div></div>
      <label className="field" htmlFor="peN">Name<input id="peN" required maxLength={80} value={n} onChange={(e) => setN(e.target.value)} /></label>
      <label className="field" htmlFor="peP">Phone<input id="peP" required inputMode="tel" maxLength={30} value={p} onChange={(e) => setP(e.target.value)} /></label>
      {listings.length > 0 && !one && (
        <label className="field" htmlFor="peL" style={{ gridColumn: '1/-1' }}>Property
          <select id="peL" value={l} onChange={(e) => setL(e.target.value)}>
            <option>General enquiry</option>{listings.map((x) => <option key={x.id}>{x.t}</option>)}
          </select>
        </label>
      )}
      <label className="field" htmlFor="peM" style={{ gridColumn: '1/-1' }}>Message<textarea id="peM" maxLength={800} value={m} onChange={(e) => setM(e.target.value)} /></label>
      <Consent id="peOk" first={first} ok={ok} setOk={setOk} />
      <div style={{ gridColumn: '1/-1', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn primary" type="submit" id="peSend" disabled={!ok}>Send enquiry</button>
        <span className="small" id="peMsg" style={{ color: msg.c || undefined }}>{msg.t}</span>
      </div>
    </form>
  );
}

// Owners who want to sell (or rent out) their property through this agent.
function SellForm({ slug, first }) {
  const [ok, setOk] = useState(false);
  const [f, setF] = useState({ n: '', p: '', what: '', area: '', m: '' });
  const [msg, setMsg] = useState({ t: '', c: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const send = (e) => {
    e.preventDefault();
    if (!ok) { setMsg({ t: 'Tick the box first.', c: 'var(--bad)' }); return; }
    if (!f.n.trim() || f.p.replace(/\D/g, '').length < 9) { setMsg({ t: 'Add your name and a phone number.', c: 'var(--bad)' }); return; }
    if (!f.what.trim()) { setMsg({ t: 'Tell us which property you want to sell.', c: 'var(--bad)' }); return; }
    setMsg({ t: 'Sending…', c: '' });
    addDoc(collection(db, 'public', slug, 'enq'), {
      k: 'sell', n: f.n.trim().slice(0, 80), p: f.p.trim().slice(0, 30),
      l: ('Wants to sell: ' + f.what.trim() + (f.area.trim() ? ', ' + f.area.trim() : '')).slice(0, 200), m: f.m.trim().slice(0, 800), ok: true, at: Date.now(),
    }).then(() => { setF({ n: '', p: '', what: '', area: '', m: '' }); setOk(false); setMsg({ t: `Sent. ${first} will call you to talk about your property.`, c: 'var(--good)' }); })
      .catch(() => setMsg({ t: 'Could not send. Please WhatsApp instead.', c: 'var(--bad)' }));
  };
  return (
    <form className="card pp-form" id="pSell" onSubmit={send}>
      <div className="pp-fhd"><span className="pp-fic"><Icon name="home" /></span><div><h3>Sell your property with {first}</h3><p className="small muted">Tell {first} about your property. You get a free price check and a plan to sell it.</p></div></div>
      <label className="field" htmlFor="psN">Name<input id="psN" required maxLength={80} value={f.n} onChange={set('n')} /></label>
      <label className="field" htmlFor="psP">Phone<input id="psP" required inputMode="tel" maxLength={30} value={f.p} onChange={set('p')} /></label>
      <label className="field" htmlFor="psW">Property<input id="psW" required maxLength={120} value={f.what} onChange={set('what')} placeholder="e.g. 2-storey terrace, Taman Mewah" /></label>
      <label className="field" htmlFor="psA">Area<input id="psA" maxLength={60} value={f.area} onChange={set('area')} placeholder="e.g. Kajang" /></label>
      <label className="field" htmlFor="psM" style={{ gridColumn: '1/-1' }}>Anything else (optional)<textarea id="psM" maxLength={800} value={f.m} onChange={set('m')} placeholder="e.g. Asking price, when you want to sell" /></label>
      <Consent id="psOk" first={first} ok={ok} setOk={setOk} />
      <div style={{ gridColumn: '1/-1', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn primary" type="submit" id="psSend" disabled={!ok}>Send to {first}</button>
        <span className="small" id="psMsg" style={{ color: msg.c || undefined }}>{msg.t}</span>
      </div>
    </form>
  );
}

export default function PublicPage() {
  const [where, setWhere] = useState(null);
  const [state, setState] = useState({ status: 'loading' });
  const [kind, setKind] = useState('all'); // listing filter: all / sale / rent

  useEffect(() => {
    const on = () => { setWhere(readHash()); window.scrollTo(0, 0); };
    on();
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    if (!where) return;
    if (!where.slug) { setState({ status: 'missing' }); return; }
    if (state.slug === where.slug && state.status === 'ok') return;
    setState({ status: 'loading' });
    Promise.all([getDoc(doc(db, 'public', where.slug)), getDoc(doc(db, 'public', '_firm')).catch(() => null)])
      .then(([s, f]) => {
        const d = s.exists() ? s.data() : null;
        const firm = { ...FIRM0, ...(f && f.exists() ? f.data() : {}) };
        setState(!d || d.off || where.slug === '_firm' ? { status: 'missing' } : { status: 'ok', slug: where.slug, d, firm });
      })
      .catch((e) => setState({ status: 'error', denied: e.code === 'permission-denied' }));
  }, [where]); // eslint-disable-line react-hooks/exhaustive-deps

  const d = state.d;
  const one = d && where.lid ? (d.listings || []).find((l) => String(l.id) === where.lid) : null;
  useEffect(() => {
    if (d) document.title = one ? one.t + ' · ' + d.name : d.name + ' · QHomes Realty';
  }, [d, one]);

  if (state.status === 'loading') return <div className="muted" style={{ padding: 48, textAlign: 'center' }}>Loading…</div>;
  if (state.status === 'error') {
    return <div className="muted" style={{ padding: 48, textAlign: 'center' }}>{state.denied ? 'This page is not available yet.' : 'This page could not be loaded. Check the internet connection and try again.'}</div>;
  }
  if (state.status === 'missing') {
    return (
      <div className="susp"><div className="card">
        <Logo height={64} />
        <h2 style={{ fontSize: 22 }}>This page is not available</h2>
        <p className="muted" style={{ margin: 0 }}>The agent&apos;s page may have moved or is offline.</p>
      </div></div>
    );
  }

  const { slug, firm } = state;
  const L = d.listings || [];
  const name = nice(d.name);
  const first = name.split(/\s+/)[0];
  const about = one ? one.t : null;
  const whatsapp = () => {
    window.open(waLink(d.phone, `Hi ${first}, I found your QHomes page${about ? ' and I would like to ask about ' + about : ''}.`), '_blank', 'noopener');
    addDoc(collection(db, 'public', slug, 'enq'), { k: 'wa', at: Date.now(), ...(about ? { l: about.slice(0, 200) } : {}) }).catch(() => {});
  };
  const selling = where.lid === 'sell';
  const tel = d.phone ? 'tel:' + String(d.phone).replace(/[^\d+]/g, '') : '';
  const toForm = () => { const el = document.getElementById(selling ? 'pSell' : 'pEnq'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const nSale = L.filter((l) => !l.rent).length, nRent = L.length - nSale;

  let body;
  if (selling) {
    body = <div><a href={'#' + slug} className="pp-back">← All listings by {first}</a></div>;
  } else if (where.lid && !one) {
    body = <div className="card pp-empty"><b>This listing is no longer available.</b><a href={'#' + slug}>See {first}&apos;s other listings</a></div>;
  } else if (one) {
    const p = psfOf(one);
    body = (
      <>
        <div><a href={'#' + slug} className="pp-back">← All listings by {first}</a></div>
        <div className="pp-detail">
          <div className="card pp-dmain">
            <Gallery ph={one.ph} title={one.t} hue={one.hue} />
            {one.desc && <div><h3 className="pp-h3">About this property</h3><p className="pp-desc">{one.desc}</p></div>}
            <div><h3 className="pp-h3">Details</h3><FactList l={one} /></div>
          </div>
          <aside className="card pp-sum">
            <span className={'pp-badge ' + (one.rent ? 'rent' : 'sale')}>{one.rent ? 'For rent' : 'For sale'}</span>
            <div className="pp-price num">{rm(one.price, one.rent)}</div>
            {!!p && <div className="small muted num">RM{p.toLocaleString()} per sq ft</div>}
            <h1 className="pp-dtitle">{one.t}</h1>
            <div className="pp-area"><Icon name="pin" />{[one.type, one.area].filter(Boolean).join(' · ')}</div>
            <div className="pp-qf num">
              {!!one.beds && <span><b>{one.beds}</b>bed</span>}{!!one.baths && <span><b>{one.baths}</b>bath</span>}
              {!!one.sqft && <span><b>{(+one.sqft).toLocaleString()}</b>sq ft</span>}
            </div>
            {d.phone && <button type="button" className="btn wa pp-big" onClick={whatsapp}>WhatsApp {first}</button>}
            <button type="button" className="btn pp-big" onClick={toForm}>Send an enquiry</button>
          </aside>
        </div>
      </>
    );
  } else {
    const shown = L.filter((l) => kind === 'all' || (kind === 'rent' ? l.rent : !l.rent));
    body = L.length ? (
      <section className="pp-sec">
        <div className="pp-sechd">
          <div><h2>Listings by {first}</h2><p className="small muted">{L.length} {L.length === 1 ? 'property' : 'properties'} · tap one to see the photos and details</p></div>
          {nSale > 0 && nRent > 0 && (
            <div className="seg pp-seg" role="group" aria-label="Show">
              {[['all', 'All'], ['sale', 'For sale'], ['rent', 'For rent']].map(([k, t]) => <button type="button" key={k} className={kind === k ? 'on' : ''} aria-pressed={kind === k} onClick={() => setKind(k)}>{t}</button>)}
            </div>
          )}
        </div>
        <div className="pp-grid">
          {shown.map((l) => {
            const p = psfOf(l);
            return (
              <a className="pp-card publink" key={l.id} href={'#' + slug + '/' + l.id}>
                <div className="photo pp-ph">
                  {l.ph && l.ph.length ? <Photo id={l.ph[0]} thumb alt={l.t} /> : <House hue={l.hue} />}
                  <span className={'pp-badge ' + (l.rent ? 'rent' : 'sale')}>{l.rent ? 'For rent' : 'For sale'}</span>
                  {l.ph && l.ph.length > 1 && <span className="phcount">{l.ph.length} photos</span>}
                </div>
                <div className="pp-cbody">
                  <div className="pp-price num">{rm(l.price, l.rent)}</div>
                  <b className="pp-title">{l.t}</b>
                  <div className="pp-area"><Icon name="pin" />{[l.type, l.area].filter(Boolean).join(' · ')}</div>
                  <div className="pp-facts num">
                    {!!l.beds && <span><b>{l.beds}</b> bed</span>}{!!l.baths && <span><b>{l.baths}</b> bath</span>}
                    {!!l.sqft && <span><b>{(+l.sqft).toLocaleString()}</b> sq ft</span>}{!!p && <span>RM{p.toLocaleString()} psf</span>}
                  </div>
                </div>
                <div className="pp-more">View details <span aria-hidden="true">→</span></div>
              </a>
            );
          })}
        </div>
      </section>
    ) : <div className="card pp-empty"><b>No listings right now.</b><span className="muted">Send an enquiry and {first} will help you find one.</span></div>;
  }

  return (
    <div className="pubpage pp">
      <header className="pp-top">
        <a className="pp-brand" href={'#' + slug}><Logo height={34} /><span><b>QHomes Realty</b><small>Your Quality Home Begins Here</small></span></a>
        {d.phone && <button type="button" className="btn wa sm pp-topwa" onClick={whatsapp}>WhatsApp</button>}
      </header>
      <section className={'pp-hero' + (one || selling ? ' slim' : '')}>
        <div className="pp-hero-in">
          <div className="pp-av">{d.pic ? <Photo id={d.pic} alt={name} /> : initialsOf(d.name)}</div>
          <div className="pp-who">
            <div className="pp-chips"><span className="pp-chip gold">QHomes Realty agent</span>{d.branch && <span className="pp-chip"><Icon name="pin" />{d.branch} office</span>}{d.ren && <span className="pp-chip"><Icon name="badge" />{d.ren}</span>}</div>
            <h1>{name}</h1>
            {!one && !selling && <p className="pp-bio">{d.bio || `I help buyers and owners${d.branch ? ' around ' + d.branch : ''}, from the first viewing to the keys.`}</p>}
            {d.phone && (
              <div className="pp-acts">
                <button type="button" className="btn wa" id="pWa" onClick={whatsapp}>WhatsApp {first}</button>
                <a className="btn pp-ghost" href={tel}>Call {d.phone}</a>
              </div>
            )}
          </div>
          {!one && !selling && L.length > 0 && (
            <div className="pp-stats">
              <div><b className="num">{L.length}</b><small>{L.length === 1 ? 'Listing' : 'Listings'}</small></div>
              <div><b className="num">{nSale}</b><small>For sale</small></div>
              <div><b className="num">{nRent}</b><small>For rent</small></div>
            </div>
          )}
        </div>
      </section>
      <main className="pp-body">
        {body}
        <section className="pp-contact">
          {selling ? <SellForm slug={slug} first={first} /> : <Enquiry slug={slug} first={first} listings={L} one={one} />}
          <aside className="card pubcta pp-cta" id="pCta">
            <div className="pp-ctaav">{d.pic ? <Photo id={d.pic} thumb alt="" /> : initialsOf(d.name)}</div>
            <h3>Interested? Let&apos;s talk!</h3>
            <p className="small muted">Buying, selling or renting, {first} will help you from the first viewing to the keys.</p>
            {d.phone && <button type="button" className="btn wa pp-big" onClick={whatsapp}>WhatsApp {first}</button>}
            <a className="btn pp-big" href={'#' + slug} id="ctaList">See {first}&apos;s listings</a>
            <a className="btn primary pp-big" href={'#' + slug + '/sell'} id="ctaSell">Sell your property</a>
          </aside>
        </section>
      </main>
      <footer className="pp-foot">
        <Logo height={30} />
        <div><b>{firmLine(firm)}</b>{(firm.addr || firm.phone) && <div>{[firm.addr, firm.phone].filter(Boolean).join(' · ')}</div>}
          <div>{name}{d.ren ? ' · ' + d.ren : ''} · Your Quality Home Begins Here</div></div>
      </footer>
      {d.phone && <button type="button" className="btn wa pp-fab" onClick={whatsapp} aria-label={'WhatsApp ' + first}>WhatsApp {first}</button>}
    </div>
  );
}
