/* ---------- Academy subjects: each lesson belongs to one subject (l.sub) ---------- */
let acadSub=null;   // subject the agent has open (null = the list of subjects)
const SUBJ=()=>S.subjects||(S.subjects=[]);
function ensureSubjects(){
  if(!Array.isArray(S.subjects)) S.subjects=[];
  if(S.lessons.length&&!S.subjects.length) S.subjects.push({id:'S1',name:REAL?'General':'New Agent Onboarding',order:true});
  const ok=new Set(S.subjects.map(x=>x.id));
  S.lessons.forEach(l=>{ if(!ok.has(l.sub)&&S.subjects[0]) l.sub=S.subjects[0].id; });
}
const subOf=id=>SUBJ().find(x=>x.id===id);
const subIdx=sid=>S.lessons.map((l,k)=>l.sub===sid?k:-1).filter(k=>k>=0);
const isDoneK=k=>{ const l=S.lessons[k]; return !!l&&l.prog>=90&&(!l.quiz||!!S.quizPassed[k]); };
function firstOpenIn(sid){ const ix=subIdx(sid), f=ix.find(k=>!isDoneK(k)); return f!=null?f:ix[ix.length-1]; }
function lockedK(k){ const l=S.lessons[k], sb=l&&subOf(l.sub); if(!sb||!sb.order) return false; const ix=subIdx(l.sub); return ix.indexOf(k)>ix.indexOf(firstOpenIn(l.sub)); }
const subLen=sid=>{ const sec=subIdx(sid).reduce((a,k)=>a+(S.lessons[k].secs||0),0); return sec?fmtLen(sec):''; };
function subjectGrid(subs){
  const card=sb=>{ const ix=subIdx(sb.id), n=ix.length, d=ix.filter(isDoneK).length, pct=Math.round(d/n*100), started=ix.some(k=>S.lessons[k].prog>0), first=S.lessons[ix[0]];
    return `<button type="button" class="card subcard" data-sub="${esc(sb.id)}">${first&&first.yt?`<img src="https://i.ytimg.com/vi/${first.yt}/maxresdefault.jpg" data-q="0" onload="ytHi(this)" onerror="ytHi(this,1)" alt="" loading="lazy">`:'<div class="subph">'+ICON.play+'</div>'}
      <b class="subname">${esc(sb.name)}</b>${sb.desc?`<span class="small muted">${esc(sb.desc)}</span>`:''}
      <span class="small muted">${n} video${n===1?'':'s'}${subLen(sb.id)?' · '+subLen(sb.id):''}${sb.order?' · in order':''}</span>
      ${ROLE==='hq'?'':`<div class="bar gold"><i style="width:${pct}%"></i></div><span class="small ${d===n?'':'muted'}" style="${d===n?'color:var(--good);font-weight:600':''}">${d===n?'✓ Complete':d+' of '+n+' done'}</span>`}
      <span class="btn sm ${d===n&&ROLE!=='hq'?'':'gold'}" style="align-self:flex-start">${ROLE==='hq'?'Open':d===n?'Review':started?'Continue':'Start'}</span></button>`; };
  const cur=S.lessons[S.current], resume=ROLE!=='hq'&&cur&&cur.prog>0&&!isDoneK(S.current)&&subOf(cur.sub);
  return `${resume?`<div class="card" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:200px"><div class="small muted">Continue where you left off</div><b>${esc(cur.t)}</b><div class="small muted">${esc(subOf(cur.sub).name)} · ${cur.prog}% watched</div></div><button class="btn gold" data-sub="${esc(cur.sub)}" data-resume="1">Resume</button></div>`:''}
    <p class="muted" style="margin:0">Pick a subject to see its videos.</p>
    <div class="grid g3">${subs.map(card).join('')}</div>`;
}
/* YouTube playlist import: video ids from a hidden player, titles from YouTube's oEmbed */
function ytPlaylistIds(list){
  return new Promise(res=>{ let done=false, pl=null, box=null;
    const fin=a=>{ if(done) return; done=true; try{pl&&pl.destroy();}catch(_){} box&&box.remove(); res(a||[]); };
    setTimeout(()=>fin([]),25000);
    loadYT().then(()=>{ if(done) return;
      box=document.createElement('div'); box.style.cssText='position:fixed;left:-9999px;top:0;width:320px;height:180px;opacity:0;pointer-events:none'; box.setAttribute('aria-hidden','true');
      const inner=document.createElement('div'); box.appendChild(inner); document.body.appendChild(box);
      pl=new YT.Player(inner,{width:320,height:180,playerVars:{listType:'playlist',list,mute:1,playsinline:1},events:{
        onReady:()=>{ let n=0; const t=setInterval(()=>{ const a=pl.getPlaylist&&pl.getPlaylist(); if((a&&a.length)||++n>60){ clearInterval(t); fin(a); } },250); },
        onError:()=>fin([])}});
    });
  });
}
const ytTitle=url=>fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(url)).then(r=>r.ok?r.json():{}).then(j=>(j&&j.title)||'').catch(()=>'');
async function mapLimit(arr,n,fn){ const out=new Array(arr.length); let i=0; await Promise.all(Array.from({length:Math.min(n,arr.length)},async()=>{ while(i<arr.length){ const k=i++; out[k]=await fn(arr[k],k); } })); return out; }
function importPlaylistModal(){
  openModal(`<h3>Import YouTube playlist</h3>
    <p class="small muted" style="margin:0">Paste the playlist link. Every video in it becomes a lesson, with its YouTube title. Videos that are already in the Academy are moved into this subject instead of being added twice, so agents keep their progress.</p>
    <label class="field" for="plU">Playlist link<input id="plU" inputmode="url" placeholder="https://www.youtube.com/playlist?list=…"></label>
    <label class="field" for="plS">Put the videos in<select id="plS"><option value="">A new subject, named after the playlist</option>${SUBJ().map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label>
    <label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" id="plO"> Agents must watch in order (each video unlocks after the one before)</label>
    <p class="small" id="plMsg" style="margin:0" role="status"></p>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="plGo">Import</button></div>`,()=>{
    const $=id=>document.getElementById(id);
    $('plGo').onclick=async()=>{
      const msg=$('plMsg'), raw=$('plU').value.trim(), m=raw.match(/[?&]list=([\w-]+)/), into=$('plS').value, order=$('plO').checked;
      msg.style.color='var(--bad)';
      if(!m){ msg.textContent='That link has no playlist in it. A playlist link contains "list=".'; return; }
      $('plGo').disabled=true; msg.style.color=''; msg.textContent='Reading the playlist…';
      const ids=await ytPlaylistIds(m[1]);
      if(!$('plGo')) return;   // window was closed
      if(!ids.length){ msg.style.color='var(--bad)'; msg.textContent='Could not read this playlist. Check that it is Public or Unlisted, not Private.'; $('plGo').disabled=false; return; }
      msg.textContent='Found '+ids.length+' videos. Getting their titles…';
      const [name,titles]=await Promise.all([ytTitle('https://www.youtube.com/playlist?list='+m[1]),mapLimit(ids,4,id=>ytTitle('https://www.youtube.com/watch?v='+id))]);
      if(!$('plGo')) return;
      let sid=into, made=false;
      if(!sid){ sid='S'+Date.now().toString(36); SUBJ().push({id:sid,name:name||'New subject',order,pl:m[1]}); made=true; }
      else { const sb=subOf(sid); if(sb) sb.order=order; }
      let added=0, moved=0;
      ids.forEach((id,i)=>{ const ex=S.lessons.find(l=>l.yt===id);
        if(ex){ if(ex.sub!==sid){ ex.sub=sid; moved++; } return; }
        S.lessons.push({id:'L'+Date.now().toString(36)+i,t:titles[i]||'Video '+(i+1),d:'',min:10,prog:0,quiz:false,yt:id,sub:sid}); added++; });
      const at=new Map(ids.map((id,i)=>[id,i]));   // keep the playlist's order inside the subject
      const mine=S.lessons.filter(l=>l.sub===sid).map((l,i)=>({l,i})).sort((a,b)=>((at.has(a.l.yt)?at.get(a.l.yt):1e6+a.i)-(at.has(b.l.yt)?at.get(b.l.yt):1e6+b.i))).map(o=>o.l);
      S.lessons.splice(0,S.lessons.length,...S.lessons.filter(l=>l.sub!==sid),...mine);
      ensureSubjects(); loadPersonal(); cmsSubOpen=sid;
      closeModal(); toast((made?'Subject "'+(name||'New subject')+'" made. ':'')+added+' video'+(added===1?'':'s')+' added'+(moved?', '+moved+' moved in from other subjects':'')+'. Lengths are measured in the background.'); render();
    };
  });
}
function subjectModal(sid){
  const sb=sid?subOf(sid):null, n=sb?subIdx(sb.id).length:0;
  openModal(`<h3>${sb?'Edit subject':'New subject'}</h3>
    <label class="field" for="sbN">Subject name<input id="sbN" value="${sb?esc(sb.name):''}" placeholder="e.g. TANYA SIR"></label>
    <label class="field" for="sbD">Short description (optional)<input id="sbD" value="${sb?esc(sb.desc||''):''}" placeholder="What agents learn here"></label>
    <label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" id="sbO" ${!sb||sb.order?'checked':''}> Agents must watch in order (each video unlocks after the one before)</label>
    <p class="small" id="sbErr" style="margin:0;color:var(--bad)" role="alert"></p>
    <div class="row">${sb?`<button class="btn danger" id="sbDel" style="margin-right:auto">Delete subject</button>`:''}<button class="btn" data-close>Cancel</button><button class="btn primary" id="sbOk">${sb?'Save':'Add subject'}</button></div>`,()=>{
    const $=id=>document.getElementById(id);
    $('sbOk').onclick=()=>{ const name=$('sbN').value.trim().replace(/\s+/g,' ');
      if(!name){ $('sbErr').textContent='Give the subject a name.'; return; }
      if(SUBJ().some(x=>x!==sb&&x.name.toLowerCase()===name.toLowerCase())){ $('sbErr').textContent='There is already a subject with that name.'; return; }
      const data={name,desc:$('sbD').value.trim(),order:$('sbO').checked};
      if(sb) Object.assign(sb,data); else SUBJ().push({id:'S'+Date.now().toString(36),...data});
      closeModal(); toast(sb?'Subject saved.':'Subject "'+name+'" added. Now add lessons to it.'); render(); };
    let armed=false;
    $('sbDel')&&($('sbDel').onclick=()=>{
      if(n&&!armed){ armed=true; $('sbDel').textContent='Click again: delete it and its '+n+' lesson'+(n===1?'':'s'); $('sbErr').textContent='Agents\' progress on these lessons is removed too. This can\'t be undone.'; return; }
      for(let k=S.lessons.length-1;k>=0;k--) if(S.lessons[k].sub===sb.id) deleteLesson(k);
      S.subjects=SUBJ().filter(x=>x!==sb); if(acadSub===sb.id) acadSub=null;
      closeModal(); toast('Subject deleted.'); render(); });
  });
}
function firstOpen(){ // index of the first lesson not yet complete
  for(let k=0;k<S.lessons.length;k++){const l=S.lessons[k]; if(!(l.prog>=90 && (!l.quiz||S.quizPassed[k]))) return k;} return S.lessons.length-1;
}
// Quizzes belong to a lesson (by its original title, kept in l.qk if HQ renames it), not to a position,
// so moving or deleting lessons keeps each question with its lesson.
const QUIZ_T={};   // built-in quizzes of the old sample lessons (none now; each lesson keeps its own in l.q)
function quizOf(i){ const l=S.lessons[i]; return l?(Array.isArray(l.q)&&l.q[0]?l.q:QUIZ_T[l.qk||l.t]||null):null; }
function showMoved(k){ // after ↑/↓: keep the moved lesson visible and flash it
  const b=document.querySelector('[data-up="'+k+'"]'), row=b&&b.closest('.lesson'), box=row&&row.closest('.sublist'); if(!row) return;
  if(box){ const r=row.getBoundingClientRect(), bb=box.getBoundingClientRect();
    if(r.top<bb.top) box.scrollTop-=bb.top-r.top+8; else if(r.bottom>bb.bottom) box.scrollTop+=r.bottom-bb.bottom+8; }
  row.classList.add('moved'); setTimeout(()=>row.classList.remove('moved'),900);
}
function moveLesson(a,b){ // swap lessons a and b, keeping quiz-passed marks and the agent's current lesson with them
  const L=S.lessons, P=S.quizPassed; [L[a],L[b]]=[L[b],L[a]];
  const pa=P[a], pb=P[b]; if(pb) P[a]=pb; else delete P[a]; if(pa) P[b]=pa; else delete P[b];
  if(S.current===a) S.current=b; else if(S.current===b) S.current=a;
}
function deleteLesson(k){
  const P={}; Object.keys(S.quizPassed).forEach(i=>{ i=+i; if(i<k) P[i]=S.quizPassed[i]; else if(i>k) P[i-1]=S.quizPassed[i]; });
  S.lessons.splice(k,1); S.quizPassed=P;
  if(S.current>k) S.current--; else if(S.current===k) S.current=firstOpen();
  S.current=Math.max(0,Math.min(S.current,S.lessons.length-1));
}
function lessonEditModal(k){
  const l=S.lessons[k], qz=quizOf(k);
  openModal(`<h3>Edit lesson ${k+1}</h3>
    <label class="field" for="eT">Lesson title<input id="eT" value="${esc(l.t)}"></label>
    <label class="field" for="eD">Short description<input id="eD" value="${esc(l.d||'')}" placeholder="What the agent will learn"></label>
    <label class="field" for="eM">Length (minutes)<input id="eM" type="number" min="1" max="600" inputmode="numeric" value="${l.min}"></label>
    <label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" id="eQ" ${l.quiz?'checked':''}> Has a quiz</label>
    <div id="eQz" ${l.quiz?'':'hidden'} class="eqz">
      <label class="field" for="eQq">Quiz question<input id="eQq" value="${esc((qz||[''])[0])}" placeholder="e.g. Who approves a co-broke split?"></label>
      <span class="small muted">Answers: tick the correct one.</span>
      ${[0,1,2].map(n=>`<div style="display:flex;gap:8px;align-items:center"><input type="radio" name="eQc" value="${n}" aria-label="Answer ${n+1} is correct" ${(qz?qz[2]:0)===n?'checked':''}><input id="eQo${n}" style="flex:1" value="${esc(((qz||[])[1]||[])[n]||'')}" placeholder="Answer ${n+1}"></div>`).join('')}
    </div>
    <p class="small muted" style="margin:6px 0 0">To change the video, use the ${lessonSrc(l)?'Change video':'Add video'} button on the lesson.</p>
    <p class="small" id="eErr" style="color:var(--bad);margin:8px 0 0" role="alert"></p>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="saveE">Save changes</button></div>`,()=>{
    const eQ=document.getElementById('eQ'); eQ.onchange=()=>{ document.getElementById('eQz').hidden=!eQ.checked; };
    document.getElementById('saveE').onclick=()=>{
      const t=document.getElementById('eT').value.trim(), m=Math.round(+document.getElementById('eM').value), err=document.getElementById('eErr');
      if(!t){ err.textContent='The lesson needs a title.'; return; }
      if(!(m>=1&&m<=600)){ err.textContent='Enter a length between 1 and 600 minutes.'; return; }
      let q=null;
      if(eQ.checked){ const qq=document.getElementById('eQq').value.trim(), os=[0,1,2].map(n=>document.getElementById('eQo'+n).value.trim()), c=+((document.querySelector('input[name=eQc]:checked')||{}).value||0);
        if(!qq){ err.textContent='Write the quiz question, or untick "Has a quiz".'; return; }
        if(os.some(o=>!o)){ err.textContent='Fill in all three answers.'; return; }
        q=[qq,os,c]; }
      if(t!==l.t&&!l.qk&&QUIZ_T[l.t]) l.qk=l.t;   // keep its quiz question after a rename
      l.t=t; l.d=document.getElementById('eD').value.trim(); l.min=m; l.quiz=eQ.checked;
      if(q&&!jeq(q,QUIZ_T[l.qk||l.t]||null)) l.q=q;
      closeModal(); toast('Lesson '+(k+1)+' updated.'); render();
    };
  });
}
function closeKmenus(){ document.querySelectorAll('.kpop').forEach(p=>{ if(!p.hidden){ p.hidden=true; const b=p.previousElementSibling; b&&b.setAttribute('aria-expanded','false'); } }); }
document.addEventListener('click',e=>{ if(!e.target.closest('.kmenu')) closeKmenus(); });
document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ const open=document.querySelector('.kpop:not([hidden])'); if(open){ closeKmenus(); open.previousElementSibling.focus(); } } });
function lessonDeleteModal(k){
  const l=S.lessons[k];
  if(S.lessons.length<2&&!REAL){ toast('The track needs at least one lesson.'); return; }
  openModal(`<h3>Delete lesson ${k+1}?</h3>
    <p style="margin:6px 0 0"><b>${esc(l.t)}</b> will be removed from the Academy${lessonSrc(l)?', together with its video link':''}.</p>
    <p class="small muted" style="margin:8px 0 0">Agents' progress on this lesson is removed too. The lessons below it move up one place. This can't be undone.</p>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn danger" id="delL">Delete lesson</button></div>`,()=>{
    document.getElementById('delL').onclick=()=>{ deleteLesson(k); closeModal(); toast('Lesson deleted.'); render(); };
  });
}
function quizCard(i){
  const q=quizOf(i)||['Ready?',['Yes'],0];
  return `<form class="card quiz" id="quiz"><h3>Quick check</h3><p style="margin:6px 0 0">${esc(q[0])}</p>
  ${q[1].map((o,k)=>`<label><input type="radio" name="q" value="${k}" id="q${k}"> ${esc(o)}</label>`).join('')}
  <div style="margin-top:12px;display:flex;gap:10px;align-items:center"><button class="btn primary" type="submit">Submit answer</button><span class="small" id="quizMsg"></span></div></form>`;
}

const factsHtml = l => `<div class="facts num">${l.beds?`<span>${l.beds} bed</span>`:''}${l.baths?`<span>${l.baths} bath</span>`:''}${l.sqft?`<span>${(+l.sqft).toLocaleString()} sq ft</span>`:''}${l.tenure?`<span>${esc(l.tenure)}</span>`:''}${l.furn?`<span>${esc(l.furn)}</span>`:''}${psfOf(l)?`<span>RM${psfOf(l).toLocaleString()} psf</span>`:''}${l.date?`<span>Listed ${fmtD(l.date)}</span>`:''}</div>`;
function listingCard(l){
  const statusChip = {Active:'good','Pending approval':'warn',Booked:'gold',Sold:'info',Rejected:'bad'}[l.status]||'navy';
  const house = `<svg viewBox="0 0 200 100" preserveAspectRatio="xMidYMax meet"><rect x="0" y="86" width="200" height="14" fill="hsl(${l.hue} 30% 70%)"/><path d="M40 86V50l30-24 30 24v36z" fill="hsl(${l.hue} 45% 45%)"/><path d="M34 54l36-30 36 30" stroke="#e9b52e" stroke-width="5" fill="none" stroke-linejoin="round"/><rect x="62" y="64" width="16" height="22" fill="#fff" opacity=".85"/><path d="M110 86V36h50v50z" fill="hsl(${l.hue} 40% 35%)"/>${[0,1,2].map(r=>[0,1].map(c=>`<rect x="${120+c*20}" y="${44+r*13}" width="10" height="8" fill="#fff" opacity=".7"/>`).join('')).join('')}</svg>`;
  let action='';
  const mine=l.owner===ME.name, rq=mine?null:myRequestOn(l);
  if(mine) action=`<span style="display:flex;gap:8px;align-items:center"><span class="chip navy">Your listing</span><button class="btn sm" data-lstedit="${l.id}">Edit</button>${l.status==='Active'?`<button class="btn sm" data-lshare="${l.id}">Share</button>`:''}</span>`;
  else if(rq&&rq.state==='countered') action=`<span class="chip warn">Counter: ${rq.share} / ${100-rq.share} (you / them)</span><button class="btn sm primary" data-cobyes="${rq.id}">Accept</button><button class="btn sm ghost" data-cobno="${rq.id}">Decline</button>`;
  else if(rq&&rq.state!=='rejected'&&rq.state!=='declined') action=`<span class="chip ${rq.state==='approved'?'good':'info'}">Co-broke ${rq.state==='approved'?'approved':'requested · waiting'}</span>`;
  else if(l.cob && l.status==='Active') action=`${rq?`<span class="chip bad">Last request ${rq.state}</span>`:''}<button class="btn sm primary" data-cob="${l.id}">Request co-broke</button>`;
  else action=`<span class="small muted">Not open for co-broke</span>`;
  return `<article class="card lcard" data-lview="${l.id}" style="cursor:pointer"><div class="photo"><span class="chip ${statusChip}">${l.status}</span>${l.ph&&l.ph.length?phTag(l.ph[0],true,l.title):house}${l.ph&&l.ph.length>1?`<span class="phcount">${l.ph.length} photos</span>`:''}</div>
    <div><div class="price num">${rm(l.price,l.rent)}</div><b>${esc(l.title)}</b><div class="small muted">${esc(l.type)} · ${l.rent?'For rent':'For sale'}${l.area?' · '+esc(l.area):''}</div>${l.desc?`<div class="small lddesc">${esc(l.desc)}</div>`:''}${mine&&l.status==='Rejected'?'<div class="small" style="color:var(--bad);margin-top:4px">HQ declined this listing. Press Edit to fix it and send it again.</div>':''}</div>
    ${factsHtml(l)}
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap"><span class="small muted">Listed by ${esc(l.owner)}</span>${action}</div>
    ${l.cob && !mine?'<span class="chip gold" style="align-self:flex-start">Open for co-broke</span>':''}
  </article>`;
}
let listTab='all', fArea='All', fType='All', fStatus='All', fRange=null, listShow=12;
const LIST_STATUSES=['All','Active','Pending approval','Booked','Sold','Rejected'];
function vListings(){
  const areas=['All',...[...new Set(S.listings.map(l=>l.area))].sort()];
  let rows=S.listings.filter(l=>(fArea==='All'||l.area===fArea)&&(fType==='All'||(fType==='Sale'?!l.rent:l.rent))&&(fStatus==='All'||l.status===fStatus)&&(!fRange||(l.date&&inR(l.date,fRange))));
  if(listTab==='mine') rows=rows.filter(l=>l.owner===ME.name);
  if(listTab==='cob') rows=rows.filter(l=>l.cob&&l.owner!==ME.name&&l.status==='Active');
  const shown=rows.slice(0,listShow);
  return `<div class="tabs" role="tablist">
      <button class="tab ${listTab==='all'?'on':''}" data-tab="all">All listings</button>
      <button class="tab ${listTab==='cob'?'on':''}" data-tab="cob">Open for co-broke</button>
      <button class="tab ${listTab==='mine'?'on':''}" data-tab="mine">My listings</button>
      <button class="tab ${listTab==='req'?'on':''}" data-tab="req">Co-broke requests${(n=>n?`<span class="tpill num" aria-label="${n} new">${n}</span>`:'')(myIncoming().filter(r=>r.state==='requested').length)}</button>
      ${ROLE!=='hq'?`<button class="tab ${listTab==='deals'?'on':''}" data-tab="deals">My deals</button>`:''}
    </div>
    ${listTab==='deals'?myDealsCard():listTab==='req'?`<div class="card"><div class="hd"><h3>Requests on your listings</h3><span class="small muted">Owner contact is never shared with co-agents</span></div>${incomingTable()}</div>`:`
    <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center">
      <div class="filters">
        <select id="fArea" aria-label="Area">${areas.map(a=>`<option ${a===fArea?'selected':''}>${a}</option>`).join('')}</select>
        <select id="fType" aria-label="Sale or rent">${['All','Sale','Rent'].map(a=>`<option ${a===fType?'selected':''}>${a}</option>`).join('')}</select>
        <select id="fStatus" aria-label="Status">${LIST_STATUSES.map(a=>`<option value="${a}" ${a===fStatus?'selected':''}>${a==='All'?'All statuses':a}</option>`).join('')}</select>
        ${fRange?clearChip('Listed: '+esc(fRange.label),'data-lrclr'):''}
      </div>
      <button class="btn gold" id="newListing">+ New listing</button>
    </div>
    <p class="small muted" style="margin:0">Showing ${shown.length} of ${rows.length} listing${rows.length===1?'':'s'}</p>
    <div class="grid g3">${shown.map(listingCard).join('')||'<p class="muted">No listings match these filters.</p>'}</div>
    ${rows.length>shown.length?`<div style="text-align:center"><button class="btn" id="moreL">Show ${Math.min(12,rows.length-shown.length)} more</button></div>`:''}`}`;
}
const LTYPES=['Terrace','2-storey terrace','Townhouse','Condominium','Apartment','Flat','Semi-D','Bungalow','Shoplot','Office suite','Factory','Warehouse','Land','Other'];
const NOROOMS=/Land|Factory|Warehouse|Shoplot|Office/;
function incomingTable(onlyWaiting){
  const rows=myIncoming().filter(r=>!onlyWaiting||r.state==='requested');
  if(!rows.length) return '<p class="muted" style="margin:0">No co-broke requests on your listings yet.</p>';
  return `<div class="tablewrap"><table class="cobtbl"><thead><tr><th>From</th><th>Listing</th><th>Proposed split</th><th>Note</th><th class="act"><span class="sr-only">Actions</span></th></tr></thead><tbody>
  ${rows.map(r=>`<tr><td><b>${esc(r.from)}</b><div class="small muted">${esc(r.ren||'')}</div></td><td>${esc(r.listing)}</td><td><span class="chip navy num">${esc(splitTxt(r))}</span></td><td class="small muted">${esc(r.note||'')}</td>
  <td class="act">${r.state==='requested'?`<div class="actbtns"><button class="btn sm primary" data-acc="${r.id}">Approve</button><button class="btn sm" data-ctr="${r.id}">Counter</button><button class="btn sm dangerline" data-rej="${r.id}">Reject</button></div>`:`<span class="chip ${r.state==='approved'?'good':r.state==='rejected'||r.state==='declined'?'bad':'warn'}">${r.state[0].toUpperCase()+r.state.slice(1)}</span>`}</td></tr>`).join('')}
  </tbody></table></div>`;
}

const TYPE = {venue:['Venue QR','good'],leader:['Leader verify','gold'],auto:['Automatic','navy'],upload:['Photo / file','warn'],link:['Link','info']};
const TYPE_OPTS=[['venue','Venue QR check-in'],['leader','Leader verify (scans agent QR)'],['auto','Automatic (system ticks it)'],['upload','Photo or file upload'],['link','Link submission']];
const TRIGS=['Lesson completed','Listing published','Co-broke approved','Deal closed'];
let chSel=0;
function taskAction(t,ti,c){
  if(t.done) return '';
  if(c&&(t.type==='leader'||(REAL&&t.type==='venue'))){   // the agent asks; their team leader confirms it
    const v=S.verifs.find(v=>v.a===ME.name&&v.c===c.id&&v.t===t.t&&v.st==='pending');
    return v?'<span class="chip warn">Waiting for your leader</span>':`<button class="btn sm" data-askv="${ti}">Ask leader to verify</button>`;
  }
  if(t.type==='link'||t.type==='upload'){
    if(t.sub==='pending') return '<span class="chip warn">Under review</span>';
    const label = t.sub==='rejected' ? 'Resubmit' : (t.type==='link'?'Submit link':'Upload proof');
    return `${t.sub==='rejected'?'<span class="chip bad">Rejected</span>':''}<button class="btn sm ${t.sub==='rejected'?'':'primary'}" data-proof="${ti}">${label}</button>`;
  }
  return '';
}
function vChallenges(){
  const live=liveForMe();
  if(!live.length) return '<div class="card"><h3>No live challenges</h3><p class="muted">HQ hasn\'t started a challenge for your branch yet.</p></div>';
  if(chSel>=live.length) chSel=0;
  const c=live[chSel], tasks=c.tasks, done=tasks.filter(t=>t.done).length;
  const total=dayN(c.start,c.end), day=Math.max(0,Math.min(total,dayN(c.start,today())));
  const board=boardFor(ME.branch);
  const hasVenue=tasks.some(t=>t.type==='venue'), hasLeader=tasks.some(t=>t.type==='leader');
  return `${live.length>1?`<div class="tabs">${live.map((x,i)=>`<button class="tab ${i===chSel?'on':''}" data-ch="${i}">${esc(x.name)}</button>`).join('')}</div>`:''}
    <div class="card" style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">
      <div style="flex:1;min-width:240px"><h2 style="font-size:22px">${esc(c.name)}</h2><div class="muted small">${day>0?`Day ${day} of ${total}`:`Starts ${fmtD(c.start)}`} · ends ${fmtD(c.end)} · ${esc(c.reward)}</div>
      <div class="bar gold" style="margin-top:10px;max-width:420px"><i style="width:${day/total*100}%"></i></div></div>
      ${hasVenue?`<button class="btn primary" id="scanBtn"><span style="width:18px;height:18px;display:block">${ICON.qr}</span> Scan venue QR</button>`:''}
      ${hasLeader?'<button class="btn" id="myQrBtn">Show my QR</button>':''}
    </div>
    <div class="split">
      <div class="card"><div class="hd"><h3>Tasks</h3><span class="chip navy num">${done} / ${tasks.length} done</span></div>
        <ul class="list-reset">${tasks.map((t,ti)=>`<li class="task ctask ${t.done?'done':''}"><span class="tick">${t.done?ICON.check:''}</span><span class="tname">${esc(t.t)}</span><span class="meta"><span class="chip ${TYPE[t.type][1]}">${TYPE[t.type][0]}</span>${taskAction(t,ti,c)}</span><span class="pts num">+${t.pts}</span></li>`).join('')}</ul>
        <p class="small muted" style="margin:12px 0 0">Venue QR: scan at the event. Leader verify: show your QR to your leader. Photo or link: submit your proof and HQ reviews it. Automatic: the system ticks it for you.</p>
      </div>
      <div class="card"><div class="hd"><h3>Leaderboard</h3><span class="small muted">${ME.branch} branch · live challenge points</span></div>
        ${board.map((r,k)=>`<div class="rank ${r[0]===ME.name?'me-row':''}"><span class="pos num">${k+1}</span><div class="avatar" style="width:30px;height:30px;font-size:12px">${r[0].split(' ').map(w=>w[0]).join('').slice(0,2)}</div><div style="flex:1"><b style="font-weight:600">${r[0]}</b><div class="small muted">${r[1]}</div></div><span class="pts num">${r[2]}</span></div>`).join('')||'<p class="muted small">No one has points yet.</p>'}
      </div>
    </div>`;
}


function vQHomeProp(){
  const mine=S.listings.filter(l=>l.owner===ME.name && l.status==='Active');
  const cob=S.listings.filter(l=>(S.cobs||[]).some(r=>r.lid===l.id&&r.from===ME.name&&r.state==='approved'));
  const lr=leadF||rangeOf('year'), myLeads=Q.leads(new Set([ME.name]),lr).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:b.i-a.i);
  const bioWait=S.approvals.some(x=>x.k==='QHomeProp bio'&&x.a===ME.name);
  const leadsCard=`<div class="card" id="myLeads"><div class="hd"><h3>My leads</h3><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      ${leadF?clearChip(esc(lr.label),'data-ldclr'):`<span class="chip navy">${lr.label}</span>`}<span class="chip info num">${myLeads.length} lead${myLeads.length===1?'':'s'}</span><button class="btn sm gold" id="addLead">+ Add lead</button></div></div>
    ${myLeads.length?`<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><label class="small muted" for="leadStF">Show</label><select id="leadStF">${[['open','Still open'],['all','All leads'],...LEAD_ST.map(x=>[x,x])].map(o=>`<option value="${o[0]}" ${o[0]===leadStF?'selected':''}>${o[1]}</option>`).join('')}</select><span class="small muted">Tap a lead to update its status, add notes or set a follow-up date.</span></div>
      ${(f=>f.length?`<div class="tablewrap"><table><thead><tr><th>Date</th><th>Source</th><th>About</th><th>Status</th><th>Follow up</th></tr></thead><tbody>${f.slice(0,30).map(l=>`<tr data-leadopen="${l.i}" style="cursor:pointer"><td class="num" style="white-space:nowrap">${relDay(l.d)}</td><td><span class="chip ${l.s==='WhatsApp'?'good':l.s==='Enquiry form'?'info':'navy'}">${esc(l.s)}</span></td><td>${esc(l.l)}${l.who?`<div class="small muted">${esc(l.who)}</div>`:''}${(l.notes||[]).length?`<div class="small muted">📝 ${esc(l.notes[l.notes.length-1].t.slice(0,60))}</div>`:''}</td><td><span class="chip ${LEAD_CH[leadSt(l)]}">${leadSt(l)}</span></td><td class="num" style="white-space:nowrap${l.fu&&l.fu<=today()&&leadOpen(l)?';color:var(--bad);font-weight:600':''}">${l.fu&&leadOpen(l)?fmtD(l.fu):'—'}</td></tr>`).join('')}</tbody></table></div>${f.length>30?`<p class="small muted" style="margin:8px 0 0">Showing the latest 30 of ${f.length}.</p>`:''}`:'<p class="muted" style="margin:0">No leads with this status.</p>')(myLeads.filter(l=>leadStF==='all'||(leadStF==='open'?leadOpen(l):leadSt(l)===leadStF)))}`:`<p class="muted" style="margin:0">No leads ${perTxt(lr)}. When a buyer contacts you on WhatsApp or by phone, add them here with + Add lead.</p>`}</div>`;
  const tabs=`<div class="tabs" role="tablist"><button class="tab ${qpTab==='page'?'on':''}" role="tab" aria-selected="${qpTab==='page'}" data-qptab="page">My page</button><button class="tab ${qpTab==='leads'?'on':''}" role="tab" aria-selected="${qpTab==='leads'}" data-qptab="leads">My leads <span class="chip info num" style="margin-left:4px">${myLeads.length}</span></button></div>`;
  if(qpTab==='leads') return tabs+leadsCard;
  const area=REAL?`Serving ${esc(ME.branch||'Klang Valley')} and nearby areas`:'Serving Bangi, Kajang and Seri Kembangan';
  const bio0=REAL?`I help buyers and owners around ${ME.branch||'the Klang Valley'}, from the first viewing to the keys.`:'I help first-time buyers and upgraders find the right home around Bangi and Kajang, from viewing to keys.';
  return `${tabs}<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><span class="muted small">This is how your public page looks to buyers. It updates itself from your listings.${bioWait?' <span class="chip warn">New bio waiting for HQ</span>':''}</span><div class="spacer" style="flex:1"></div><button class="btn sm" id="copyLink">Copy page link</button>${REAL?'<button class="btn sm" id="openPub">Open my public page ↗</button>':''}${REAL?'<button class="btn sm" data-profile>Edit profile</button>':''}<button class="btn sm" id="editBio">Edit bio</button></div>
  <div class="browser"><div class="urlbar"><span class="dots"><i></i><i></i><i></i></span><span class="u">${REAL?esc(location.host+'/#p/'+ME.slug):'qhomeprop.my/'+ME.slug}</span></div>
    <div class="zhero"><div class="big">${ME.pic?phTag(ME.pic,false,ME.name):esc(ME.initials)}</div><div style="flex:1;min-width:220px">
      <div class="tag small">QHomes Realty · ${esc(ME.branch)}</div><h2>${esc(ME.name)}</h2><div style="color:#c9d4ee" class="small">${esc(ME.ren||'REN number not added yet')} · ${area}</div>
      <p style="margin:10px 0 0;max-width:56ch;color:#e3e9f7" id="bioText">${esc(ME.bio||bio0)}</p></div>
      <div style="display:flex;flex-direction:column;gap:8px"><button class="btn wa" id="waBtn">WhatsApp ${esc(ME.first)}</button><span class="small" style="color:#c9d4ee">${esc(ME.phone)}</span></div></div>
    <div class="zbody">
      ${mine.length+cob.length?`<div class="grid g3">${[...mine,...cob].map(l=>`<article class="card lcard" style="padding:12px"><div class="photo">${l.ph&&l.ph.length?phTag(l.ph[0],true,l.title):houseSvg(l.hue)}</div><div class="price num">${rm(l.price,l.rent)}</div><b>${esc(l.title)}</b>${factsHtml(l)}</article>`).join('')}</div>`:`<p class="muted" style="margin:0;text-align:center">Your active listings show here once HQ approves them.</p>`}
      <form class="card" id="enquiry" style="display:grid;gap:12px;grid-template-columns:1fr 1fr">
        <h3 style="grid-column:1/-1">Ask ${esc(ME.first)} about a property</h3>
        <label class="field" for="eName">Name<input id="eName" required></label>
        <label class="field" for="ePhone">Phone<input id="ePhone" required inputmode="tel"></label>
        <label class="field" for="eMsg" style="grid-column:1/-1">Message<textarea id="eMsg">${REAL?'Hi, I\'m interested in one of your listings. Is it still available?':'Hi, I\'m interested in the Taman Seri Putra house. Is it still available?'}</textarea></label>
        <div style="grid-column:1/-1"><button class="btn primary" type="submit">Send enquiry</button></div>
      </form>
      <div class="small muted" style="text-align:center">${esc(firmLine())} · Your Quality Home Begins Here</div>
    </div></div>`;
}

function vTeam(){
  const team=Q.agents({team:LEADER_TEAM,noLeaders:true}), r=teamF.range||rangeOf('year');
  const pend=S.verifs.filter(v=>v.st==='pending'&&team.some(m=>m.name===v.a)&&(teamF.agent==='all'||v.a===teamF.agent));
  const SORTS=[['name','Name'],['listings','Listings'],['leads','Leads'],['points','Points'],['attendance','Attendance'],['academy','Academy']];
  let rows=team.filter(a=>(teamF.status==='all'||(teamF.status==='active'?isActive(a):!isActive(a)))&&(teamF.agent==='all'||a.name===teamF.agent)).map(a=>{const n=new Set([a.name]);
    return {a,listings:Q.listings(n,r).length,leads:Q.leads(n,r).length,points:ptsSum(Q.points(n,r)),attendance:attStats(Q.marks(n,r)).rate,academy:a.academy};});
  rows.sort((x,y)=>teamF.sort==='name'?x.a.name.localeCompare(y.a.name):((y[teamF.sort]??-1)-(x[teamF.sort]??-1))||x.a.name.localeCompare(y.a.name));
  return `<div class="card"><div class="hd"><h3>Team members</h3><span class="small muted">Listings, leads, points and attendance for: <b>${esc(r.label)}</b></span></div>
    <div class="filters" style="margin-bottom:10px">
      <select id="tmStatus" aria-label="Status">${[['all','All statuses'],['active','Active'],['inactive','Not active']].map(([v,l])=>`<option value="${v}" ${v===teamF.status?'selected':''}>${l}</option>`).join('')}</select>
      <select id="tmAgent" aria-label="Agent"><option value="all">All agents</option>${team.map(a=>`<option ${a.name===teamF.agent?'selected':''}>${esc(a.name)}</option>`).join('')}</select>
      <select id="tmSort" aria-label="Sort by">${SORTS.map(([v,l])=>`<option value="${v}" ${v===teamF.sort?'selected':''}>Sort: ${l}</option>`).join('')}</select>
      ${teamF.range?clearChip('Period: '+esc(r.label),'data-tmclr'):''}
    </div>
    <div class="tablewrap"><table><thead><tr><th>Agent</th><th>Status</th><th>Academy</th><th class="num">Listings</th><th class="num">Leads</th><th class="num">Points</th><th class="num">Attendance</th></tr></thead><tbody>
      ${rows.map(x=>`<tr><td><b>${esc(x.a.name)}</b><div class="small muted">${x.a.role}</div></td><td>${statusChip(x.a.status)}</td><td style="min-width:120px"><div class="bar"><i style="width:${x.academy}%"></i></div><span class="small muted num">${x.academy}%</span></td>
        <td class="num">${x.listings}</td><td class="num">${x.leads}</td><td class="num">${x.points}</td><td class="num">${pctTxt(x.attendance)}</td></tr>`).join('')||'<tr><td colspan="7" class="muted">No agents match these filters.</td></tr>'}
    </tbody></table></div></div>
  <div class="card" id="verifyBox"><div class="hd"><h3>Verify a task</h3><span class="chip ${pend.length?'warn':'good'} num">${pend.length} waiting</span></div>
    <p class="muted small" style="margin-top:0">${REAL?'Agents tap <b>Ask leader to verify</b> on their Challenges page. Scan their QR (Challenges → Show my QR), or tap Verify in the list below once you have checked it with them.':"Scan an agent's personal QR, then tick what they did."} Verifying adds the points to their challenge progress and ranking.</p>
    <div class="vbtns"><button class="btn primary" id="leaderScan">Scan agent QR</button>
      <span class="vsep" aria-hidden="true"></span>
      <div class="vgath"><span class="small muted">Friday Part Time Gathering · <b class="num" style="color:var(--warn)">${(d=>DOW[dOf(d).getDay()]+" "+(+d.slice(8))+" "+MON[+d.slice(5,7)-1])(nextDow(5))} · 8:30 pm</b></span>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" id="ptQr">Show gathering QR</button><button class="btn" id="ptTake">Take attendance</button></div></div></div>
    <ul class="list-reset" style="margin-top:12px">${pend.map(v=>`<li class="task"><span class="tname"><b style="font-weight:600">${esc(v.a)}</b> · ${esc(v.t)}<div class="small muted">+${v.p} points · asked ${relDay(v.d).toLowerCase()}</div></span><button class="btn sm" data-ver="${v.id}">Verify</button></li>`).join('')||'<li class="small muted">Nothing waiting for your scan.</li>'}</ul></div>`;
}
const statusChip = s => `<span class="chip ${{Active:'good',Onboarding:'warn',Invited:'info',Suspended:'bad',Inactive:'grey'}[s]||'navy'}">${s}</span>`;

let cmsTab='agents';
const scopeChip=()=>{const l=scopeLabel(cmsScope); return l==='Whole company'?'':clearChip('Showing: '+esc(l),'data-scclr');};
function cmsAgents(){
  const names=scopeNames(cmsScope);
  let rows=S.agents.map((a,k)=>({a:A(a),k})).filter(o=>names.has(o.a.name));
  const f=cmsAgF;
  if(f.status==='active') rows=rows.filter(o=>isActive(o.a));
  if(f.status==='inactive') rows=rows.filter(o=>o.a.status==='Inactive'||o.a.status==='Invited');
  if(f.status==='suspended') rows=rows.filter(o=>o.a.status==='Suspended');
  if(f.role!=='all') rows=rows.filter(o=>o.a.role===f.role);
  if(f.sort==='academy') rows.sort((x,y)=>x.a.academy-y.a.academy||x.a.name.localeCompare(y.a.name));
  return `<div class="card"><div class="hd"><h3>Agents</h3>${REAL?`<button class="btn gold" data-person>+ Add person</button>`:`<button class="btn gold" id="invite">+ Invite agent</button>`}</div>
    <div class="filters" style="margin-bottom:10px">
      <select id="agStatus" aria-label="Status">${[['all','All statuses'],['active','Active (incl. onboarding)'],['inactive','Inactive (incl. invited)'],['suspended','Suspended']].map(([v,l])=>`<option value="${v}" ${v===f.status?'selected':''}>${l}</option>`).join('')}</select>
      <select id="agRole" aria-label="Role">${[['all','All roles'],['Agent','Agent'],['New recruit','New recruit'],['Team leader','Team leader']].map(([v,l])=>`<option value="${v}" ${v===f.role?'selected':''}>${l}</option>`).join('')}</select>
      <select id="agSort" aria-label="Sort by">${[['','Sort: list order'],['academy','Sort: academy, lowest first']].map(([v,l])=>`<option value="${v}" ${v===f.sort?'selected':''}>${l}</option>`).join('')}</select>
      ${scopeChip()}<span class="small muted" style="align-self:center">${rows.length} agent${rows.length===1?'':'s'}</span>
    </div>
    <div class="tablewrap"><table><thead><tr><th>Name</th><th>Branch</th><th>Team</th><th>Role</th><th>Academy</th><th>Status</th><th>Joined</th><th></th></tr></thead><tbody>
    ${rows.map(({a,k})=>`<tr><td><b>${esc(a.name)}</b></td><td>${a.branch}</td><td>${a.team}</td><td class="small">${a.role}</td><td style="min-width:120px"><div class="bar"><i style="width:${a.academy}%"></i></div><span class="small muted num">${a.academy}%</span></td><td>${statusChip(a.status)}</td><td class="small num" style="white-space:nowrap">${a.joined?fmtD(a.joined):''}</td><td style="white-space:nowrap"><button class="btn sm" data-sus="${k}">${a.status==='Suspended'?'Reactivate':'Suspend'}</button>${a.status==='Suspended'?' <a class="btn sm ghost" href="#suspended">Preview screen</a>':''} <button class="btn sm ghost" data-reset>Reset device</button></td></tr>`).join('')||'<tr><td colspan="8" class="muted">No agents match these filters.</td></tr>'}
    </tbody></table></div></div>${accessCard()}`;
}
const ACC_ROLES=[['agent','Agent'],['leader','Team leader'],['hq','HQ admin']];
const realUser=()=>REAL;
let ACC_LIST=[];   // users/{gmail} documents, loaded when HQ opens the Agents page
function accessCard(){
  return `<div class="card" style="margin-top:16px"><div class="hd"><h3>Sign-in access</h3>${realUser()?'<button class="btn sm gold" data-person>+ Add person</button>':'<span class="small muted">Who can use Continue with Google</span>'}</div>
    ${realUser()?`<p class="small muted" style="margin:0 0 10px">Everyone listed here can tap Continue with Google with that Gmail and lands on their own screen. Agents and team leaders also show in the Agents list above.</p>
    <div id="accList"><p class="small muted">Loading…</p></div>`
    :`<p class="muted small" style="margin:0">You're using a test account. To add or remove people who can sign in, sign out and use Continue with Google with an HQ admin Gmail.</p>`}</div>`;
}
const roleLabel=r=>(ACC_ROLES.find(x=>x[0]===r)||[0,r||'?'])[1];
async function loadAccess(){
  const el=document.getElementById('accList'); if(!el) return;
  try{
    const qs=await db.collection('users').get();
    ACC_LIST=qs.docs.map(d=>Object.assign({e:d.id},d.data())).sort((a,b)=>ACC_ROLES.findIndex(r=>r[0]===b.role)-ACC_ROLES.findIndex(r=>r[0]===a.role)||String(a.name).localeCompare(String(b.name)));
    if(!document.getElementById('accList')) return;
    document.getElementById('accList').innerHTML=`<div class="tablewrap"><table><thead><tr><th>Name</th><th>Gmail</th><th>Role</th><th>Team</th><th></th></tr></thead><tbody>${ACC_LIST.map(u=>`<tr><td><b>${esc(u.name||'')}</b></td><td class="small">${esc(u.e)}</td><td><span class="chip ${u.role==='hq'?'navy':u.role==='leader'?'info':'good'}">${esc(roleLabel(u.role))}</span></td><td class="small">${u.role==='hq'?'<span class="muted">All branches</span>':u.team?esc(u.team)+' · '+esc(u.branch||teamBranch(u.team)):'<span class="chip warn">No team yet</span>'}</td><td style="text-align:right;white-space:nowrap">${u.e===CURRENT_USER.email?'<span class="small muted">You</span>':`<button class="btn sm" data-accedit="${esc(u.e)}">Edit</button> <button class="btn sm dangerline" data-accdel="${esc(u.e)}">Remove</button>`}</td></tr>`).join('')}</tbody></table></div>`;
    document.querySelectorAll('[data-accedit]').forEach(b=>b.onclick=()=>personModal(ACC_LIST.find(u=>u.e===b.dataset.accedit)));
    document.querySelectorAll('[data-accdel]').forEach(b=>b.onclick=()=>{ const u=ACC_LIST.find(x=>x.e===b.dataset.accdel); if(!u) return;
      openModal(`<h3>Remove sign-in access?</h3><p style="margin:0"><b>${esc(u.name||u.e)}</b> (${esc(u.e)}) will no longer be able to sign in.</p><p class="small muted" style="margin:0">Their listings, leads and attendance history stay. In the Agents list they show as Inactive.</p><div class="row"><button class="btn" data-close>Cancel</button><button class="btn danger" id="accDelOk">Remove</button></div>`,()=>{
        document.getElementById('accDelOk').onclick=async()=>{ try{ await db.collection('users').doc(u.e).delete();
            const row=S.agents.find(a=>a[0]===u.name); if(row&&row[5]!=='Suspended') row[5]='Inactive';
            closeModal(); toast('Removed '+(u.name||u.e)+'.'); render(); }catch(err){ toast('Could not remove: '+(err.code||err.message)); } };
      });
    });
  }catch(err){ el.innerHTML=`<p class="small muted">Could not load the list (${esc(err.code||err.message)}). Check that firestore.rules is published.</p>`; }
}
// Add a person (u = null) or change their role and team. Writes users/{gmail} (sign-in) and their row in the Agents list.
function personModal(u){
  if(!TEAMS.length&&(!u||u.role!=='hq')){ toast('Add a branch and a team first, in Branches & teams.'); cmsTab='teams'; render(); return; }
  const isNew=!u; u=u||{e:'',name:'',role:'agent',branch:BRANCHES[0]||'',team:''};
  const teamOpts=br=>TEAMS.filter(t=>!br||t.branch===br).map(t=>`<option ${t.name===u.team?'selected':''}>${esc(t.name)}</option>`).join('');
  openModal(`<h3>${isNew?'Add person':'Edit '+esc(u.name)}</h3>
    ${isNew?`<label class="field" for="pE">Gmail address<input id="pE" type="email" autocomplete="off" placeholder="name@gmail.com"></label>
    <label class="field" for="pN">Full name<input id="pN" autocomplete="off" placeholder="As it should appear on cards and the leaderboard"></label>`:u.e===(CURRENT_USER||{}).email?`<p class="small muted" style="margin:0">${esc(u.e)} (you)</p>`:`<label class="field" for="pE">Gmail address<input id="pE" type="email" autocomplete="off" value="${esc(u.e)}"></label><p class="small muted" style="margin:-4px 0 0">Fix it here if it was typed wrong. They must sign in with exactly this Gmail.</p>`}
    <label class="field" for="pR">Role<select id="pR">${ACC_ROLES.map(([v,l])=>`<option value="${v}" ${v===u.role?'selected':''}>${l}</option>`).join('')}</select></label>
    <div class="grid g2" id="pOrg"><label class="field" for="pB">Branch<select id="pB">${BRANCHES.map(b=>`<option ${b===(u.branch||teamBranch(u.team))?'selected':''}>${esc(b)}</option>`).join('')}</select></label>
      <label class="field" for="pT">Team<select id="pT"></select></label></div>
    <p class="small" id="pErr" style="color:var(--bad);margin:0" role="alert"></p>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="pSave">${isNew?'Add person':'Save changes'}</button></div>`,()=>{
    const $=id=>document.getElementById(id);
    const fill=()=>{ $('pT').innerHTML=teamOpts($('pB').value)||'<option value="">No team in this branch yet</option>'; };
    const showOrg=()=>{ $('pOrg').hidden=$('pR').value==='hq'; };
    $('pB').onchange=fill; $('pR').onchange=showOrg; fill(); showOrg();
    $('pSave').onclick=async()=>{
      const err=$('pErr'), role=$('pR').value, hq=role==='hq', branch=hq?'':$('pB').value, team=hq?'':$('pT').value;
      const e=$('pE')?$('pE').value.trim().toLowerCase():u.e, moved=!isNew&&e!==u.e, n=isNew?$('pN').value.trim().replace(/\s+/g,' '):u.name;
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)){ err.textContent='Enter a valid Gmail address.'; return; }
      if(!n){ err.textContent='Enter their full name.'; return; }
      if(!hq&&!team){ err.textContent='Pick a team. Add one in Branches & teams if the branch has none.'; return; }
      if((isNew||moved)&&ACC_LIST.some(x=>x.e===e)){ err.textContent='This Gmail already has access.'; return; }
      // (a removed person, who no longer has access, can be added back under the same name)
      if(isNew&&ACC_LIST.some(x=>String(x.name).toLowerCase()===n.toLowerCase())){ err.textContent='Someone already has this name. Add a middle name or initial so the two can be told apart.'; return; }
      $('pSave').disabled=true;
      try{
        const data={name:n,role,branch,team};
        if(isNew||moved) Object.assign(data,{addedBy:CURRENT_USER.email,addedAt:firebase.firestore.FieldValue.serverTimestamp()});
        await db.collection('users').doc(e).set(data,{merge:true});
        if(moved) await db.collection('users').doc(u.e).delete();   // Gmail corrected: the old address no longer signs in
        let row=S.agents.find(a=>a[0]===n)||S.agents.find(a=>a[0].toLowerCase()===n.toLowerCase());
        if(hq){ if(row&&row[5]==='Invited') S.agents.splice(S.agents.indexOf(row),1); }
        else if(!row){ S.agents.push([n,branch,team,role==='leader'?'Team leader':'Agent',0,'Invited',today()]); normAtt(); }
        else { row[1]=branch; row[2]=team; row[3]=role==='leader'?'Team leader':row[3]==='Team leader'?'Agent':row[3]; if(row[5]==='Inactive') row[5]=row[4]>=100?'Active':'Invited'; }
        closeModal(); toast(isNew?`${n} can now sign in as ${roleLabel(role)}.`:moved?`${n} now signs in with ${e}.`:`${n} updated.`); render();
      }catch(x){ $('pSave').disabled=false; err.textContent='Could not save: '+(x.code==='permission-denied'?'only an HQ admin signed in with Google can do this.':x.code||x.message); }
    };
  });
}
function bindAccess(){
  document.querySelectorAll('[data-person]').forEach(b=>b.onclick=()=>personModal(null));
  if(document.getElementById('accList')) loadAccess();
}
