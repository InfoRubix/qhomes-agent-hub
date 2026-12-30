'use client';
// /p#agent-slug, /p#agent-slug/listing-id or /p#agent-slug/sell: an agent's public QHomeProp page. No sign-in needed.
// Buyers can WhatsApp the agent or send an enquiry; owners can ask the agent to sell their property (sell page).
// Both forms need the visitor to tick that the agent may contact them. Enquiries become the agent's leads.
import { useEffect, useState } from 'react';
import { addDoc, collection, doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import Logo from '@/components/Logo';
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
    <form className="card" id="pEnq" style={{ display: 'grid', gap: 12, gridTemplateColumns: '1fr 1fr' }} onSubmit={send}>
      <h3 style={{ gridColumn: '1/-1' }}>Ask {first} about {one ? 'this property' : 'a property'}</h3>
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
    <form className="card" id="pSell" style={{ display: 'grid', gap: 12, gridTemplateColumns: '1fr 1fr' }} onSubmit={send}>
      <h3 style={{ gridColumn: '1/-1' }}>Sell your property with {first}</h3>
      <p className="small muted" style={{ gridColumn: '1/-1', margin: 0 }}>Tell {first} about your property. You get a free price check and a plan to sell it.</p>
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
  const first = String(d.name).split(/\s+/)[0];
  const about = one ? one.t : null;
  const whatsapp = () => {
    window.open(waLink(d.phone, `Hi ${first}, I found your QHomes page${about ? ' and I would like to ask about ' + about : ''}.`), '_blank', 'noopener');
    addDoc(collection(db, 'public', slug, 'enq'), { k: 'wa', at: Date.now(), ...(about ? { l: about.slice(0, 200) } : {}) }).catch(() => {});
  };

  const selling = where.lid === 'sell';
  let body;
  if (selling) {
    body = <div><a href={'#' + slug} className="small">← All listings by {first}</a></div>;
  } else if (where.lid && !one) {
    body = <p className="muted" style={{ margin: 0, textAlign: 'center' }}>This listing is no longer available. <a href={'#' + slug}>See {first}&apos;s other listings</a>.</p>;
  } else if (one) {
    const p = psfOf(one);
    body = (
      <>
        <div><a href={'#' + slug} className="small">← All listings by {first}</a></div>
        <div className="card" style={{ display: 'grid', gap: 12 }}>
          <Gallery ph={one.ph} title={one.t} hue={one.hue} />
          <div><div className="price num" style={{ fontSize: 26 }}>{rm(one.price, one.rent)}</div>{!!p && <div className="small muted num">RM{p.toLocaleString()} per sq ft</div>}</div>
          <h2 style={{ margin: 0, fontSize: 22 }}>{one.t}</h2>
          {one.desc && <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{one.desc}</p>}
          <FactList l={one} />
        </div>
      </>
    );
  } else {
    body = L.length ? (
      <div className="grid g3">
        {L.map((l) => {
          const p = psfOf(l);
          return (
            <a className="card lcard publink" key={l.id} href={'#' + slug + '/' + l.id} style={{ padding: 12, color: 'inherit', textDecoration: 'none' }}>
              <div className="photo">{l.ph && l.ph.length ? <Photo id={l.ph[0]} thumb alt={l.t} /> : <House hue={l.hue} />}</div>
              <div className="price num">{rm(l.price, l.rent)}</div><b>{l.t}</b>
              <div className="small muted">{l.type} · {l.rent ? 'For rent' : 'For sale'}{l.area ? ' · ' + l.area : ''}</div>
              <div className="facts num">
                {!!l.beds && <span>{l.beds} bed</span>}{!!l.baths && <span>{l.baths} bath</span>}
                {!!l.sqft && <span>{(+l.sqft).toLocaleString()} sq ft</span>}{!!p && <span>RM{p.toLocaleString()} psf</span>}
              </div>
            </a>
          );
        })}
      </div>
    ) : <p className="muted" style={{ margin: 0, textAlign: 'center' }}>No listings right now. Send an enquiry and {first} will help you find one.</p>;
  }

  return (
    <div className="pubpage">
      <div className="browser" style={{ maxWidth: 1100, margin: '24px auto' }}>
        <div className="zhero">
          <div className="big">{d.pic ? <Photo id={d.pic} alt={d.name} /> : initialsOf(d.name)}</div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div className="tag small">QHomes Realty{d.branch ? ' · ' + d.branch : ''}</div>
            <h2>{d.name}</h2>
            <div style={{ color: '#c9d4ee' }} className="small">{d.ren}</div>
            {!one && <p style={{ margin: '10px 0 0', maxWidth: '56ch', color: '#e3e9f7' }}>{d.bio || `I help buyers and owners${d.branch ? ' around ' + d.branch : ''}, from the first viewing to the keys.`}</p>}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {d.phone && <><button type="button" className="btn wa" id="pWa" onClick={whatsapp}>WhatsApp {first}</button><span className="small" style={{ color: '#c9d4ee' }}>{d.phone}</span></>}
          </div>
        </div>
        <div className="zbody">
          {body}
          {selling ? <SellForm slug={slug} first={first} /> : <Enquiry slug={slug} first={first} listings={L} one={one} />}
          <div className="card pubcta" id="pCta">
            <div style={{ flex: 1, minWidth: 220 }}><h3 style={{ margin: 0 }}>Interested? Let&apos;s talk!</h3><p className="small muted" style={{ margin: '4px 0 0' }}>Buying, selling or renting, {first} will help you from the first viewing to the keys.</p></div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <a className="btn" href={'#' + slug} id="ctaList">See {first}&apos;s listings</a>
              <a className="btn primary" href={'#' + slug + '/sell'} id="ctaSell">Sell your property</a>
            </div>
          </div>
          <div className="small muted" style={{ textAlign: 'center' }}>
            {firmLine(firm)}{firm.addr ? ' · ' + firm.addr : ''}{firm.phone ? ' · ' + firm.phone : ''}<br />
            {d.name}{d.ren ? ' · ' + d.ren : ''} · Your Quality Home Begins Here
          </div>
        </div>
      </div>
    </div>
  );
}
