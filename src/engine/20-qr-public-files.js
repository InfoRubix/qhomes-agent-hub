/* ===================== Real features (Dec 2026): QR codes, camera scan, public page, files ===================== */
const loadJs=(()=>{ const P0={}; return u=>P0[u]||(P0[u]=new Promise((ok,no)=>{ const s=document.createElement('script'); s.src=u; s.async=true; s.onload=()=>ok(); s.onerror=()=>{ delete P0[u]; no(new Error('Could not load a helper. Check the internet connection.')); }; document.head.appendChild(s); })); })();
const QR_LIB='https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js', SCAN_LIB='https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';
const APP_URL=()=>location.origin+location.pathname;
const clockNow=()=>new Date().toLocaleTimeString('en-MY',{hour:'numeric',minute:'2-digit'});
const h32=s=>{ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0).toString(36); };
const b64e=s=>btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const b64d=s=>decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/'))));
const slugOf=n=>String(n||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const pageUrl=slug=>APP_URL()+'#p/'+slug;
function waLink(phone,text){ let d=String(phone||'').replace(/\D/g,''); if(d.startsWith('0')) d='6'+d; return 'https://wa.me/'+d+(text?'?text='+encodeURIComponent(text):''); }

// A real, scannable QR code drawn on a canvas
function drawQR(cv,text){
  if(!cv||!cv.getContext) return; const ctx=cv.getContext('2d'); if(!ctx||typeof ctx.fillRect!=='function') return;
  const W=cv.width; ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,W);
  loadJs(QR_LIB).then(()=>{
    const q=window.qrcode(0,'M'); q.addData(unescape(encodeURIComponent(String(text)))); q.make();
    const n=q.getModuleCount(), qz=2, s=W/(n+qz*2);
    ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,W); ctx.fillStyle='#071c4a';
    for(let r=0;r<n;r++) for(let c=0;c<n;c++) if(q.isDark(r,c)) ctx.fillRect(Math.floor((c+qz)*s),Math.floor((r+qz)*s),Math.ceil(s),Math.ceil(s));
  }).catch(()=>{ ctx.fillStyle='#071c4a'; ctx.font='13px sans-serif'; ctx.fillText('QR needs internet',12,W/2); });
}
// Check-in codes: a link that changes every 30 seconds, so a photo of the screen stops working
const qrSlot=()=>Math.floor(Date.now()/30000);
function venueCode(e){ const body=b64e(JSON.stringify({d:today(),t:e.t,k:e.k,tm:e.team||'',s:qrSlot()})); return APP_URL()+'#ci='+body+'.'+h32('qhv|'+body); }
function agentCode(name){ const body=b64e(name); return APP_URL()+'#ag='+body+'.'+h32('qha|'+body); }
function rotQR(cv,mk,countEl,timerName){   // draws the code now and again every 30 s
  if(!cv) return; let last=-1;
  const tick=()=>{ const s=qrSlot(); if(s!==last){ last=s; drawQR(cv,mk()); } const el=typeof countEl==='string'?document.getElementById(countEl):countEl; if(el) el.textContent=30-Math.floor(Date.now()/1000)%30; };
  tick(); const id=setInterval(tick,1000);
  if(timerName==='modal'){ clearInterval(window._camT); window._camT=id; } else { clearInterval(qrTimer); qrTimer=id; }
}
function parseCode(text){ const m=String(text||'').match(/#(ci|ag)=([A-Za-z0-9_-]+)\.([a-z0-9]+)/); if(!m) return null;
  if(m[3]!==h32((m[1]==='ci'?'qhv|':'qha|')+m[2])) return null;
  try{ return m[1]==='ci'?{kind:'ci',...JSON.parse(b64d(m[2]))}:{kind:'ag',name:b64d(m[2])}; }catch(_){ return null; } }
function venueTaskPoints(){ // a check-in also ticks one "venue" task in the agent's live challenge
  const row=S.agents.find(a=>a[0]===ME.name); if(!row) return 0; const ag=A(row); let pts=0;
  Q.liveChallenges().filter(c=>coversAgent(c,ag)).some(c=>{ const t=c.tasks.find(t=>t.type==='venue'&&!S.pointLog.some(e=>e.a===ME.name&&e.c===c.id&&e.t===t.t)); if(t&&completeTask(ME.name,c,t)){ pts=t.pts; return true; } return false; });
  return pts;
}
function venueCheckin(p){ // p from parseCode; returns {ok,msg}
  if(ROLE==='hq') return {msg:'HQ shows this code. Agents scan it to check in.'};
  const s=qrSlot(); if(p.s<s-3||p.s>s+1) return {msg:'This code has expired. Scan the code on the screen now. It changes every 30 seconds.'};
  if(p.d!==today()) return {msg:'This code is for another day.'};
  if(p.tm&&p.tm!==ME.team) return {msg:'This check-in is only for '+p.tm+'.'};
  const ei=S.events.findIndex(e=>e.d===p.d&&e.t===p.t), m=ei>=0?(S.att[ME.name]||'')[ei]:'';
  if(m==='P'||m==='L') return {ok:true,msg:'You are already checked in to '+p.t+'.'};
  recordCheckin(p.t,p.k,'Venue QR · '+clockNow(),p.tm||null);
  if(!REAL){ const i=(X.next||[]).findIndex(e=>e.t===p.t); if(i>=0) X.checked[i]='QR '+clockNow(); }
  const pts=venueTaskPoints();
  return {ok:true,msg:'Checked in: '+p.t+'.'+(pts?' +'+pts+' challenge points.':'')};
}
// Camera scanner (works on phones; on a computer you can pick a photo of the QR instead)
function stopCam(){ const s=window._camStream; if(s){ s.getTracks().forEach(t=>t.stop()); window._camStream=null; } }
async function decodeQR(src,w,h){
  if('BarcodeDetector' in window){ try{ const r=await new window.BarcodeDetector({formats:['qr_code']}).detect(src); return r[0]?r[0].rawValue:null; }catch(_){} }
  await loadJs(SCAN_LIB); const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d'); x.drawImage(src,0,0,w,h);
  const r=window.jsQR(x.getImageData(0,0,w,h).data,w,h); return r?r.data:null;
}
function scanModal(title,hint,onText,extra){
  openModal(`<h3>${title}</h3><div class="cam"><video id="scV" playsinline muted autoplay></video><div class="frame"><div class="scan"></div></div></div>
    <p class="small" id="scMsg" style="margin:0">${hint}</p>
    <label class="btn sm" style="align-self:flex-start;cursor:pointer">Use a photo of the QR instead<input type="file" id="scFile" accept="image/*" hidden></label>
    <div class="row">${extra||''}<button class="btn" data-close>Cancel</button></div>`,()=>{
    const msg=document.getElementById('scMsg'), v=document.getElementById('scV'); let busy=false, done=false;
    const handle=txt=>{ if(done||!txt) return false; const err=onText(txt); if(err){ msg.textContent=err; msg.style.color='var(--bad)'; return false; } done=true; return true; };
    document.getElementById('scFile').onchange=async e=>{ const f=e.target.files[0]; if(!f) return; msg.textContent='Reading the photo…'; msg.style.color='';
      const img=new Image(); img.onload=async()=>{ const k=Math.min(1,1200/Math.max(img.width,img.height)); let t=null; try{ t=await decodeQR(img,Math.round(img.width*k),Math.round(img.height*k)); }catch(er){ msg.textContent=er.message; return; }
        if(!t){ msg.textContent='No QR code found in that photo. Try a sharper, closer photo.'; msg.style.color='var(--bad)'; return; } handle(t); URL.revokeObjectURL(img.src); };
      img.src=URL.createObjectURL(f); };
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){ msg.textContent='This browser cannot open the camera. Use a photo of the QR instead.'; return; }
    navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}}).then(st=>{
      if(!modalOpen()){ st.getTracks().forEach(t=>t.stop()); return; }
      window._camStream=st; v.srcObject=st; v.play&&v.play().catch(()=>{});
      clearInterval(window._camT); window._camT=setInterval(async()=>{ if(busy||done||!v.videoWidth) return; busy=true;
        try{ const w=Math.min(720,v.videoWidth), h=Math.round(v.videoHeight*w/v.videoWidth); const t=await decodeQR(v,w,h); if(t&&handle(t)) stopCam(); }catch(_){}
        busy=false; },350);
    }).catch(()=>{ msg.textContent='The camera is blocked or not available. Allow camera access in the browser, or use a photo of the QR instead.'; });
  });
}
function scanCheckin(){
  scanModal('Scan venue QR','Point the camera at the QR on the event screen.',txt=>{
    const p=parseCode(txt); if(!p||p.kind!=='ci') return 'That is not a QHomes check-in QR.';
    const r=venueCheckin(p); if(!r.ok) return r.msg; closeModal(); toast(r.msg); render(); return '';
  },REAL?'':'<button class="btn" id="simScanX">Simulate a scan (demo)</button>');
  const sim=document.getElementById('simScanX'); sim&&(sim.onclick=()=>{ const e=(X.next||[])[0]||{t:'Saturday roadshow',k:'QHomes'}; const r=venueCheckin({kind:'ci',d:today(),t:e.t,k:e.k,tm:'',s:qrSlot()}); closeModal(); toast(r.msg); render(); });
}
// Leader: scan an agent's personal QR, then verify the task they asked about
function agentVerifyModal(name){
  const team=new Set(S.agents.filter(a=>a[2]===LEADER_TEAM).map(a=>a[0]));
  if(!team.has(name)){ toast(name+' is not in '+LEADER_TEAM+'.'); return; }
  const mine=S.verifs.filter(v=>v.st==='pending'&&v.a===name);
  if(!mine.length){ openModal(`<h3>${esc(name)}</h3><p style="margin:0">${esc(name.split(' ')[0])} has no tasks waiting for you.</p><p class="small muted" style="margin:0">They tap <b>Ask leader to verify</b> next to the task on their Challenges page first. Then scan again.</p><div class="row"><button class="btn primary" data-close>OK</button></div>`); return; }
  openModal(`<h3>${esc(name)}</h3><p class="muted small" style="margin:0">Which task did ${esc(name.split(' ')[0])} complete?</p>${mine.map((v,i)=>`<label style="display:flex;gap:8px;align-items:center"><input type="radio" name="lt" value="${v.id}" ${i?'':'checked'}> ${esc(v.t)} · +${v.p}</label>`).join('')}<div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="okL">Verify task</button></div>`,()=>{
    document.getElementById('okL').onclick=()=>{ const id=(modal.querySelector('input[name=lt]:checked')||{}).value, v=S.verifs.find(v=>v.id==id); closeModal(); if(verifyTask(v)) toast('Verified for '+v.a+'. +'+v.p+' points.'); render(); }; });
}
function scanAgent(){
  scanModal('Scan agent QR',"Ask the agent to open Challenges → Show my QR, then point the camera at it.",txt=>{
    const p=parseCode(txt); if(!p||p.kind!=='ag') return "That is not an agent's QR. Ask them to open Challenges → Show my QR.";
    closeModal(); agentVerifyModal(p.name); return ''; });
}
// Links opened from a phone's own camera app: #ci=… or #ag=… are kept until the person is signed in
function runPending(){
  let r=null; try{ r=sessionStorage.getItem('qh_pend'); }catch(_){}
  if(!r||!CURRENT_USER||!stateReady) return; try{ sessionStorage.removeItem('qh_pend'); }catch(_){}
  const p=parseCode('#'+r); if(!p){ toast('That QR link is not valid.'); return; }
  if(p.kind==='ci'){ const res=venueCheckin(p); toast(res.msg); if(res.ok) setTimeout(()=>{ location.hash='#attendance'; },50); }
  else if(ROLE==='leader') setTimeout(()=>agentVerifyModal(p.name),80);
  else toast('Only team leaders can scan agent QR codes.');
}
// Digital card: contact file, WhatsApp share, print
function vcardOf(c){ return ['BEGIN:VCARD','VERSION:3.0','FN:'+c.name,'ORG:QHomes Realty','TITLE:Real Estate Negotiator'+(c.ren?' ('+c.ren+')':''),c.phone?'TEL;TYPE=CELL:'+c.phone:'',c.email?'EMAIL:'+c.email:'',REAL?'URL:'+pageUrl(ME.slug):'','END:VCARD'].filter(Boolean).join('\n'); }
function downloadBlob(name,blob){ const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1500); }
function cardAction(k){
  const c=X.card;
  if(k==='save'){ downloadBlob(slugOf(c.name)+'.vcf',new Blob([vcardOf(c)],{type:'text/vcard'})); toast('Contact file downloaded. Open it on a phone to save the contact.'); }
  if(k==='wa'){ const t=`${c.name}\nReal Estate Negotiator, QHomes Realty${c.ren?'\n'+c.ren:''}\n${c.phone}${c.email?'\n'+c.email:''}${REAL?'\n'+pageUrl(ME.slug):''}`; window.open(waLink('',t),'_blank','noopener'); }
  if(k==='pdf'){ document.body.classList.add('printcard'); const off=()=>{ document.body.classList.remove('printcard'); removeEventListener('afterprint',off); }; addEventListener('afterprint',off); window.print(); setTimeout(off,60000); }
}
// Award posters as PNG images (1080 × 1350, the Instagram portrait size)
function posterPng(cat,r,place,yr){
  return new Promise(res=>{ const W=1080,H=1350,c=document.createElement('canvas'); c.width=W; c.height=H; const x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,'#0b2a6b'); g.addColorStop(1,'#071c4a'); x.fillStyle=g; x.fillRect(0,0,W,H);
    x.strokeStyle='#e9b52e'; x.lineWidth=10; x.strokeRect(40,40,W-80,H-80); x.textAlign='center';
    const txt=(t,y,size,color,weight)=>{ x.fillStyle=color; x.font=`${weight||700} ${size}px Arial, sans-serif`; x.fillText(t,W/2,y,W-160); };
    const finish=()=>{ txt(place+' · TOP '+cat.toUpperCase()+' AGENT '+(yr||today().slice(0,4)),380,46,'#e9b52e');
      x.beginPath(); x.arc(W/2,620,170,0,Math.PI*2); x.fillStyle='#e9b52e'; x.fill(); txt(initials(r[0]),680,150,'#071c4a',800);
      txt(r[0],900,72,'#ffffff',800); txt([r[1],r[2],r[3]].filter(Boolean).join(' · '),990,40,'#c9d4ee',500);
      txt('#STRONGERTOGETHER',1180,44,'#e9b52e'); txt('QHomes Realty',1250,32,'#c9d4ee',500);
      c.toBlob(b=>res(b),'image/png'); };
    const logo=new Image(); logo.onload=()=>{ const h=170, w=logo.width*h/logo.height; x.drawImage(logo,W/2-w/2,110,w,h); finish(); }; logo.onerror=finish; logo.src=LOGO_MARK; });
}
async function downloadPosters(cat){
  const rows=((window._awRows||{})[cat]||[]).slice(0,3), yr=window._awYear; if(!rows.length){ toast('No posters in this category.'); return; }
  toast('Making '+rows.length+' poster'+(rows.length===1?'':'s')+'…');
  for(let i=0;i<rows.length;i++){ const b=await posterPng(cat,rows[i],['1ST','2ND','3RD'][i],yr); downloadBlob(`QHomes-${cat}-${i+1}-${slugOf(rows[i][0])}.png`,b); await new Promise(r=>setTimeout(r,400)); }
  toast('Posters downloaded. If only one appeared, allow multiple downloads for this site.');
}
// Photos and files (challenge proof, selfies): stored in Firestore "files", shrunk to fit
function shrinkImg(file,max,q){ return new Promise((ok,no)=>{ const img=new Image(); img.onload=()=>{ const k=Math.min(1,max/Math.max(img.width,img.height)), c=document.createElement('canvas'); c.width=Math.round(img.width*k); c.height=Math.round(img.height*k); c.getContext('2d').drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(img.src); ok(c.toDataURL('image/jpeg',q)); }; img.onerror=()=>no(new Error('That photo could not be read.')); img.src=URL.createObjectURL(file); }); }
async function saveFile(file){
  let data;
  if(/^image\//.test(file.type)){ data=await shrinkImg(file,1400,.75); if(data.length>850000) data=await shrinkImg(file,900,.6); }
  else { if(file.size>600000) throw new Error('This file is too big. Send a photo, or a PDF under 600 KB.'); data=await new Promise((ok,no)=>{ const rd=new FileReader(); rd.onload=()=>ok(rd.result); rd.onerror=()=>no(new Error('The file could not be read.')); rd.readAsDataURL(file); }); }
  const ref=db.collection('files').doc();
  try{ await ref.set({data,name:file.name,by:ME.name,at:Date.now()}); }
  catch(e){ throw new Error(e.code==='permission-denied'?'Uploading is not switched on yet. HQ needs to publish the new firestore.rules.':'Upload failed: '+e.message); }
  return ref.id;
}
async function openFile(id){
  const w=window.open('','_blank'); if(w) w.document.write('<p style="font-family:sans-serif;padding:20px">Loading…</p>');
  try{ const s=await db.collection('files').doc(id).get(); if(!s.exists){ if(w) w.close(); toast('That file is no longer there.'); return; }
    const d=s.data(), isImg=/^data:image\//.test(d.data);
    if(w){ w.document.open(); w.document.write(`<title>${esc(d.name||'File')}</title><body style="margin:0;background:#111;display:grid;place-items:center;min-height:100vh">${isImg?`<img src="${d.data}" style="max-width:100%;max-height:100vh">`:`<iframe src="${d.data}" style="width:100vw;height:100vh;border:0"></iframe>`}</body>`); w.document.close(); }
  }catch(e){ if(w) w.close(); toast('Could not open the file: '+e.message); }
}
// QHomeProp public page: public/{slug} is readable by anyone; buyers' enquiries land in public/{slug}/enq
const PUB={};
function pageData(name){
  const row=S.agents.find(a=>a[0]===name)||[], me=name===ME.name, p=P(name);
  const off=row[5]==='Suspended'||row[5]==='Inactive';
  const listings=off?[]:S.listings.filter(l=>l.owner===name&&l.status==='Active').map(l=>({t:l.title,price:l.price,rent:!!l.rent,type:l.type,area:l.area||'',beds:l.beds||0,baths:l.baths||0,sqft:l.sqft||0,tenure:l.tenure||'',furn:l.furn||'',desc:l.desc||'',hue:l.hue||200,id:l.id,ph:(l.ph||[]).slice(0,10),land:l.land||0,ttl:l.ttl||'',bumi:l.bumi||'',occ:l.occ||'',mfee:l.mfee||0,cpark:l.cpark||0,floor:l.floor||'',facing:l.facing||''}));
  return {name,ren:(me?ME.ren:p.ren)||'',phone:(me?ME.phone:p.phone)||'',branch:row[1]||'',bio:(me?ME.bio:p.bio)||'',pic:(me?ME.pic:p.pic)||'',off,listings};
}
function publishPage(name){
  if(!REAL||!name||!S.agents.some(a=>a[0]===name&&a[3]!=='HQ')) return;
  const slug=slugOf(name), d=pageData(name), j=JSON.stringify(d); if(PUB[slug]===j) return; PUB[slug]=j;
  db.collection('public').doc(slug).set({...d,updatedAt:Date.now()}).catch(e=>{ delete PUB[slug]; console.warn('public page not saved',e.code||e.message); });
}
let enqAt=0;
async function pullEnquiries(force){
  if(!REAL||ROLE==='hq'||!ME.slug||(!force&&Date.now()-enqAt<60000)) return; enqAt=Date.now();
  try{ const qs=await db.collection('public').doc(ME.slug).collection('enq').get(); if(!qs.docs.length) return;
    qs.docs.forEach((d,ix)=>{ const e=d.data(), at=+e.at||Date.now(), dt=new Date(at);
      S.leadLog.push({i:at*10+ix,a:ME.name,d:`${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`,s:e.k==='wa'?'WhatsApp':'Enquiry form',l:String(e.l||'QHomeProp page').slice(0,120),ph:String(e.p||'').slice(0,30),st:'New',who:[e.n,e.p].filter(Boolean).join(' · ').slice(0,120),m:String(e.m||'').slice(0,600)});
      d.ref.delete().catch(()=>{}); });
    toast(qs.docs.length+' new lead'+(qs.docs.length===1?'':'s')+' from your QHomeProp page.'); render();
  }catch(e){ console.warn('enquiries not read',e.code||e.message); }
}
// Leader reminders show on the agent's dashboard
function nudgeBanner(){
  if(ROLE==='hq') return ''; const n=(S.nudges||[]).filter(x=>x.to===ME.name&&!x.seen);
  return n.map(x=>`<div class="card nudge"><div><b>Reminder from ${esc(x.from)}</b><div class="small muted">${relDay(x.d)} · ${esc(x.msg)}</div></div><button class="btn sm" data-nudgeok="${x.id}">OK, got it</button></div>`).join('');
}
document.addEventListener('click',e=>{
  const n=e.target.closest('[data-nudgeok]'); if(n){ const x=(S.nudges||[]).find(x=>String(x.id)===n.dataset.nudgeok); if(x) x.seen=today(); render(); return; }
  const f=e.target.closest('[data-fview]'); if(f){ e.preventDefault(); openFile(f.dataset.fview); return; }
});

