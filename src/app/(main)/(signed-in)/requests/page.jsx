'use client';
// /requests: digital business card and baju orders. A team leader also approves their team's here.
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { useProfile } from '@/lib/profile';
import { pageUrl, waLink } from '@/lib/publicPage';
import { downloadBlob, drawQR } from '@/lib/qr';
import { BAJU_STEPS, SIZES, TPL, approveCard, bajuStep, orderBaju, sendCard, useMyRequests, useTeamRequests, vcardOf } from '@/lib/requests';

const failMsg = (e) => (e.code === 'permission-denied' ? 'Not allowed. The newest firestore.rules must be published.' : e.message);

function CardPreview({ c, url, qr }) {
  const cv = useRef(null);
  useEffect(() => { if (qr && cv.current) drawQR(cv.current, vcardOf(c, url)); }, [qr, c, url]);
  return (
    <div className={'bcard tpl-' + (c.tpl || 'navy')}>
      <img src="/brand/logo-mark.png" alt="" className="bc-logo" />
      <div className="bc-name">{c.name}</div>
      <div className="bc-role">Real Estate Negotiator · {c.ren}</div>
      <div className="bc-tag">{c.tag}</div>
      <div className="bc-foot"><span>{c.phone}</span><span>{c.email}</span><span>{url.replace(/^https?:\/\//, '')}</span></div>
      {qr && <canvas className="bc-qr" ref={cv} width="96" height="96" aria-label="QR code to save contact" />}
    </div>
  );
}

function CardBox({ user, profile, mine, toast }) {
  const url = pageUrl(user.slug);
  const [editing, setEditing] = useState(false);
  const [c, setC] = useState(null);
  useEffect(() => {
    if (c) return;
    setC(mine ? { name: mine.name, ren: mine.ren, phone: mine.phone, email: mine.email, tag: mine.tag, tpl: mine.tpl }
      : { name: user.name, ren: (profile && profile.ren) || '', phone: (profile && profile.phone) || '', email: user.email, tag: 'Your trusted property partner', tpl: 'navy' });
  }, [mine, profile, user, c]);
  if (!c) return null;
  const set = (k) => (e) => setC({ ...c, [k]: e.target.value });
  const send = async () => {
    if (!c.name.trim() || !c.phone.trim()) { toast('Add your name and phone first.'); return; }
    try { await sendCard(user, c); setEditing(false); toast('Sent to your manager for approval.'); } catch (e) { toast(failMsg(e)); }
  };
  const draft = !mine || editing;
  let body;
  if (draft) {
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
        <label className="field" htmlFor="bcTag">Short tagline<input id="bcTag" maxLength={90} value={c.tag} onChange={set('tag')} /></label>
        <div className="field">Template<div className="tplpick">{Object.keys(TPL).map((k) => (
          <label key={k}><input type="radio" name="bcTpl" value={k} checked={k === c.tpl} onChange={() => setC({ ...c, tpl: k })} /> {TPL[k]}</label>))}</div></div>
        <CardPreview c={c} url={url} />
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn primary" id="bcSend" onClick={send}>Submit to my manager</button>
          {mine && <button type="button" className="btn" onClick={() => { setEditing(false); setC(null); }}>Cancel</button>}
        </div>
      </div>
    );
  } else if (mine.status === 'pending') {
    body = (
      <div style={{ display: 'grid', gap: 12 }}>
        <CardPreview c={mine} url={url} />
        <div><span className="chip warn">Waiting for your manager</span></div>
        <div><button type="button" className="btn sm" id="bcEdit" onClick={() => setEditing(true)}>Edit details</button></div>
      </div>
    );
  } else {
    const action = (k) => {
      if (k === 'save') { downloadBlob(user.slug + '.vcf', new Blob([vcardOf(mine, url)], { type: 'text/vcard' })); toast('Contact file downloaded. Open it on a phone to save the contact.'); }
      if (k === 'wa') window.open(waLink('', `${mine.name}\nReal Estate Negotiator, QHomes Realty${mine.ren ? '\n' + mine.ren : ''}\n${mine.phone}${mine.email ? '\n' + mine.email : ''}\n${url}`), '_blank', 'noopener');
      if (k === 'pdf') {
        document.body.classList.add('printcard');
        const off = () => { document.body.classList.remove('printcard'); window.removeEventListener('afterprint', off); };
        window.addEventListener('afterprint', off); window.print(); setTimeout(off, 60000);
      }
    };
    body = (
      <div style={{ display: 'grid', gap: 12 }}>
        <CardPreview c={mine} url={url} qr />
        <div><span className="chip good" id="bcLive">Approved · your digital card is live</span></div>
        <div className="small muted">Scan the QR on the card with a phone camera to save the contact.</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn sm primary" onClick={() => action('save')}>Save contact</button>
          <button type="button" className="btn sm wa" onClick={() => action('wa')}>Share on WhatsApp</button>
          <button type="button" className="btn sm" onClick={() => action('pdf')}>Print or save as PDF</button>
          <button type="button" className="btn sm ghost" id="bcEdit" onClick={() => setEditing(true)}>Change details</button>
        </div>
      </div>
    );
  }
  return <div className="card"><div className="hd"><h3>Digital business card</h3><span className="chip navy">Manager approves</span></div>{body}</div>;
}

function BajuBox({ user, orders, toast }) {
  const [size, setSize] = useState('M');
  const [qty, setQty] = useState('1');
  const [name, setName] = useState(() => (user.first || '').toUpperCase().slice(0, 12));
  const submit = async (e) => {
    e.preventDefault();
    const n = name.trim().toUpperCase();
    if (!n) { toast('Add the name for the back.'); return; }
    try { await orderBaju(user, { size, qty: +qty, name: n }); toast('Order sent to your manager.'); } catch (er) { toast(failMsg(er)); }
  };
  return (
    <div className="card">
      <div className="hd"><h3>Agent baju</h3><span className="chip gold">Printed by Media team</span></div>
      <form id="bjForm" style={{ display: 'grid', gap: 12 }} onSubmit={submit}>
        <div className="field">Design<div className="small" style={{ fontWeight: 400 }}>QHomes Official Jersey, navy and gold</div></div>
        <div className="grid g2" style={{ gap: 12 }}>
          <label className="field" htmlFor="bjSize">Size<select id="bjSize" value={size} onChange={(e) => setSize(e.target.value)}>{SIZES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="field" htmlFor="bjQty">Quantity<select id="bjQty" value={qty} onChange={(e) => setQty(e.target.value)}>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select></label>
        </div>
        <label className="field" htmlFor="bjName">Name on the back<input id="bjName" maxLength={12} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <div><button className="btn primary" type="submit">Send order to my manager</button></div>
      </form>
      <ul className="list-reset" style={{ marginTop: 8 }} id="bjList">
        {orders.map((b) => (
          <li key={b.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <b style={{ fontWeight: 600 }}>QHomes Official Jersey</b>
              <span className="small muted">Size {b.size} · “{b.name}” · {b.qty} pc</span>
            </div>
            <div className="steps">{BAJU_STEPS.map((s, i) => <div key={s} className={'step ' + (i <= b.st ? 'done' : '')}>{s}</div>)}</div>
          </li>
        ))}
        {!orders.length && <li className="small muted" style={{ paddingTop: 10 }}>No orders yet.</li>}
      </ul>
    </div>
  );
}

// Team leader: cards and baju from their team waiting for them.
function TeamBox({ user, toast }) {
  const list = useTeamRequests(user.team);
  if (!list) return null;
  const cards = list.filter((r) => r.kind === 'card' && r.status === 'pending');
  const baju = list.filter((r) => r.kind === 'baju' && r.st < 2);
  const toMedia = baju.filter((b) => b.st === 1);
  const run = async (fn, msg) => { try { await fn(); toast(msg); } catch (e) { toast(failMsg(e)); } };
  return (
    <div className="card" id="teamReq">
      <div className="hd"><h3>Waiting for you · {user.team}</h3><span className={'chip num ' + (cards.length + baju.filter((b) => b.st === 0).length ? 'warn' : 'good')}>{cards.length + baju.filter((b) => b.st === 0).length}</span></div>
      <ul className="list-reset">
        {cards.map((r) => (
          <li className="task" key={r.id}>
            <span className="tname"><b style={{ fontWeight: 600 }}>{r.whoName}</b><div className="small muted">Business card · {TPL[r.tpl] || r.tpl} · {r.ren || 'no REN'} · {r.phone}</div></span>
            <button type="button" className="btn sm primary" data-cardok={r.who} onClick={() => run(() => approveCard(r), 'Approved. ' + String(r.whoName).split(' ')[0] + "'s digital card is live.")}>Approve card</button>
          </li>
        ))}
        {baju.map((b) => (
          <li className="task" key={b.id}>
            <span className="tname"><b style={{ fontWeight: 600 }}>{b.whoName}</b><div className="small muted">Baju · size {b.size} · “{b.name}” · {b.qty} pc</div></span>
            {b.st === 0 ? <button type="button" className="btn sm primary" data-bajuok={b.id} onClick={() => run(() => bajuStep(b, 1), 'Baju order approved.')}>Approve</button>
              : <span className="chip info">Approved</span>}
          </li>
        ))}
        {!cards.length && !baju.length && <li className="small muted">Nothing waiting. Cards and baju orders from your team show here.</li>}
      </ul>
      {toMedia.length > 0 && (
        <div className="row" style={{ justifyContent: 'flex-start' }}>
          <button type="button" className="btn gold" id="toMedia" onClick={() => run(() => Promise.all(toMedia.map((b) => bajuStep(b, 2))), 'Sent to Media. HQ sees it under Baju orders.')}>Send {toMedia.length} approved baju to Media</button>
        </div>
      )}
    </div>
  );
}

export default function RequestsPage() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const toast = useToast();
  const mine = useMyRequests(user.email);
  if (!mine) return <div className="muted" style={{ padding: 24 }}>Loading…</div>;
  const card = mine.find((r) => r.kind === 'card') || null;
  const orders = mine.filter((r) => r.kind === 'baju').sort((a, b) => b.at - a.at);
  return (<>
    {user.role === 'leader' && user.team && <TeamBox user={user} toast={toast} />}
    <div className="split">
      <CardBox key={card ? card.status + card.at : 'none'} user={user} profile={profile} mine={card} toast={toast} />
      <BajuBox user={user} orders={orders} toast={toast} />
    </div>
  </>);
}
