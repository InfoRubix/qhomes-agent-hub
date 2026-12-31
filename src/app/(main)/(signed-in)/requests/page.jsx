'use client';
// /requests: digital business card and baju orders. Agents and team leaders send them straight to HQ.
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { useProfile } from '@/lib/profile';
import { pageUrl, waLink } from '@/lib/publicPage';
import { downloadBlob, drawQR } from '@/lib/qr';
import Photo from '@/components/Photo';
import { useOrg } from '@/lib/org';
import { fmtDate } from '@/lib/dates';
import {
  BAJU_SHOWN, CARD_BOXES, TPL, byNewest, currentCard, orderBaju, sendCard, shirtLabel, shirtsOf,
  useMyRequests, vcardOf,
} from '@/lib/requests';

const failMsg = (e) => (e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message);

// The preview is drawn exactly like the printed card (same template, same QR).
function CardPreview({ c, url, qr = true }) {
  const cv = useRef(null);
  useEffect(() => { if (qr && cv.current) drawQR(cv.current, vcardOf(c, url)); }, [qr, c, url]);
  return (
    <div className={'bcard tpl-' + (c.tpl || 'navy') + (qr ? ' hasqr' : '')}>
      <img src="/brand/logo-mark.png" alt="" className="bc-logo" />
      <div className="bc-name">{c.name}</div>
      <div className="bc-role">Real Estate Negotiator · {c.ren}</div>
      <div className="bc-tag">{c.tag}</div>
      <div className="bc-foot"><span>{c.phone}</span><span>{c.email}</span><span>{url.replace(/^https?:\/\//, '')}</span></div>
      {qr && <canvas className="bc-qr" ref={cv} width="96" height="96" aria-label="QR code to save contact" />}
    </div>
  );
}

const CST = { pending: ['Waiting for HQ', 'warn'], approved: ['Approved', 'good'] };

function CardBox({ user, profile, cards, toast }) {
  const url = pageUrl(user.slug);
  const live = currentCard(cards);
  const pend = [...cards].sort(byNewest).find((x) => x.status === 'pending') || null;
  const [editing, setEditing] = useState(null); // null · 'new' · id of the waiting card being changed
  const [c, setC] = useState(null);
  const start = (mode) => {
    const from = mode === 'new' ? live : pend;
    setC(from ? { name: from.name, ren: from.ren, phone: from.phone, email: from.email, tag: from.tag, tpl: from.tpl, qty: mode === 'new' ? 1 : from.qty || 1 }
      : { name: user.name, ren: (profile && profile.ren) || '', phone: (profile && profile.phone) || '', email: user.email, tag: 'Your trusted property partner', tpl: 'navy', qty: 1 });
    setEditing(mode);
  };
  const first = !live && !pend;
  useEffect(() => { if (first && !editing) start('new'); }); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setC({ ...c, [k]: e.target.value });
  const send = async () => {
    if (!c.name.trim() || !c.phone.trim()) { toast('Add your name and phone first.'); return; }
    try {
      await sendCard(user, c, editing !== 'new' ? editing : null);
      setEditing(null); setC(null);
      toast(editing === 'new' && live ? 'New card request sent to HQ. Your current card stays live until HQ approves the new one.' : 'Sent to HQ for approval.');
    } catch (e) { toast(failMsg(e)); }
  };
  const action = (k) => {
    if (k === 'save') { downloadBlob(user.slug + '.vcf', new Blob([vcardOf(live, url)], { type: 'text/vcard' })); toast('Contact file downloaded. Open it on a phone to save the contact.'); }
    if (k === 'wa') window.open(waLink('', `${live.name}\nReal Estate Negotiator, QHomes Realty${live.ren ? '\n' + live.ren : ''}\n${live.phone}${live.email ? '\n' + live.email : ''}\n${url}`), '_blank', 'noopener');
    if (k === 'pdf') {
      document.body.classList.add('printcard');
      const off = () => { document.body.classList.remove('printcard'); window.removeEventListener('afterprint', off); };
      window.addEventListener('afterprint', off); window.print(); setTimeout(off, 60000);
    }
  };

  let body;
  if (editing && c) {
    body = (
      <div style={{ display: 'grid', gap: 12 }}>
        <div className="grid g2" style={{ gap: 12 }}>
          <label className="field" htmlFor="bcName">Name on card<input id="bcName" maxLength={60} value={c.name} onChange={set('name')} /></label>
          <label className="field" htmlFor="bcRen">REN number<input id="bcRen" maxLength={30} value={c.ren} onChange={set('ren')} /></label>
        </div>
        <div className="grid g2" style={{ gap: 12 }}>
          <label className="field" htmlFor="bcPhone">Phone<input id="bcPhone" maxLength={30} value={c.phone} onChange={set('phone')} inputMode="tel" /></label>
          <label className="field" htmlFor="bcEmail">Email<input id="bcEmail" maxLength={80} value={c.email} onChange={set('email')} inputMode="email" /></label>
        </div>
        <div className="grid g2" style={{ gap: 12 }}>
          <label className="field" htmlFor="bcTag">Short tagline<input id="bcTag" maxLength={90} value={c.tag} onChange={set('tag')} /></label>
          <label className="field" htmlFor="bcQty">Printed cards (boxes)<select id="bcQty" value={c.qty} onChange={set('qty')}>{CARD_BOXES.map((n) => <option key={n} value={n}>{n} box{n > 1 ? 'es' : ''}</option>)}</select></label>
        </div>
        <div className="field">Template<div className="tplpick" id="bcTpl">{Object.keys(TPL).map((k) => (
          <label key={k}><input type="radio" name="bcTpl" value={k} checked={k === c.tpl} onChange={() => setC({ ...c, tpl: k })} /><span className={'tplsw tpl-' + k} aria-hidden="true" /> {TPL[k]}</label>))}</div></div>
        <div className="small muted">Preview. The printed card and the PDF look exactly like this.</div>
        <CardPreview c={c} url={url} />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn primary" id="bcSend" onClick={send}>{editing === 'new' ? 'Send to HQ' : 'Save changes'}</button>
          {!first && <button type="button" className="btn" id="bcCancel" onClick={() => { setEditing(null); setC(null); }}>Cancel</button>}
        </div>
      </div>
    );
  } else {
    body = (
      <div style={{ display: 'grid', gap: 12 }}>
        {live && <>
          <CardPreview c={live} url={url} />
          <div><span className="chip good" id="bcLive">Approved · your digital card is live</span></div>
          <div className="small muted">Scan the QR on the card with a phone camera to save the contact.</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn sm primary" onClick={() => action('save')}>Save contact</button>
            <button type="button" className="btn sm wa" onClick={() => action('wa')}>Share on WhatsApp</button>
            <button type="button" className="btn sm" onClick={() => action('pdf')}>Print or save as PDF</button>
            {!pend && <button type="button" className="btn sm gold" id="bcMore" onClick={() => start('new')}>Request more cards</button>}
          </div>
        </>}
        {pend && (
          <div style={{ display: 'grid', gap: 8, borderTop: live ? '1px solid var(--line)' : 0, paddingTop: live ? 12 : 0 }} id="bcPend">
            {!live && <CardPreview c={pend} url={url} />}
            <div><span className="chip warn">{live ? 'New request waiting for HQ' : 'Waiting for HQ'}</span> <span className="small muted">{pend.qty || 1} box{(pend.qty || 1) > 1 ? 'es' : ''} · {TPL[pend.tpl] || pend.tpl}</span></div>
            <div><button type="button" className="btn sm" id="bcEdit" onClick={() => start(pend.id)}>Edit details</button></div>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="card">
      <div className="hd"><h3>Digital business card</h3><span className="chip navy">HQ approves</span></div>
      {body}
      {cards.length > 0 && (
        <details style={{ marginTop: 12 }} id="bcHist">
          <summary className="small" style={{ cursor: 'pointer' }}>My card requests ({cards.length})</summary>
          <ul className="list-reset small" style={{ marginTop: 6 }}>
            {[...cards].sort(byNewest).map((x) => (
              <li key={x.id} data-cardreq={x.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 0', borderBottom: '1px dashed var(--line)' }}>
                <span>{x.at ? fmtDate(new Date(x.at).toISOString().slice(0, 10)) : ''} · {TPL[x.tpl] || x.tpl} · {x.qty || 1} box{(x.qty || 1) > 1 ? 'es' : ''}</span>
                <span className={'chip ' + (CST[x.status] || CST.pending)[1]}>{(CST[x.status] || CST.pending)[0]}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function BajuBox({ user, orders, shirts, toast }) {
  const [sid, setSid] = useState(shirts[0].id);
  const shirt = shirts.find((x) => x.id === sid) || shirts[0];
  const [size, setSize] = useState('M');
  const sizes = shirt.sizes && shirt.sizes.length ? shirt.sizes : ['Free size'];
  const sz = sizes.includes(size) ? size : sizes[Math.min(2, sizes.length - 1)];
  const [qty, setQty] = useState('1');
  const [name, setName] = useState(() => (user.first || '').toUpperCase().slice(0, 12));
  const submit = async (e) => {
    e.preventDefault();
    const n = name.trim().toUpperCase();
    if (!n) { toast('Add the name for the back.'); return; }
    try { await orderBaju(user, { shirt, size: sz, qty: +qty, name: n }); toast('Order sent to HQ.'); } catch (er) { toast(failMsg(er)); }
  };
  return (
    <div className="card">
      <div className="hd"><h3>Agent baju</h3><span className="chip gold">Printed by Media team</span></div>
      <form id="bjForm" style={{ display: 'grid', gap: 12 }} onSubmit={submit}>
        <div className="field">Shirt
          <div className="shirtpick" id="bjShirts">
            {shirts.map((x) => (
              <label key={x.id} data-shirt={x.id}>
                <input type="radio" name="bjShirt" value={x.id} checked={x.id === shirt.id} onChange={() => setSid(x.id)} />
                <span className="shthumb">{x.pic ? <Photo id={x.pic} thumb alt={x.name} /> : <span aria-hidden="true">👕</span>}</span>
                <span><b style={{ fontWeight: 600 }}>{x.name}</b><span className="small muted" style={{ display: 'block' }}>{x.desc ? x.desc + ' · ' : ''}{+x.price ? 'RM ' + (+x.price).toFixed(2) : 'No charge'}</span></span>
              </label>
            ))}
          </div>
        </div>
        <div className="grid g2" style={{ gap: 12 }}>
          <label className="field" htmlFor="bjSize">Size<select id="bjSize" value={sz} onChange={(e) => setSize(e.target.value)}>{sizes.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="field" htmlFor="bjQty">Quantity<select id="bjQty" value={qty} onChange={(e) => setQty(e.target.value)}>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select></label>
        </div>
        <label className="field" htmlFor="bjName">Name on the back<input id="bjName" maxLength={12} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <div><button className="btn primary" type="submit">Send order to HQ</button></div>
      </form>
      <ul className="list-reset" style={{ marginTop: 8 }} id="bjList">
        {orders.map((b) => (
          <li key={b.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <b style={{ fontWeight: 600 }}>{shirtLabel(b)}</b>
              <span className="small muted">Size {b.size} · “{b.name}” · {b.qty} pc</span>
            </div>
            <div className="steps">{BAJU_SHOWN.map(([n, s]) => <div key={s} className={'step ' + (n <= Math.max(2, b.st) ? 'done' : '')}>{s}</div>)}</div>
          </li>
        ))}
        {!orders.length && <li className="small muted" style={{ paddingTop: 10 }}>No orders yet.</li>}
      </ul>
    </div>
  );
}

export default function RequestsPage() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const toast = useToast();
  const mine = useMyRequests(user.email);
  const org = useOrg();
  if (!mine || !org) return <div className="muted" style={{ padding: 24 }}>Loading…</div>;
  const cards = mine.filter((r) => r.kind === 'card');
  const orders = mine.filter((r) => r.kind === 'baju').sort((a, b) => b.at - a.at);
  return (<>
    <div className="split">
      <CardBox user={user} profile={profile} cards={cards} toast={toast} />
      <BajuBox user={user} orders={orders} shirts={shirtsOf(org)} toast={toast} />
    </div>
  </>);
}
