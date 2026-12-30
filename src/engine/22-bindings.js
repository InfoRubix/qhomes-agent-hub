/* ---------- views + bindings ---------- */
const vTeamBase=vTeam;
Object.assign(VIEWS,{takwim:vTakwim,attendance:vAttendance,rooms:vRooms,requests:vRequests,
  team:()=>vTeamBase()+teamExtra()+academyProgressCard(S.agents.filter(a=>a[2]===LEADER_TEAM&&a[5]!=='Inactive'&&a[0]!==ME.name),'Academy progress · '+esc(LEADER_TEAM||''))});   // dashboard: see vDash() further down

function monthPopup(){
  const m=MONTHS[new Date().getMonth()];
  openModal(`<h3>Month-end reminder</h3><p style="margin:0">It's the end of ${m}. Record every deal you closed this month in <b>Listings → My deals</b>. HQ uses them for the yearly awards.</p><p class="small muted" style="margin:0">${(S.deals||[]).filter(d=>(d.a===ME.name||d.cw===ME.name)&&d.d.slice(0,7)===today().slice(0,7)).length} deal(s) recorded this month so far. This shows again on your next visit until the month ends.</p><div class="row"><button class="btn" data-close>Remind me later</button><button class="btn" id="mDone">All recorded</button><button class="btn primary" id="mDeal">Record a deal</button></div>`,()=>{document.getElementById('mDone').onclick=()=>{closeModal(); toast('Thanks. See you next month.');}; document.getElementById('mDeal').onclick=()=>{closeModal(); dealModal();};});
}
function camModal(title,onOk){
  openModal(`<h3>${title}</h3><div class="cam"><div class="frame"><div class="scan"></div></div></div><p class="small muted" style="margin:0">Point your camera at the QR on the screen.</p><div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="camOk">Simulate a scan (demo)</button></div>`,()=>{document.getElementById('camOk').onclick=()=>{closeModal(); onOk();};});
}
function bindNew(r){
  const $=s=>document.querySelector(s), $$=s=>document.querySelectorAll(s);
  const nowT=()=>{const d=new Date(); return d.toLocaleTimeString('en-MY',{hour:'numeric',minute:'2-digit'});};
  if(r==='dashboard'){
    bindDash();
    if(ROLE==='agent'){
      $('#mPrev')&&($('#mPrev').onclick=monthPopup);
      if(new Date().getDate()>=28 && !X.monthShown){X.monthShown=true; monthPopup();}
    }
  }
  if(r==='takwim'){
    $$('[data-q]').forEach(b=>b.onclick=()=>{X.quarter=+b.dataset.q; render();});
    $$('[data-tky]').forEach(b=>b.onclick=()=>{tkYear+=+b.dataset.tky; render();});
    $$('[data-tkdel]').forEach(b=>b.onclick=()=>{const p=X.programs.find(x=>String(x.id)===b.dataset.tkdel); if(!p||!tkCanDel(p)) return;
      openModal(`<h3>Delete program?</h3><p style="margin:6px 0 0"><b>${esc(p.t)}</b> on ${fmtD(p.d)} will be removed from the Takwim.</p><div class="row"><button class="btn" data-close>Cancel</button><button class="btn danger" id="tkDelOk">Delete</button></div>`,()=>{
        document.getElementById('tkDelOk').onclick=()=>{X.programs=X.programs.filter(x=>x!==p); closeModal(); toast('Program deleted.'); render();};});});
    $('#tkPrint').onclick=()=>window.print();
    const Y=REAL?String(tkYear):'2027', kOpts=!REAL?`<option value="QHomes">QHomes Program (HQ)</option><option value="Manager">Manager's Program</option>`:ROLE==='hq'?`<option value="QHomes">QHomes Program (HQ)</option>`:`<option value="Manager">Manager's Program (${esc(LEADER_TEAM)})</option>`;
    const d0=REAL?(today().startsWith(Y)?today():Y+'-01-15'):'2027-02-06';
    $('#tkAdd')&&($('#tkAdd').onclick=()=>openModal(`<h3>Add program</h3><label class="field" for="pT">Program name<input id="pT" placeholder="e.g. ${REAL?'Viewing Day':'Team Nur Viewing Day'}"></label>
      <div class="grid g2"><label class="field" for="pD">Date<input id="pD" type="date" value="${d0}" min="${Y}-01-01" max="${Y}-12-31"></label><label class="field" for="pK">Type<select id="pK">${kOpts}</select></label></div>
      <div class="grid g2"><label class="field" for="pV">Venue<input id="pV" placeholder="e.g. ${REAL?esc(ME.branch||'Branch')+' office':'Bangi HQ'}"></label><label class="field" for="pTm">Time (optional)<input id="pTm" placeholder="e.g. 9:30 am"></label></div><p class="small" id="pErr" style="margin:0;color:var(--bad)"></p>
      <div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="pOk">Add to Takwim</button></div>`,()=>{
        $('#pOk').onclick=()=>{const t=$('#pT').value.trim(), d=$('#pD').value;
          if(!t){$('#pErr').textContent='Give the program a name.'; return;}
          if(!d.startsWith(Y+'-')){$('#pErr').textContent='Pick a date in '+Y+'.'; return;}
          const k=$('#pK').value, p={id:Date.now(),d,t,k,v:$('#pV').value.trim()||'Venue to be confirmed'}, tm=$('#pTm').value.trim(); if(tm) p.time=tm; if(REAL&&k==='Manager') p.team=LEADER_TEAM;
          X.programs.push(p); X.quarter=Math.floor((+d.slice(5,7)-1)/3)+1; closeModal(); toast(t+' added. '+(k==='Manager'&&REAL?'Your team can see it now.':'Agents can see it now.')); render();};}));
  }
  if(r==='attendance'){
    const UP=nextCheckins(), checkIn=(e,how)=>{ if(!REAL) X.checked[e.i]=(how==='Venue QR'?'QR ':'Selfie ')+nowT(); recordCheckin(e.t,e.k,REAL?how+' · '+nowT():how,e.k==='Manager'?e.team||ME.team:null); };
    $$('[data-ckqr]').forEach(b=>b.onclick=()=>scanCheckin());
    $$('[data-cksf]').forEach(b=>b.onclick=()=>{const i=+b.dataset.cksf, e=UP[i];
      openModal(`<h3>Selfie check-in</h3><p class="muted small" style="margin:0">${esc(e.t)} · ${esc(e.dl)} · ${esc(e.v)}</p>
        <label class="field" for="sfFile">Take a selfie<input type="file" id="sfFile" accept="image/*" capture="user"></label>
        <div id="sfPrev" class="sfprev"><span class="muted small">Your photo shows here</span></div>
        <div class="small">${REAL?'<span class="chip info">Time</span> ':'<span class="chip good">Location</span> Inside the venue area (about 40 m) · '}<span class="num">${nowT()}</span></div>
        <div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="sfOk">Check in</button></div>`,()=>{
          let got=false;
          $('#sfFile').onchange=ev=>{const f=ev.target.files[0]; if(!f) return; got=true; const rd=new FileReader(); rd.onload=()=>{$('#sfPrev').innerHTML=`<img src="${rd.result}" alt="Your selfie">`;}; rd.readAsDataURL(f);};
          $('#sfOk').onclick=async()=>{if(!got){toast('Take a selfie first.'); return;}
            if(REAL){ const bt=$('#sfOk'), f=$('#sfFile').files[0]; bt.disabled=true; bt.textContent='Uploading…'; let id=null; try{ id=await saveFile(f); }catch(er){ bt.disabled=false; bt.textContent='Check in'; toast(er.message); return; }
              checkIn(e,'Selfie'); const ei=S.events.findIndex(x=>x.d===today()&&x.t===e.t); if(ei>=0) (S.checkPic=S.checkPic||{})[ME.name+'|'+ei]=id; }
            else checkIn(e,'Selfie');
            const pts=venueTaskPoints(); closeModal(); toast('Checked in with a selfie.'+(pts?' +'+pts+' challenge points.':'')); render();};});});
  }
  if(r==='rooms'){
    $$('[data-day]').forEach(b=>b.onclick=()=>{X.day=+b.dataset.day; render();});
    $$('[data-book]').forEach(b=>b.onclick=()=>{const [room,h0]=b.dataset.book.split('|'), h=+h0, rm=X.rooms.find(r=>r.id===room);
      openModal(`<h3>Book ${esc(rm.n)}</h3><p class="muted small" style="margin:0">${X.day?'Tomorrow':'Today'} · from ${h>12?h-12:h}:00 ${h>=12?'pm':'am'} · up to ${rm.cap} people</p>
        <label class="field" for="bkLen">How long<select id="bkLen"><option value="1">1 hour</option><option value="2">2 hours</option><option value="3">3 hours</option></select></label>
        <label class="field" for="bkWhy">Purpose<input id="bkWhy" placeholder="e.g. Client meeting, Taman Seri Putra"></label><p class="small" id="bkErr" style="margin:0;color:var(--bad)"></p>
        <div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="bkOk">Book room</button></div>`,()=>{
          $('#bkOk').onclick=()=>{const len=+$('#bkLen').value, why=$('#bkWhy').value.trim();
            if(!why){$('#bkErr').textContent='Add a purpose, so others know what the room is for.'; return;}
            if(h+len>18){$('#bkErr').textContent='Rooms close at 6 pm. Pick a shorter booking.'; return;}
            const date=addD(today(),X.day), clash=X.bookings.some(o=>o.date===date&&o.room===room&&h<o.h+o.len&&o.h<h+len);
            if(clash){$('#bkErr').textContent='That time overlaps another booking. Pick a shorter booking or another slot.'; return;}
            X.bookings.push({id:Date.now(),date,room,h,len,who:ME.name,why}); closeModal(); toast(rm.n+' booked.'); render();};});});
    $('#rmAdd')&&($('#rmAdd').onclick=()=>{const n=$('#rmN').value.trim(), c=Math.round(+$('#rmC').value);
      if(!n){toast('Type the room name first.'); return;} if(!(c>=1)){toast('Enter how many people fit.'); return;}
      X.rooms.push({id:'R'+Date.now().toString(36),n,cap:c}); toast(n+' added.'); render();});
    $$('[data-rmdel]').forEach(b=>b.onclick=()=>{const id=b.dataset.rmdel; X.rooms=X.rooms.filter(r=>r.id!==id); X.bookings=X.bookings.filter(x=>x.room!==id||x.date<today()); toast('Room removed.'); render();});
    $$('[data-bkin]').forEach(b=>b.onclick=()=>{X.bookings[+b.dataset.bkin].in=true; toast('Checked in. The room is held for you.'); render();});
    $$('[data-bkx]').forEach(b=>b.onclick=()=>{X.bookings.splice(+b.dataset.bkx,1); toast('Booking cancelled. The slot is free again.'); render();});
  }
  if(r==='requests'){
    const c=X.card;
    if(c.status==='draft'){
      const upd=()=>{c.name=$('#bcName').value; c.ren=$('#bcRen').value; c.phone=$('#bcPhone').value; c.email=$('#bcEmail').value; c.tag=$('#bcTag').value; c.tpl=(document.querySelector('input[name=bcTpl]:checked')||{}).value||c.tpl; $('#bcPrev').innerHTML=cardPreview(c);};
      ['#bcName','#bcRen','#bcPhone','#bcEmail','#bcTag'].forEach(s=>$(s).oninput=upd); $$('input[name=bcTpl]').forEach(x=>x.onchange=upd);
      $('#bcSend').onclick=()=>{upd(); if(!c.name.trim()||!c.phone.trim()){toast('Add your name and phone first.'); return;} c.status='pending'; toast('Sent to your manager for approval.'); render();};
    }
    $('#bcEdit')&&($('#bcEdit').onclick=()=>{c.status='draft'; render();});
    if(c.status==='approved'){ const cv=$('#bcQr'); cv&&drawQR(cv,vcardOf(c));
      $$('[data-bc]').forEach(b=>b.onclick=()=>cardAction(b.dataset.bc));}
    $('#bjForm').onsubmit=e=>{e.preventDefault(); const name=$('#bjName').value.trim().toUpperCase(); if(!name){toast('Add the name for the back.'); return;}
      X.baju.push({id:Date.now(),size:$('#bjSize').value,qty:+$('#bjQty').value,name,st:0}); toast('Order sent to your manager.'); render();};
  }
  if(r==='team'){
    $$('[data-nudge]').forEach(b=>b.onclick=()=>{const who=b.dataset.nudge; (X.nudged=X.nudged||{})[who]=today(); (S.nudges=S.nudges||[]).push({id:Date.now(),to:who,from:ME.name,d:today(),msg:'You are below the attendance rule this week. Please join the next session.'}); toast('Reminder sent. '+who.split(' ')[0]+' sees it on their dashboard.'); render();});
    $('#tmStatus')&&($('#tmStatus').onchange=e=>{teamF.status=e.target.value; render();});
    $('#tmAgent')&&($('#tmAgent').onchange=e=>{teamF.agent=e.target.value; render();});
    $('#tmSort')&&($('#tmSort').onchange=e=>{teamF.sort=e.target.value; render();});
    $$('[data-tmclr]').forEach(b=>b.onclick=()=>{teamF.range=null; render();});
    if(teamF.focus==='verify'){ teamF.focus=''; const vb=$('#verifyBox'); vb&&setTimeout(()=>vb.scrollIntoView({behavior:'smooth',block:'start'}),60); }
    $('#ptQr').onclick=()=>openModal(`<h3>Friday Part Time Gathering</h3><p class="muted small" style="margin:0">Show this on screen. Part-time agents scan it to check in.</p><div style="text-align:center"><div class="qrbox"><canvas id="ptCv" width="240" height="240" aria-label="Gathering QR code"></canvas></div><p class="num small" style="margin:10px 0 0">New code in <b id="ptCnt">30</b>s · agents in ${esc(LEADER_TEAM||'your team')} scan it from Events &amp; attendance</p></div><div class="row"><button class="btn primary" data-close>Done</button></div>`,()=>rotQR(document.getElementById('ptCv'),()=>venueCode({t:'Friday Part Time Gathering',k:'Friday',team:LEADER_TEAM}),'ptCnt','modal'));
    $('#ptTake').onclick=()=>{const mem=S.agents.filter(a=>a[2]===LEADER_TEAM).map(A).filter(isActive).map(a=>a.name); if(!mem.length){ toast('Nobody active in your team yet.'); return; }
      openModal(`<h3>Take attendance</h3><p class="muted small" style="margin:0">Friday Part Time Gathering · ${fmtD(today())} · ${LEADER_TEAM}</p>${mem.map(n=>`<label style="display:flex;gap:8px;align-items:center;padding:6px 0"><input type="checkbox" data-ptn="${esc(n)}" checked> ${esc(n)}</label>`).join('')}<div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="ptSave">Save attendance</button></div>`,()=>{$('#ptSave').onclick=()=>{const marks={}; let n=0; document.querySelectorAll('.modal [data-ptn]').forEach(x=>{marks[x.dataset.ptn]=x.checked?'P':'A'; if(x.checked) n++;}); recordSession('Friday Part Time Gathering','Friday',LEADER_TEAM,marks); closeModal(); toast(n+' of '+mem.length+' agents marked present. Attendance figures updated.'); render();};});};
    $$('[data-cardok]').forEach(b=>b.onclick=()=>{const who=b.dataset.cardok, p=(S.people||{})[who]; if(p&&p.card){ p.card.status='approved'; toast('Approved. '+who.split(' ')[0]+'\'s digital card is live.'); } render();});
    $$('[data-bajuok]').forEach(b=>b.onclick=()=>{const id=+b.dataset.bajuok, o=teamReq().baju.find(x=>x.id===id); if(o) o.ref.st=1; toast('Baju order approved.'); render();});
    $('#toMedia')&&($('#toMedia').onclick=()=>{teamReq().baju.forEach(o=>{if(o.ref.st===1)o.ref.st=2;}); toast('Sent to Media. HQ sees it under Baju orders and updates the status.'); render();});
  }
  if(r==='cms'){
    $('#ruleSave')&&($('#ruleSave').onclick=()=>{const v=id=>Math.round(+$(id).value); const turn=v('#ruleTurn'), min=v('#ruleMin'), mon=v('#ruleMon');
      if(!(turn>=0&&turn<=100&&mon>=0&&mon<=100&&min>=0&&min<=50)){ toast('Use 0 to 100 for the percentages and 0 to 50 for programs.'); return; }
      S.rules={turn,min,mon}; toast('Attendance rules saved. Every dashboard uses them now.'); render();});
    $('#awFile')&&($('#awFile').onchange=e=>{const f=e.target.files[0], err=$('#awErr'); if(!f) return;
      if(!/\.csv$/i.test(f.name)){ err.textContent='Save the sheet as CSV first (in Excel: File → Save As → CSV), then upload that file.'; return; }
      const y=String(+$('#awYear').value||today().slice(0,4)), el=$('#awElig').checked;
      f.text().then(t=>{ const r=awardsFromCsv(t); if(r.err){ err.textContent=r.err; return; } S.awards={file:f.name,year:y,elig:el,rows:r.rows,bad:r.bad}; toast(r.rows.length+' rows imported.'); render(); });});
    $('#awReset')&&($('#awReset').onclick=()=>{ S.awards=null; render();});
    $$('[data-qrsel]').forEach(b=>b.onclick=()=>{qrSel=+b.dataset.qrsel; render();});
    $$('[data-bjst]').forEach(b=>b.onclick=()=>{const [who,id]=b.dataset.bjst.split('|'), o=((S.people||{})[who]||{}).baju&&S.people[who].baju.find(x=>String(x.id)===id); if(!o) return; o.st=Math.min(4,o.st+1); if(who===ME.name){ const m=X.baju.find(x=>String(x.id)===id); if(m) m.st=o.st; } toast(who.split(' ')[0]+"'s baju: "+BAJU_STEPS[o.st]+'.'); render();});
    $('#bjCsv')&&($('#bjCsv').onclick=()=>{const q=v=>'"'+String(v).replace(/"/g,'""')+'"', rows=allBaju().filter(b=>b.st<4);
      downloadBlob('QHomes-baju-orders-'+today()+'.csv',new Blob(['\ufeff'+[['Agent','Team','Size','Quantity','Name on back','Status'],...rows.map(b=>[b.who,b.team,b.size,b.qty,b.name,BAJU_STEPS[b.st]])].map(r=>r.map(q).join(',')).join('\r\n')],{type:'text/csv'})); toast('Order list downloaded. Open it in Excel.');});
    $$('[data-awdl]').forEach(b=>b.onclick=()=>downloadPosters(b.dataset.awdl));
  }
  if(r==='suspended'){ $('#susWa')&&($('#susWa').onclick=()=>window.open(waLink('','Hi, my Agent Hub account is suspended. Can we talk about getting back on track?'),'_blank','noopener')); }
}


