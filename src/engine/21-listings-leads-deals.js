/* ===================== Important gaps (Dec 2026): photos, listing details, lead follow-up, deals, firm details ===================== */
// ---- Photos live in Firestore "photos" (anyone can view, so they show on public pages): full size + a small thumbnail
const PHC={}, PHWAIT={};
async function savePhoto(file,max){
  if(!REAL) throw new Error('Photos are saved on real accounts only. Sign in with Google to try it.');
  let full=await shrinkImg(file,max||1280,.72); if(full.length>800000) full=await shrinkImg(file,1000,.6);
  const thumb=await shrinkImg(file,480,.68), ref=db.collection('photos').doc();
  try{ await ref.set({d:full,by:ME.name,at:Date.now()}); await db.collection('photos').doc(ref.id+'-t').set({d:thumb,by:ME.name,at:Date.now()}); }
  catch(e){ throw new Error(e.code==='permission-denied'?'Photo uploads are not switched on yet. HQ needs to publish the new firestore.rules.':'Upload failed: '+e.message); }
  PHC[ref.id]=full; PHC[ref.id+'-t']=thumb; return ref.id;
}
const phTag=(id,thumb,alt,cls)=>`<img data-ph="${esc(id)}${thumb?'-t':''}" alt="${esc(alt||'')}"${cls?` class="${cls}"`:''}>`;
function fillPhotos(root){
  if(typeof db==='undefined') return;
  (root||document).querySelectorAll('img[data-ph]').forEach(img=>{ const k=img.dataset.ph; if(img.getAttribute('src')) return;
    if(k in PHC){ if(PHC[k]) img.src=PHC[k]; return; }
    (PHWAIT[k]||(PHWAIT[k]=db.collection('photos').doc(k).get().then(s=>{ const d=s.exists?s.data().d:null; PHC[k]=d||null; return d; }).catch(()=>{ delete PHWAIT[k]; return null; })))
      .then(d=>{ if(d) document.querySelectorAll('img[data-ph="'+k+'"]').forEach(x=>{ if(!x.getAttribute('src')) x.src=d; }); });
  });
}
function galleryHtml(ph,title){
  if(!ph||!ph.length) return '';
  return `<div class="gal"><div class="galmain">${phTag(ph[0],false,title)}</div>${ph.length>1?`<div class="galthumbs">${ph.map((p,i)=>`<button type="button" data-galk="${esc(p)}" aria-label="Photo ${i+1}">${phTag(p,true,'')}</button>`).join('')}</div>`:''}</div>`;
}
// ---- Firm details (HQ sets them once; shown on public pages and listings). Also saved to public/_firm for buyers.
const FIRM0={name:'Quality Homes Realty (M) Sdn. Bhd.',reg:'',phone:'',addr:''};
const firmOf=()=>Object.assign({},FIRM0,S.firm||{});
const firmLine=f=>{ f=f||firmOf(); return f.name+(f.reg?' ('+f.reg+')':''); };
function firmCard(){
  const f=firmOf();
  return `<div class="card"><div class="hd"><h3>Company details</h3><span class="small muted">Shown on every agent's public page and listing</span></div>
    <div class="grid g2"><label class="field" for="fmN">Company name<input id="fmN" value="${esc(f.name)}"></label><label class="field" for="fmR">Estate agency registration no.<input id="fmR" value="${esc(f.reg)}" placeholder="e.g. E (1) 1234"></label></div>
    <div class="grid g2"><label class="field" for="fmP">Office phone (optional)<input id="fmP" value="${esc(f.phone)}" inputmode="tel"></label><label class="field" for="fmA">Office address (optional)<input id="fmA" value="${esc(f.addr)}"></label></div>
    <p class="small muted" style="margin:8px 0 0">Malaysian property adverts usually have to show the agency's name and registration number with the agent's REN. Check the exact wording with the company.</p>
    <div style="margin-top:12px"><button class="btn primary" id="fmSave">Save company details</button></div></div>`;
}
// ---- Malaysian listing details
const LXTRA=[['ttl','Title',['','Strata title','Individual title','Master title','Not issued yet']],['bumi','Bumi status',['','Non-Bumi','Bumi lot']],['occ','Occupancy',['','Vacant','Tenanted','Owner-occupied']],['facing','Facing',['','North','North-east','East','South-east','South','South-west','West','North-west']]];
const psfOf=l=>!l.rent&&+l.sqft&&+l.price?Math.round(l.price/l.sqft):0;
function listingFacts(l){
  const n=v=>(+v).toLocaleString();
  const rows=[['Property type',l.type],['For',l.rent?'Rent':'Sale'],['Area',l.area],['Bedrooms',l.beds||''],['Bathrooms',l.baths||''],['Built-up',l.sqft?n(l.sqft)+' sq ft':''],['Land area',l.land?n(l.land)+' sq ft':''],['Price per sq ft',psfOf(l)?'RM'+n(psfOf(l)):''],
    ['Tenure',l.tenure],['Title',l.ttl],['Bumi status',l.bumi],['Occupancy',l.occ],['Furnishing',l.furn],['Maintenance fee',l.mfee?'RM'+n(l.mfee)+' / month':''],['Car parks',l.cpark||''],['Floor level',l.floor],['Facing',l.facing]].filter(r=>r[1]!==''&&r[1]!=null);
  return `<dl class="lfacts">${rows.map(r=>`<div><dt>${r[0]}</dt><dd>${esc(String(r[1]))}</dd></div>`).join('')}</dl>`;
}
const houseSvg=hue=>`<svg viewBox="0 0 200 100" preserveAspectRatio="xMidYMax meet"><rect x="0" y="86" width="200" height="14" fill="hsl(${+hue||200} 30% 70%)"/><path d="M40 86V50l30-24 30 24v36z" fill="hsl(${+hue||200} 45% 45%)"/><path d="M34 54l36-30 36 30" stroke="#e9b52e" stroke-width="5" fill="none" stroke-linejoin="round"/><rect x="62" y="64" width="16" height="22" fill="#fff" opacity=".85"/><path d="M110 86V36h50v50z" fill="hsl(${+hue||200} 40% 35%)"/></svg>`;

// ---- New / edit listing (with photos and the extra details)
function listingModal(l){
  const ed=!!l, v=(k,d='')=>ed&&l[k]!=null?l[k]:d, opt=(arr,cur)=>arr.map(o=>'<option value="'+o+'" '+(o===cur?'selected':'')+'>'+(o||'Choose (optional)')+'</option>').join('');
  const live=ed&&['Active','Booked','Sold'].includes(l.status), wasSold=ed&&l.status==='Sold';
  let ph=[...(v('ph',[])||[])];
  const sel=(id,label,arr,key)=>'<label class="field" for="'+id+'">'+label+'<select id="'+id+'">'+opt(arr,v(key))+'</select></label>';
  const inp=(id,label,key,ph0,mode)=>'<label class="field" for="'+id+'">'+label+'<input id="'+id+'" value="'+esc(v(key)===0?'':String(v(key)))+'" placeholder="'+(ph0||'')+'"'+(mode?' inputmode="'+mode+'"':'')+'></label>';
  openModal('<h3>'+(ed?'Edit listing':'New listing')+'</h3>'+
    (ed?'':'<p class="small muted" style="margin:0">Fill in what a buyer or co-agent would ask first. Fields with * are needed.</p>')+
    '<div class="lcols"><div class="lcol"><div class="lsec">The property</div>'+
    '<label class="field" for="nT">Project or address *<input id="nT" value="'+esc(v('title'))+'" placeholder="e.g. Taman Bukit Mewah, Kajang"></label>'+
    '<div class="grid g2"><label class="field" for="nA">Area *<input id="nA" value="'+esc(v('area',ME.branch||''))+'" placeholder="e.g. Bangi"></label>'+
    '<label class="field" for="nTy">Property type<select id="nTy">'+opt(LTYPES,v('type','Terrace'))+'</select></label></div>'+
    '<div class="grid g2"><label class="field" for="nR">For sale or rent<select id="nR"><option value="0">For sale</option><option value="1" '+(v('rent')?'selected':'')+'>For rent</option></select></label>'+
    '<label class="field" for="nP"><span id="nPl">'+(v('rent')?'Rent per month (RM) *':'Price (RM) *')+'</span><input id="nP" inputmode="numeric" value="'+(v('price')||'')+'" placeholder="550000"></label></div>'+
    '<div class="grid g3" id="nRooms"><label class="field" for="nB">Bedrooms<input id="nB" inputmode="numeric" value="'+(v('beds')||'')+'" placeholder="3"></label>'+
    '<label class="field" for="nBa">Bathrooms<input id="nBa" inputmode="numeric" value="'+(v('baths')||'')+'" placeholder="2"></label>'+
    '<label class="field" for="nS">Built-up (sq ft) *<input id="nS" inputmode="numeric" value="'+(v('sqft')||'')+'" placeholder="1200"></label></div>'+
    '<div class="grid g3">'+inp('nLa','Land area (sq ft)','land','1650','numeric')+sel('nTe','Tenure',['','Freehold','Leasehold','Malay reserve'],'tenure')+sel('nF','Furnishing',['','Unfurnished','Partly furnished','Fully furnished'],'furn')+'</div>'+
    '<div class="lsec">More details</div>'+
    '<div class="grid g2">'+LXTRA.map(x=>sel('nX'+x[0],x[1],x[2],x[0])).join('')+'</div>'+
    '<div class="grid g3">'+inp('nMf','Maintenance (RM/month)','mfee','250','numeric')+inp('nCp','Car parks','cpark','2','numeric')+inp('nFl','Floor level','floor','e.g. 12')+'</div>'+
    '<p class="small muted" id="nPsf" style="margin:0"></p>'+
    '</div><div class="lcol"><div class="lsec">Photos</div><div class="phgrid" id="nPh"></div>'+
    '<label class="btn sm" style="align-self:flex-start;cursor:pointer">+ Add photos<input type="file" id="nPhF" accept="image/*" multiple hidden></label><span class="small muted" id="nPhMsg">Up to 10 photos. The first one is the cover. '+(REAL?'':'(Photos are saved on real accounts only.)')+'</span>'+
    '<div class="lsec">About it</div><label class="field" for="nD">Description<textarea id="nD" maxlength="1500" placeholder="e.g. Corner lot, renovated kitchen, 5 min to MRT. Viewing on weekends.">'+esc(v('desc'))+'</textarea></label>'+
    '<div class="lsec">Owner (only you and HQ see this)</div>'+
    '<div class="grid g2"><label class="field" for="nO">Owner name *<input id="nO" value="'+esc(v('ownerName'))+'"></label><label class="field" for="nOp">Owner phone *<input id="nOp" inputmode="tel" value="'+esc(v('ownerPhone'))+'" placeholder="012-345 6789"></label></div>'+
    '<div class="lsec">Sharing</div>'+
    '<label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" id="nC" '+(v('cob')?'checked':'')+'> Open for co-broke (other QHomes agents can ask to help sell)</label>'+
    (live?'<label class="field" for="nSt">Status<select id="nSt">'+opt(['Active','Booked','Sold'],l.status)+'</select><span class="small muted">Booked once a buyer pays the deposit, Sold when the deal closes. Marking it Sold asks for the deal details.</span></label>':'')+
    (ed?'':'<label style="display:flex;gap:8px;align-items:flex-start;font-size:14px"><input type="checkbox" id="nOk" style="margin-top:3px"> The owner has agreed to let me market this property, and the details above are correct.</label>')+
    '</div></div><p class="small" id="nErr" style="margin:0;color:var(--bad)"></p>'+
    '<p class="small muted" style="margin:0">'+(!ed?'HQ checks the listing before other agents can see it.':l.status==='Rejected'?'Saving sends the listing to HQ again.':l.status==='Pending approval'?'HQ has not approved this listing yet. Your changes go into the same request.':'Changes show straight away.')+'</p>'+
    '<div class="row">'+(ed?'<button class="btn danger" id="delLst" style="margin-right:auto">Remove listing</button>':'')+'<button class="btn" data-close>Cancel</button><button class="btn primary" id="saveL">'+(!ed||l.status==='Rejected'?'Submit for approval':'Save changes')+'</button></div>',()=>{
    const $i=id=>document.getElementById(id), num=id=>+($i(id).value||'').replace(/[^\d]/g,'');
    const rooms=()=>{ $i('nRooms').querySelectorAll('label')[0].hidden=$i('nRooms').querySelectorAll('label')[1].hidden=NOROOMS.test($i('nTy').value); };
    rooms(); $i('nTy').onchange=rooms;
    const psf=()=>{ const p=num('nP'), s=num('nS'); $i('nPsf').textContent=$i('nR').value!=='1'&&p&&s?'Price per sq ft: RM'+Math.round(p/s).toLocaleString():''; };
    $i('nR').onchange=()=>{ $i('nPl').textContent=$i('nR').value==='1'?'Rent per month (RM) *':'Price (RM) *'; $i('nP').placeholder=$i('nR').value==='1'?'1800':'550000'; psf(); };
    $i('nP').oninput=$i('nS').oninput=psf; psf();
    const drawPh=()=>{ $i('nPh').innerHTML=ph.map((id,i)=>`<div class="phitem">${phTag(id,true,'Photo '+(i+1))}${i===0?'<span class="chip gold">Cover</span>':`<button type="button" class="phcover" data-phc="${i}" title="Make cover">★</button>`}<button type="button" class="phx" data-phx="${i}" aria-label="Remove photo ${i+1}">×</button></div>`).join('');
      fillPhotos($i('nPh'));
      $i('nPh').querySelectorAll('[data-phx]').forEach(b=>b.onclick=()=>{ ph.splice(+b.dataset.phx,1); drawPh(); });
      $i('nPh').querySelectorAll('[data-phc]').forEach(b=>b.onclick=()=>{ const k=+b.dataset.phc; ph.unshift(ph.splice(k,1)[0]); drawPh(); }); };
    drawPh();
    $i('nPhF').onchange=async e=>{ const fs=[...e.target.files].slice(0,10-ph.length), msg=$i('nPhMsg'); e.target.value='';
      if(!fs.length){ msg.textContent='You already have 10 photos. Remove one to add another.'; return; }
      const save=$i('saveL'); save.disabled=true;
      for(let i=0;i<fs.length;i++){ msg.textContent='Uploading photo '+(i+1)+' of '+fs.length+'…'; try{ ph.push(await savePhoto(fs[i])); drawPh(); }catch(er){ msg.textContent=er.message; msg.style.color='var(--bad)'; save.disabled=false; return; } }
      msg.textContent=ph.length+' photo'+(ph.length===1?'':'s')+'. The first one is the cover.'; msg.style.color=''; save.disabled=false; };
    let delArm=false; const del=$i('delLst');
    del&&(del.onclick=()=>{ if(!delArm){ delArm=true; del.textContent='Press again to remove'; return; }
      S.listings=S.listings.filter(x=>x.id!==l.id); S.approvals=S.approvals.filter(x=>!(x.k==='Listing'&&x.lid===l.id));
      closeModal(); toast('Listing removed.'); render(); });
    $i('saveL').onclick=()=>{
      const err=$i('nErr'), t=$i('nT').value.trim(), area=$i('nA').value.trim(), p=num('nP'), sq=num('nS'), ty=$i('nTy').value, nr=NOROOMS.test(ty);
      const on=$i('nO').value.trim(), op=$i('nOp').value.trim();
      const miss=[!t&&'project or address',!area&&'area',!p&&($i('nR').value==='1'?'rent':'price'),!sq&&'built-up size',!on&&'owner name',!op&&'owner phone'].filter(Boolean);
      if(miss.length){ err.textContent='Please add the '+miss.join(', ')+'.'; return; }
      if(op.replace(/\D/g,'').length<9){ err.textContent='Owner phone looks too short.'; return; }
      if(!ed&&!$i('nOk').checked){ err.textContent='Tick the box to confirm the owner agreed.'; return; }
      const d={title:t,area,type:ty,rent:$i('nR').value==='1',price:p,beds:nr?0:num('nB'),baths:nr?0:num('nBa'),sqft:sq,land:num('nLa'),tenure:$i('nTe').value,furn:$i('nF').value,
        mfee:num('nMf'),cpark:num('nCp'),floor:$i('nFl').value.trim(),desc:$i('nD').value.trim(),ownerName:on,ownerPhone:op,cob:$i('nC').checked,ph:ph.slice()};
      LXTRA.forEach(x=>{ d[x[0]]=$i('nX'+x[0]).value; });
      const txt=t+', '+rm(p,d.rent);
      if(!ed){ const id=Date.now();
        S.listings.unshift(Object.assign({id,status:'Pending approval',owner:ME.name,hue:Math.floor(Math.random()*360),date:today()},d));
        S.approvals.unshift({k:'Listing',t:txt,by:ME.name,lid:id,a:ME.name,d:today()}); closeModal(); toast('Listing sent to HQ for approval.'); render(); return; }
      Object.assign(l,d);
      if(live&&$i('nSt')) l.status=$i('nSt').value;
      if(l.status==='Rejected'){ l.status='Pending approval'; S.approvals.unshift({k:'Listing',t:txt,by:ME.name,lid:l.id,a:ME.name,d:today()}); closeModal(); toast('Listing sent to HQ again.'); render(); return; }
      if(l.status==='Pending approval'){ const ap=S.approvals.find(x=>x.k==='Listing'&&x.lid===l.id); if(ap) ap.t=txt; else S.approvals.unshift({k:'Listing',t:txt,by:ME.name,lid:l.id,a:ME.name,d:today()}); }
      closeModal(); render();
      if(!wasSold&&l.status==='Sold'&&!(S.deals||[]).some(x=>x.lid===l.id)){ toast('Listing marked Sold. Now record the deal.'); dealModal(null,l); }
      else toast('Listing updated.'); };
  },'x');
}
// ---- Listing details (tap a listing card)
function listingView(l){
  const mine=l.owner===ME.name, hq=ROLE==='hq', rq=mine?null:myRequestOn(l), own=S.agents.find(a=>a[0]===l.owner)||[], ren=l.owner===ME.name?ME.ren:P(l.owner).ren;
  const stc={Active:'good','Pending approval':'warn',Booked:'gold',Sold:'info',Rejected:'bad'}[l.status]||'navy';
  openModal(`${galleryHtml(l.ph,l.title)||`<div class="photo" style="aspect-ratio:16/7">${houseSvg(l.hue)}</div>`}
    <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap"><div><div class="price num" style="font-size:24px">${rm(l.price,l.rent)}</div>${psfOf(l)?`<div class="small muted num">RM${psfOf(l).toLocaleString()} per sq ft</div>`:''}</div><span class="chip ${stc}">${esc(l.status)}</span></div>
    <h3 style="margin:0">${esc(l.title)}</h3>
    ${l.desc?`<p style="margin:0;white-space:pre-line">${esc(l.desc)}</p>`:''}
    ${listingFacts(l)}
    <p class="small muted" style="margin:0">Marketed by <b>${esc(l.owner)}</b>${ren?' ('+esc(ren)+')':''}${own[2]?' · '+esc(own[2]):''} · ${esc(firmLine())}${l.date?' · listed '+fmtD(l.date):''}</p>
    ${(mine||hq)&&(l.ownerName||l.ownerPhone)?`<div class="card" style="background:#f7f8fb;padding:12px"><div class="small muted">Owner (only ${mine?'you':'the agent'} and HQ see this)</div><b>${esc(l.ownerName||'')}</b> ${l.ownerPhone?`· <a href="tel:${esc(l.ownerPhone.replace(/[^\d+]/g,''))}">${esc(l.ownerPhone)}</a>`:''}</div>`:''}
    <div class="row">${mine?`<button class="btn" id="lvEdit">Edit</button>${l.status==='Active'?'<button class="btn" id="lvShare">Share with a client</button>':''}`:''}${!mine&&l.cob&&l.status==='Active'&&(!rq||rq.state==='rejected'||rq.state==='declined')&&ROLE!=='hq'?'<button class="btn" id="lvCob">Request co-broke</button>':''}<button class="btn primary" data-close>Close</button></div>`,()=>{
    const e=document.getElementById('lvEdit'); e&&(e.onclick=()=>{ closeModal(); listingModal(l); });
    const s=document.getElementById('lvShare'); s&&(s.onclick=()=>shareListing(l));
    const c=document.getElementById('lvCob'); c&&(c.onclick=()=>{ closeModal(); const b=document.querySelector('[data-cob="'+l.id+'"]'); if(b) b.click(); else toast('Open the Listings page to request co-broke.'); });
  },'wide');
}
function shareListing(l){
  if(!REAL){ toast('Sharing links work on real accounts. Sign in with Google to try it.'); return; }
  publishPage(ME.name);
  const u=pageUrl(ME.slug)+'/'+l.id, msg=`${l.title}\n${rm(l.price,l.rent)} · ${l.type}${l.beds?' · '+l.beds+' bed':''}${l.sqft?' · '+(+l.sqft).toLocaleString()+' sq ft':''}\nPhotos and details: ${u}\n\n${ME.name}${ME.ren?' ('+ME.ren+')':''}, QHomes Realty`;
  openModal(`<h3>Share this listing</h3><p class="small muted" style="margin:0">Send this link to a client. They see the photos and details, and can WhatsApp you or send an enquiry. Owner details are never shown.</p>
    <label class="field" for="shU">Link<input id="shU" value="${esc(u)}" readonly></label>
    <div class="row"><button class="btn" data-close>Close</button><button class="btn" id="shCopy">Copy link</button><a class="btn wa" target="_blank" rel="noopener" href="${esc(waLink('',msg))}">Send on WhatsApp</a></div>`,()=>{
    document.getElementById('shCopy').onclick=async()=>{ try{ await navigator.clipboard.writeText(u); toast('Link copied.'); }catch(_){ document.getElementById('shU').select(); toast('Select the link and copy it.'); } };
  });
}
// ---- Lead follow-up
const LEAD_ST=['New','Contacted','Viewing','Negotiating','Closed','Lost'], LEAD_CH={New:'info',Contacted:'navy',Viewing:'gold',Negotiating:'warn',Closed:'good',Lost:'grey'};
const leadSt=l=>l.st||'New';
const leadPhone=l=>(l.ph||((String(l.who||'').match(/(\+?\d[\d\s-]{7,}\d)/)||[])[1]||'')).trim();
const leadName=l=>String(l.who||'').split(' · ')[0]||'Buyer';
const leadOpen=l=>!['Closed','Lost'].includes(leadSt(l));
let leadStF='open';
function leadModal(l){
  const ph=leadPhone(l);
  openModal(`<h3>${esc(leadName(l))}</h3><p class="small muted" style="margin:0">${esc(l.s)} · ${relDay(l.d)} · ${esc(l.l||'General enquiry')}${ph?' · '+esc(ph):''}</p>
    ${l.m?`<div class="card" style="background:#f7f8fb;padding:12px"><div class="small muted">Their message</div>${esc(l.m)}</div>`:''}
    <div class="grid g2"><label class="field" for="lmS">Status<select id="lmS">${LEAD_ST.map(s=>`<option ${s===leadSt(l)?'selected':''}>${s}</option>`).join('')}</select></label>
      <label class="field" for="lmF">Follow up on<input id="lmF" type="date" value="${esc(l.fu||'')}"></label></div>
    <label class="field" for="lmN">Add a note<textarea id="lmN" maxlength="600" placeholder="e.g. Wants 3-bedroom near MRT, budget RM600k. Viewing Saturday 11 am."></textarea></label>
    ${(l.notes||[]).length?`<ul class="list-reset small" style="max-height:160px;overflow:auto">${l.notes.slice().reverse().map(n=>`<li style="padding:6px 0;border-bottom:1px dashed var(--line)"><span class="muted">${fmtD(n.d)}</span> · ${esc(n.t)}</li>`).join('')}</ul>`:''}
    <div class="row">${ph?`<a class="btn wa" target="_blank" rel="noopener" href="${esc(waLink(ph,'Hi '+leadName(l).split(' ')[0]+', this is '+ME.first+' from QHomes Realty.'))}">WhatsApp</a><a class="btn" href="tel:${esc(ph.replace(/[^\d+]/g,''))}">Call</a>`:''}<button class="btn" data-close>Cancel</button><button class="btn primary" id="lmSave">Save</button></div>`,()=>{
    document.getElementById('lmSave').onclick=()=>{ const t=document.getElementById('lmN').value.trim(); l.st=document.getElementById('lmS').value; l.fu=document.getElementById('lmF').value||'';
      if(t) (l.notes=l.notes||[]).push({d:today(),t}); if(!leadOpen(l)) l.fu=''; closeModal(); toast('Lead updated.'); render(); };
  });
}
function followUps(){ return ROLE==='hq'?[]:S.leadLog.filter(l=>l.a===ME.name&&leadOpen(l)&&l.fu&&l.fu<=today()).sort((a,b)=>a.fu<b.fu?-1:1); }
function followBanner(){
  const f=followUps(); if(!f.length) return '';
  return `<div class="card nudge" style="flex-direction:column;align-items:stretch"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>Follow-ups due (${f.length})</b><span class="small muted">From My QHomeProp page → My leads</span></div>
    <ul class="list-reset">${f.slice(0,5).map(l=>`<li class="task"><span class="tname"><b style="font-weight:600">${esc(leadName(l))}</b><div class="small muted">${l.fu<today()?'Overdue since '+fmtD(l.fu):'Today'} · ${esc(l.l||'')} · <span class="chip ${LEAD_CH[leadSt(l)]}">${leadSt(l)}</span></div></span><button class="btn sm primary" data-leadopen="${l.i}">Open</button></li>`).join('')}</ul></div>`;
}
// ---- Closed deals
const DEAL_CAT=['Subsale','Project','Rental'];
const rmTxt=n=>'RM'+Math.round(+n||0).toLocaleString('en-MY');
function dealModal(d,l){
  const ed=!!d, cob=l?(S.cobs||[]).find(q=>q.lid===l.id&&q.state==='approved'):null;
  const pre=d||{t:l?l.title:'',cat:l&&l.rent?'Rental':'Subsale',price:l?l.price:'',d:today(),comm:'',cw:cob?cob.from:'',share:cob?100-cob.share:50,lid:l?l.id:null};
  const others=S.agents.filter(a=>a[0]!==ME.name&&a[3]!=='HQ'&&a[5]!=='Inactive').map(a=>a[0]).sort();
  openModal(`<h3>${ed?'Edit deal':'Record a closed deal'}</h3><p class="small muted" style="margin:0">Deals count toward the yearly awards. Record a deal once the sale or tenancy is signed.</p>
    <label class="field" for="dlT">Property<input id="dlT" value="${esc(pre.t)}" placeholder="e.g. Taman Seri Putra, Bangi"></label>
    <div class="grid g3"><label class="field" for="dlC">Type<select id="dlC">${DEAL_CAT.map(c=>`<option ${c===pre.cat?'selected':''}>${c}</option>`).join('')}</select></label>
      <label class="field" for="dlP"><span id="dlPl">${pre.cat==='Rental'?'Monthly rent (RM)':'Sale price (RM)'}</span><input id="dlP" inputmode="numeric" value="${pre.price||''}"></label>
      <label class="field" for="dlD">Date signed<input id="dlD" type="date" value="${esc(pre.d)}" max="${today()}"></label></div>
    <div class="grid g3"><label class="field" for="dlM">My commission (RM, optional)<input id="dlM" inputmode="numeric" value="${pre.comm||''}"></label>
      <label class="field" for="dlW">Co-broke with (optional)<select id="dlW"><option value="">No co-broke</option>${others.map(n=>`<option ${n===pre.cw?'selected':''}>${esc(n)}</option>`).join('')}</select></label>
      <label class="field" for="dlS">My share (%)<input id="dlS" type="number" min="1" max="99" value="${pre.share||50}"></label></div>
    <p class="small" id="dlErr" style="margin:0;color:var(--bad)"></p>
    <div class="row">${ed?'<button class="btn danger" id="dlDel" style="margin-right:auto">Delete deal</button>':''}<button class="btn" data-close>${l&&!ed?'Later':'Cancel'}</button><button class="btn primary" id="dlSave">${ed?'Save changes':'Record deal'}</button></div>`,()=>{
    const $i=id=>document.getElementById(id), share=()=>{ $i('dlS').closest('label').hidden=!$i('dlW').value; };
    share(); $i('dlW').onchange=share; $i('dlC').onchange=()=>{ $i('dlPl').textContent=$i('dlC').value==='Rental'?'Monthly rent (RM)':'Sale price (RM)'; };
    let arm=false; const del=$i('dlDel'); del&&(del.onclick=()=>{ if(!arm){ arm=true; del.textContent='Press again to delete'; return; } S.deals=S.deals.filter(x=>x!==d); closeModal(); toast('Deal deleted.'); render(); });
    $i('dlSave').onclick=()=>{ const t=$i('dlT').value.trim(), price=+$i('dlP').value.replace(/[^\d]/g,''), dt=$i('dlD').value, cw=$i('dlW').value, sh=Math.round(+$i('dlS').value);
      if(!t||!price||!dt){ $i('dlErr').textContent='Add the property, the price and the date.'; return; }
      if(cw&&!(sh>=1&&sh<=99)){ $i('dlErr').textContent='Your share must be between 1 and 99%.'; return; }
      const o={t,cat:$i('dlC').value,price,d:dt,comm:+$i('dlM').value.replace(/[^\d]/g,'')||0,cw,share:cw?sh:100};
      if(ed) Object.assign(d,o); else (S.deals=S.deals||[]).push(Object.assign({id:Date.now(),a:ME.name,lid:pre.lid||null},o));
      closeModal(); toast(ed?'Deal updated.':'Deal recorded. It counts toward the yearly awards.'); render(); };
  });
}
function myDealsCard(){
  const yr=today().slice(0,4), mine=(S.deals||[]).filter(d=>d.a===ME.name||d.cw===ME.name).sort((a,b)=>a.d<b.d?1:-1);
  const shareOf=d=>d.a===ME.name?(d.cw?d.share:100):100-d.share, y=mine.filter(d=>d.d.startsWith(yr)&&d.cat!=='Rental');
  return `<div class="card"><div class="hd"><h3>My deals</h3><button class="btn gold" id="dealNew">+ Record a deal</button></div>
    <div class="grid g3" style="margin-bottom:12px"><div class="card tile"><div class="k">Deals in ${yr}</div><div class="v num">${y.length}</div></div><div class="card tile"><div class="k">My sales value ${yr}</div><div class="v num">${rmTxt(y.reduce((s,d)=>s+d.price*shareOf(d)/100,0))}</div></div><div class="card tile"><div class="k">My commission ${yr}</div><div class="v num">${rmTxt(mine.filter(d=>d.a===ME.name&&d.d.startsWith(yr)).reduce((s,d)=>s+(d.comm||0),0))}</div></div></div>
    ${mine.length?`<div class="tablewrap"><table><thead><tr><th>Date</th><th>Property</th><th>Type</th><th class="num">Price</th><th>Co-broke</th><th class="num">Commission</th></tr></thead><tbody>${mine.map(d=>`<tr ${d.a===ME.name?`data-dealopen="${d.id}" style="cursor:pointer"`:''}><td class="num" style="white-space:nowrap">${fmtD(d.d)}</td><td><b>${esc(d.t)}</b></td><td>${esc(d.cat)}</td><td class="num">${rmTxt(d.price)}${d.cat==='Rental'?'/mo':''}</td><td class="small">${d.cw?esc(d.a===ME.name?d.cw:d.a)+' · you '+shareOf(d)+'%':'—'}</td><td class="num">${d.a===ME.name&&d.comm?rmTxt(d.comm):'—'}</td></tr>`).join('')}</tbody></table></div>
      <p class="small muted" style="margin:8px 0 0">Tap a deal you recorded to change or delete it. Co-broke deals count for both agents by their share.</p>`:'<p class="muted" style="margin:0">No deals recorded yet. Marking a listing as Sold asks you to record it, or use + Record a deal (for project sales too).</p>'}</div>`;
}
function dealCredits(yr){
  const out={};
  (S.deals||[]).filter(d=>String(d.d).startsWith(yr)&&d.cat!=='Rental').forEach(d=>{
    const add=(n,sh)=>{ const o=out[n]||(out[n]={n,subsale:0,project:0,subsaleN:0,projectN:0}), k=d.cat==='Project'?'project':'subsale'; o[k]+=d.price*sh; o[k+'N']++; };
    if(d.cw){ add(d.a,(d.share||50)/100); add(d.cw,1-(d.share||50)/100); } else add(d.a,1); });
  return Object.values(out);
}
function awardsFromDeals(yr){
  const rows=[]; dealCredits(yr).forEach(o=>['subsale','project'].forEach(c=>{ if(o[c+'N']) rows.push({n:o.n,cat:c,sales:rmTxt(o[c]),vol:o[c+'N']+' deal'+(o[c+'N']===1?'':'s')}); }));
  return rows;
}
document.addEventListener('click',e=>{
  const g=e.target.closest('[data-galk]'); if(g){ const m=g.closest('.gal').querySelector('.galmain img'); m.dataset.ph=g.dataset.galk; m.removeAttribute('src'); fillPhotos(m.parentNode); return; }
  const lo=e.target.closest('[data-leadopen]'); if(lo){ const l=S.leadLog.find(x=>String(x.i)===lo.dataset.leadopen); if(l) leadModal(l); return; }
  const dl=e.target.closest('[data-dealopen]'); if(dl){ const d=(S.deals||[]).find(x=>String(x.id)===dl.dataset.dealopen); if(d) dealModal(d); return; }
  if(e.target.closest('#dealNew')){ dealModal(); return; }
  const sh=e.target.closest('[data-lshare]'); if(sh){ const l=S.listings.find(x=>String(x.id)===sh.dataset.lshare); if(l) shareListing(l); return; }
  const lv=e.target.closest('[data-lview]'); if(lv&&!e.target.closest('button,a,select,input,label')){ const l=S.listings.find(x=>String(x.id)===lv.dataset.lview); if(l) listingView(l); return; }
  if(e.target.closest('#fmSave')){ const v=id=>document.getElementById(id).value.trim(); S.firm={name:v('fmN')||FIRM0.name,reg:v('fmR'),phone:v('fmP'),addr:v('fmA')};
    if(REAL) db.collection('public').doc('_firm').set({...S.firm,updatedAt:Date.now()}).catch(()=>{}); toast('Company details saved. Public pages show them now.'); render(); return; }
  if(e.target.closest('#awDeals')){ const y=String(+(document.getElementById('awYear')||{}).value||today().slice(0,4)), el=(document.getElementById('awElig')||{}).checked, rows=awardsFromDeals(y);
    if(!rows.length){ const er=document.getElementById('awErr'); if(er) er.textContent='No subsale or project deals are recorded for '+y+' yet.'; return; }
    S.awards={file:'deals recorded in the Agent Hub',year:y,elig:!!el,rows,bad:[]}; toast(rows.length+' rankings made from recorded deals.'); render(); return; }
});

// ---- QHomeProp public page: whole page (#p/slug) or one listing (#p/slug/id)
function renderPublic(path){
  const [slug,lid]=String(path).split('/'), root=document.getElementById('root');
  root.innerHTML='<div class="muted" style="padding:48px;text-align:center">Loading…</div>';
  Promise.all([db.collection('public').doc(slug).get(),db.collection('public').doc('_firm').get().catch(()=>null)]).then(([s,fs])=>{
    const d=s.exists?s.data():null, firm=Object.assign({},FIRM0,fs&&fs.exists?fs.data():{});
    if(!d||d.off){ root.innerHTML=`<div class="susp"><div class="card"><img src="${LOGO_MARK}" alt="QHomes Realty" style="height:64px;width:auto"><h2 style="font-size:22px">This page is not available</h2><p class="muted" style="margin:0">The agent's page may have moved or is offline.</p></div></div>`; return; }
    const first=String(d.name).split(/\s+/)[0], L=d.listings||[], one=lid?L.find(l=>String(l.id)===lid):null;
    const foot=`<div class="small muted" style="text-align:center">${esc(firmLine(firm))}${firm.addr?' · '+esc(firm.addr):''}${firm.phone?' · '+esc(firm.phone):''}<br>${esc(d.name)}${d.ren?' · '+esc(d.ren):''} · Your Quality Home Begins Here</div>`;
    const card=l=>`<a class="card lcard publink" href="#p/${esc(slug)}/${esc(String(l.id))}" style="padding:12px;color:inherit;text-decoration:none"><div class="photo">${l.ph&&l.ph.length?phTag(l.ph[0],true,l.t):houseSvg(l.hue)}</div><div class="price num">${rm(+l.price||0,l.rent)}</div><b>${esc(l.t)}</b><div class="small muted">${esc(l.type)} · ${l.rent?'For rent':'For sale'}${l.area?' · '+esc(l.area):''}</div><div class="facts num">${l.beds?`<span>${l.beds} bed</span>`:''}${l.baths?`<span>${l.baths} bath</span>`:''}${l.sqft?`<span>${(+l.sqft).toLocaleString()} sq ft</span>`:''}${psfOf(l)?`<span>RM${psfOf(l).toLocaleString()} psf</span>`:''}</div></a>`;
    const hero=`<div class="zhero"><div class="big">${d.pic?phTag(d.pic,false,d.name):esc(initials(d.name))}</div><div style="flex:1;min-width:220px">
      <div class="tag small">QHomes Realty${d.branch?' · '+esc(d.branch):''}</div><h2>${esc(d.name)}</h2><div style="color:#c9d4ee" class="small">${esc(d.ren||'')}</div>
      ${one?'':`<p style="margin:10px 0 0;max-width:56ch;color:#e3e9f7">${esc(d.bio||`I help buyers and owners${d.branch?' around '+d.branch:''}, from the first viewing to the keys.`)}</p>`}</div>
      <div style="display:flex;flex-direction:column;gap:8px">${d.phone?`<button class="btn wa" id="pWa">WhatsApp ${esc(first)}</button><span class="small" style="color:#c9d4ee">${esc(d.phone)}</span>`:''}</div></div>`;
    const form=`<form class="card" id="pEnq" style="display:grid;gap:12px;grid-template-columns:1fr 1fr"><h3 style="grid-column:1/-1">Ask ${esc(first)} about ${one?'this property':'a property'}</h3>
        <label class="field" for="peN">Name<input id="peN" required maxlength="80"></label><label class="field" for="peP">Phone<input id="peP" required inputmode="tel" maxlength="30"></label>
        ${L.length&&!one?`<label class="field" for="peL" style="grid-column:1/-1">Property<select id="peL"><option>General enquiry</option>${L.map(l=>`<option>${esc(l.t)}</option>`).join('')}</select></label>`:''}
        <label class="field" for="peM" style="grid-column:1/-1">Message<textarea id="peM" maxlength="800">${one?`Hi, I'm interested in ${esc(one.t)}. Is it still available?`:"Hi, I'm interested in one of your listings. Is it still available?"}</textarea></label>
        <div style="grid-column:1/-1;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button class="btn primary" type="submit">Send enquiry</button><span class="small" id="peMsg"></span></div></form>`;
    let body;
    if(lid&&!one) body=`<p class="muted" style="margin:0;text-align:center">This listing is no longer available. <a href="#p/${esc(slug)}">See ${esc(first)}'s other listings</a>.</p>`;
    else if(one) body=`<div><a href="#p/${esc(slug)}" class="small">← All listings by ${esc(first)}</a></div>
      <div class="card" style="display:grid;gap:12px">${galleryHtml(one.ph,one.t)||`<div class="photo" style="aspect-ratio:16/7">${houseSvg(one.hue)}</div>`}
        <div><div class="price num" style="font-size:26px">${rm(+one.price||0,one.rent)}</div>${psfOf(one)?`<div class="small muted num">RM${psfOf(one).toLocaleString()} per sq ft</div>`:''}</div>
        <h2 style="margin:0;font-size:22px">${esc(one.t)}</h2>${one.desc?`<p style="margin:0;white-space:pre-line">${esc(one.desc)}</p>`:''}${listingFacts({...one,title:one.t})}</div>`;
    else body=L.length?`<div class="grid g3">${L.map(card).join('')}</div>`:'<p class="muted" style="margin:0;text-align:center">No listings right now. Send an enquiry and '+esc(first)+' will help you find one.</p>';
    root.innerHTML=`<div class="pubpage"><div class="browser" style="max-width:1100px;margin:24px auto">${hero}<div class="zbody">${body}${form}${foot}</div></div></div>`;
    document.title=one?one.t+' · '+d.name:d.name+' · QHomes Realty';
    fillPhotos(root); window.scrollTo&&window.scrollTo(0,0);
    const enq=db.collection('public').doc(slug).collection('enq'), about=one?one.t:null;
    const wa=document.getElementById('pWa'); wa&&(wa.onclick=()=>{ window.open(waLink(d.phone,`Hi ${first}, I found your QHomes page${about?' and I would like to ask about '+about:''}.`),'_blank','noopener'); enq.add({k:'wa',at:Date.now(),...(about?{l:about.slice(0,200)}:{})}).catch(()=>{}); });
    document.getElementById('pEnq').onsubmit=e=>{ e.preventDefault(); const m=document.getElementById('peMsg'), n=document.getElementById('peN').value.trim(), ph=document.getElementById('peP').value.trim(), sel=document.getElementById('peL');
      if(!n||ph.replace(/\D/g,'').length<9){ m.textContent='Add your name and a phone number.'; m.style.color='var(--bad)'; return; }
      m.textContent='Sending…'; m.style.color='';
      enq.add({k:'form',n,p:ph,l:(about||(sel?sel.value:'QHomeProp page')).slice(0,200),m:document.getElementById('peM').value.trim().slice(0,800),at:Date.now()}).then(()=>{ e.target.reset(); m.textContent='Sent. '+first+' will contact you soon.'; m.style.color='var(--good)'; }).catch(()=>{ m.textContent='Could not send. Please WhatsApp instead.'; m.style.color='var(--bad)'; }); };
  }).catch(e=>{ root.innerHTML='<div class="muted" style="padding:48px;text-align:center">'+(e&&e.code==='permission-denied'?'This page is not available yet.':'This page could not be loaded. Check the internet connection and try again.')+'</div>'; });
}

{ const om=openModal; openModal=function(h,r,w){ om(h,r,w); fillPhotos(document.getElementById('modal')||document); }; }
document.addEventListener('change',e=>{ if(e.target.id==='leadStF'){ leadStF=e.target.value; render(); } });
