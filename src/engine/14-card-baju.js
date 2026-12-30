/* ---------- Business card & baju ---------- */
function cardPreview(d,qr){
  return `<div class="bcard tpl-${d.tpl}"><img src="${LOGO_MARK}" alt="" class="bc-logo"><div class="bc-name">${esc(d.name)}</div><div class="bc-role">Real Estate Negotiator · ${esc(d.ren)}</div><div class="bc-tag">${esc(d.tag)}</div><div class="bc-foot"><span>${esc(d.phone)}</span><span>${esc(d.email)}</span><span>${REAL?esc(location.host+'/#p/'+ME.slug):'qhomeprop.my/'+ME.slug}</span></div>${qr?'<canvas class="bc-qr" id="bcQr" width="96" height="96" aria-label="QR code to save contact"></canvas>':''}</div>`;
}
function vRequests(){
  const c=X.card;
  let cardBody;
  if(c.status==='draft') cardBody=`<div style="display:grid;gap:12px">
    <div class="grid g2" style="gap:12px"><label class="field" for="bcName">Name on card<input id="bcName" value="${esc(c.name)}"></label><label class="field" for="bcRen">REN number<input id="bcRen" value="${esc(c.ren)}"></label></div>
    <div class="grid g2" style="gap:12px"><label class="field" for="bcPhone">Phone<input id="bcPhone" value="${esc(c.phone)}" inputmode="tel"></label><label class="field" for="bcEmail">Email<input id="bcEmail" value="${esc(c.email)}" inputmode="email"></label></div>
    <label class="field" for="bcTag">Short tagline<input id="bcTag" maxlength="90" value="${esc(c.tag)}"></label>
    <div class="field">Template<div class="tplpick">${Object.keys(TPL).map(k=>`<label><input type="radio" name="bcTpl" value="${k}" ${k===c.tpl?'checked':''}> ${TPL[k]}</label>`).join('')}</div></div>
    <div id="bcPrev">${cardPreview(c)}</div>
    <div><button class="btn primary" id="bcSend">Submit to my manager</button></div></div>`;
  else if(c.status==='pending') cardBody=`<div style="display:grid;gap:12px">${cardPreview(c)}<div><span class="chip warn">Waiting for your manager</span></div>${REAL?'':'<p class="small muted" style="margin:0">Demo: approve it from My team, then come back here.</p>'}<div><button class="btn sm" id="bcEdit">Edit details</button></div></div>`;
  else cardBody=`<div style="display:grid;gap:12px">${cardPreview(c,true)}<div><span class="chip good">Approved · your digital card is live</span></div>
    <div class="small muted">Scan the QR on the card with a phone camera to save the contact.</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm primary" data-bc="save">Save contact</button><button class="btn sm wa" data-bc="wa">Share on WhatsApp</button><button class="btn sm" data-bc="pdf">Print or save as PDF</button></div></div>`;
  const orders=X.baju.map(b=>`<li style="padding:12px 0;border-bottom:1px solid var(--line)"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b style="font-weight:600">QHomes Official Jersey 2027</b><span class="small muted">Size ${b.size} · “${esc(b.name)}” · ${b.qty} pc</span></div>
    <div class="steps">${BAJU_STEPS.map((s,i)=>`<div class="step ${i<=b.st?'done':''}">${s}</div>`).join('')}</div></li>`).join('');
  return `<div class="split"><div class="card"><div class="hd"><h3>Digital business card</h3><span class="chip navy">Manager approves</span></div>${cardBody}</div>
    <div class="card"><div class="hd"><h3>Agent baju</h3><span class="chip gold">Printed by Media team</span></div>
      <form id="bjForm" style="display:grid;gap:12px">
        <div class="field">Design<div class="small" style="font-weight:400">QHomes Official Jersey 2027, navy and gold</div></div>
        <div class="grid g2" style="gap:12px"><label class="field" for="bjSize">Size<select id="bjSize">${['XS','S','M','L','XL','2XL','3XL'].map(s=>`<option ${s==='M'?'selected':''}>${s}</option>`).join('')}</select></label>
        <label class="field" for="bjQty">Quantity<select id="bjQty">${[1,2,3,4,5].map(n=>`<option>${n}</option>`).join('')}</select></label></div>
        <label class="field" for="bjName">Name on the back<input id="bjName" maxlength="12" value="${esc((ME.first||'').toUpperCase().slice(0,12))}"></label>
        <div><button class="btn primary" type="submit">Send order to my manager</button></div></form>
      <ul class="list-reset" style="margin-top:8px">${orders||'<li class="small muted" style="padding-top:10px">No orders yet.</li>'}</ul></div></div>`;
}

