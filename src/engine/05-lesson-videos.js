/* ---------- Lesson videos (YouTube link or video file) ---------- */
// l.yt = YouTube video id (saved for everyone). l.file = {name,key}: the file itself stays in this
// browser (VFILES) until file storage is turned on, so other computers see "not available".
const VFILES={};
const LINK_OPENED=new Set();   // lessons whose link this agent opened in this visit
const okUrl=s=>{ try{ const u=new URL(String(s||'').trim()); return /^https?:$/.test(u.protocol)?u.href:null; }catch(_){ return null; } };
const linkHost=u=>{ try{ return new URL(u).hostname.replace(/^www\./,''); }catch(_){ return 'the website'; } };
const clock=sec=>{ sec=Math.max(0,Math.round(sec)); const h=Math.floor(sec/3600), m=Math.floor(sec%3600/60), x=String(sec%60).padStart(2,'0'); return h?h+':'+String(m).padStart(2,'0')+':'+x:m+':'+x; };
const fmtLen=sec=>{ const m=Math.max(1,Math.round(sec/60)); return m<60?m+' min':Math.floor(m/60)+' hr'+(m%60?' '+m%60+' min':''); };
function lenTxt(l){ // lesson length, worked out from the video itself
  if(l.secs) return fmtLen(l.secs);
  if(l.url) return 'Website link';
  if(l.yt) return ROLE==='hq'?'Measuring length…':'';
  if(l.file) return '';
  return REAL?'':l.min+' min';   // test lessons without a video keep their sample length
}
const DUR_TRIED=new Set();
function ytDuration(id){ // loads the video in a hidden player and reads its length (seconds; 0 if it can't)
  return new Promise(res=>{ let done=false, pl=null, box=null;
    const fin=d=>{ if(done) return; done=true; try{pl&&pl.destroy();}catch(_){} box&&box.remove(); res(d||0); };
    setTimeout(()=>fin(0),15000);
    loadYT().then(()=>{ if(done) return;
      box=document.createElement('div'); box.style.cssText='position:fixed;left:-9999px;top:0;width:320px;height:180px;opacity:0;pointer-events:none'; box.setAttribute('aria-hidden','true');
      const inner=document.createElement('div'); box.appendChild(inner); document.body.appendChild(box);
      pl=new YT.Player(inner,{videoId:id,width:320,height:180,playerVars:{mute:1,playsinline:1},events:{
        onReady:e=>{ const d=e.target.getDuration(); if(d>0) return fin(d);
          try{ e.target.mute(); e.target.playVideo(); }catch(_){}
          let n=0; const t=setInterval(()=>{ const d2=pl&&pl.getDuration?pl.getDuration():0; if(d2>0||++n>20){ clearInterval(t); fin(d2); } },250); },
        onError:()=>fin(0)}});
    });
  });
}
async function fillDurations(){ // HQ: measure any YouTube lesson whose length isn't known yet
  if(window._durBusy) return; window._durBusy=true;
  try{
    for(const l of S.lessons.slice()){
      if(!l.yt||l.secs||DUR_TRIED.has(l.yt)) continue;
      DUR_TRIED.add(l.yt);
      const d=await ytDuration(l.yt);
      if(d>0&&S.lessons.includes(l)&&!l.secs){ l.secs=Math.round(d); l.min=Math.max(1,Math.round(d/60)); if(!modalOpen()) render(); else queueSave(); }
    }
  } finally { window._durBusy=false; }
}
function resumeNote(c){ // message under a video lesson: progress saves itself, and where the agent stopped
  if(ROLE==='hq') return '';
  const r=lessonRec(ME.name,c)||{}, last=r.w?relDay(r.w).toLowerCase():'';
  if(c.prog>=90) return `<p class="small" style="margin:8px 0 0;color:var(--good)">✓ Watched${r.d?' on '+fmtD(r.d):''}. Your progress is saved.</p>`;
  if(c.prog>0) return `<p class="small" style="margin:8px 0 0"><b>You stopped at about ${clock(c.prog/100*(c.secs||c.min*60))}</b> (${c.prog}% watched)${last?', last watched '+last:''}. Press play to carry on from there.</p>`;
  return '<p class="small muted" style="margin:8px 0 0">Your progress saves by itself as you watch. If you stop or close the page part-way, it is recorded and you carry on from the same spot next time.</p>';
}
function ytId(s){
  s=(s||'').trim(); if(/^[\w-]{11}$/.test(s)) return s;
  let u; try{ u=new URL(/^https?:\/\//i.test(s)?s:'https://'+s); }catch(_){ return null; }
  const h=u.hostname.replace(/^(www|m|music)\./,''); let id=null;
  if(h==='youtu.be') id=u.pathname.split('/')[1];
  else if(/^youtube(-nocookie)?\.com$/.test(h)){ id=u.searchParams.get('v'); if(!id){ const m=u.pathname.match(/^\/(embed|shorts|live|v)\/([\w-]{11})/); id=m&&m[2]; } }
  return id&&/^[\w-]{11}$/.test(id)?id:null;
}
function lessonSrc(l){
  if(l.url) return {kind:'url',url:l.url};
  if(l.yt) return {kind:'yt',id:l.yt};
  if(l.file) return VFILES[l.file.key]?{kind:'file',url:VFILES[l.file.key]}:{kind:'missing'};
  return null;
}
function loadYT(){
  if(window.YT&&YT.Player) return Promise.resolve();
  return new Promise(res=>{
    const prev=window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady=()=>{ prev&&prev(); res(); };
    if(!document.getElementById('ytapi')){ const s=document.createElement('script'); s.id='ytapi'; s.src='https://www.youtube.com/iframe_api'; document.head.appendChild(s); }
  });
}
let vidTimer=null;
function lessonFinished(){ // same rules as the demo "watch" button: no quiz -> lesson done now
  const c=S.lessons[S.current];
  if(!c.quiz){ const p=autoComplete(ME.name,'lesson',S.current+1); toast('Lesson complete and saved. The next lesson is unlocked.'+(p?' +'+p+' challenge points.':'')); }
  else toast('Watched. The quiz is ready below the video.');
}
function mountLessonVideo(){
  clearInterval(vidTimer); window._vidPlaying=false;
  const idx=S.current, c=S.lessons[idx], src=lessonSrc(c); if(!src||src.kind==='missing'||src.kind==='url') return;
  let dur=0, maxT=0, warned=0, done=c.prog>=90, pending=false;
  const box=document.querySelector('.player.vid');
  const show=()=>{ const p=document.getElementById('vidPct'), b=document.querySelector('#vidBar i'); p&&(p.textContent=c.prog+'% watched'); b&&(b.style.width=c.prog+'%'); };
  const noSkip=()=>{ if(Date.now()-warned>4000){ warned=Date.now(); toast('Skipping ahead is turned off. Watch from where you stopped.'); } };
  const setDur=d=>{ if(!(d>0)||dur) return; dur=d; maxT=c.prog>=100?d:c.prog/100*d; const m=Math.max(1,Math.round(d/60)); if(c.min!==m) c.min=m; if(!c.secs) c.secs=Math.round(d); };
  const step=t=>{ // t = current time; returns a time to jump back to when the agent skipped ahead
    if(!dur) return null;
    if(t>maxT+2.5){ noSkip(); return maxT; }
    if(t>maxT) maxT=t;
    const pct=Math.min(100,Math.floor(maxT/dur*100+(dur-maxT<1.5?1:0)));
    if(pct>c.prog){ c.prog=pct; show(); if(typeof queueSave==='function') queueSave();
      if(!done&&pct>=90){ done=true; pending=true; lessonFinished(); } }
    return null;
  };
  let toldAt=-1;
  const after=()=>{ window._vidPlaying=false;
    if(pending&&S.current===idx){ pending=false; render(); return; }   // redraw once paused/ended
    if(ROLE!=='hq'&&!done&&dur&&maxT>5&&Math.abs(maxT-toldAt)>3){ toldAt=maxT; toast('Saved at '+clock(maxT)+' ('+c.prog+'%). Next time you carry on from here.'); } };
  const alive=()=>box&&box.isConnected&&S.current===idx;
  if(src.kind==='file'){
    const v=document.getElementById('lessonVid'); if(!v) return;
    v.addEventListener('loadedmetadata',()=>{ setDur(v.duration); if(maxT>1&&maxT<v.duration-1) v.currentTime=maxT; });
    v.addEventListener('seeking',()=>{ if(dur&&v.currentTime>maxT+1){ noSkip(); v.currentTime=maxT; } });
    v.addEventListener('timeupdate',()=>step(v.currentTime));
    v.addEventListener('play',()=>window._vidPlaying=true);
    v.addEventListener('pause',after); v.addEventListener('ended',after);
    return;
  }
  loadYT().then(()=>{
    if(!alive()) return;
    let ok=false;
    const pl=new YT.Player('ytFrame',{videoId:src.id,width:'100%',height:'100%',
      playerVars:{rel:0,modestbranding:1,playsinline:1,disablekb:1},
      events:{
        onReady:()=>{ ok=true; setDur(pl.getDuration()); if(maxT>1&&maxT<dur-1) pl.cueVideoById({videoId:src.id,startSeconds:Math.floor(maxT)}); },
        onStateChange:e=>{ if(e.data===1){ window._vidPlaying=true; setDur(pl.getDuration()); } if(e.data===2||e.data===0){ if(e.data===0) step(dur); after(); } },
        onError:e=>{ const f=document.querySelector('.player.vid'); if(f) f.insertAdjacentHTML('beforeend',`<div class="vidmsg"><b>This YouTube video can't play here</b><span class="small">${e.data===101||e.data===150?'The video owner has turned off playing it on other websites.':'The link may be wrong, private or removed.'} Ask HQ to check the lesson video.</span></div>`); }
      }});
    vidTimer=setInterval(()=>{
      if(!alive()){ clearInterval(vidTimer); window._vidPlaying=false; try{pl.destroy();}catch(_){} return; }
      if(!ok||!pl.getCurrentTime) return;
      const back=step(pl.getCurrentTime()); if(back!=null) pl.seekTo(back,true);
    },500);
  });
}
let cmsSubOpen=null;   // which subject is unfolded in HQ admin → Academy
function cmsAcademy(){
  ensureSubjects();
  const subs=SUBJ();
  const row=(k,ix)=>{ const l=S.lessons[k], s=lessonSrc(l), p=ix.indexOf(k), chip=!s?'<span class="chip grey">No video yet</span>':s.kind==='url'?'<span class="chip gold">Website link</span>':s.kind==='yt'?'<span class="chip info">YouTube</span>':s.kind==='file'?'<span class="chip navy">Video file</span>':'<span class="chip warn">File on another computer</span>';
    return `<div class="lesson lc">${s&&s.kind==='yt'?`<img class="ythumb" src="https://i.ytimg.com/vi/${l.yt}/mqdefault.jpg" alt="" loading="lazy">`:`<div class="n">${p+1}</div>`}<div class="t"><b>${s&&s.kind==='yt'?(p+1)+'. ':''}${esc(l.t)}</b><span class="small muted">${[s&&s.kind==='url'?'':lenTxt(l),l.quiz?'Quiz, pass mark 1/1':'No quiz'].filter(Boolean).join(' · ')}</span></div><div class="lacts">${chip}<button class="btn sm" data-vid="${k}">${s?(s.kind==='url'?'Change link':'Change video'):'Add video'}</button><div class="kmenu"><button class="btn sm ghost ico" data-kmenu aria-haspopup="menu" aria-expanded="false" aria-label="More actions for lesson ${p+1}" title="More"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg></button>
        <div class="kpop" role="menu" hidden><button role="menuitem" class="red" data-ldel="${k}" ${S.lessons.length<2&&!REAL?'disabled':''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>Delete</button></div></div><button class="btn sm ghost" data-up="${k}" ${p===0?'disabled':''} aria-label="Move up">↑</button><button class="btn sm ghost" data-down="${k}" ${p===ix.length-1?'disabled':''} aria-label="Move down">↓</button></div></div>`; };
  if(cmsSubOpen&&!subOf(cmsSubOpen)) cmsSubOpen=null;
  const block=sb=>{ const ix=subIdx(sb.id), len=subLen(sb.id), open=cmsSubOpen===sb.id, first=S.lessons[ix[0]];
    return `<div class="subrow ${open?'open':''}"><div class="subhd">
        <button type="button" class="subtog" data-subtog="${esc(sb.id)}" aria-expanded="${open}">${first&&first.yt?`<img class="ythumb" src="https://i.ytimg.com/vi/${first.yt}/mqdefault.jpg" alt="" loading="lazy">`:'<span class="ythumb subph2">'+ICON.play+'</span>'}
          <span class="t"><b>${esc(sb.name)}</b><span class="small muted">${ix.length} lesson${ix.length===1?'':'s'}${len?' · '+len:''} · ${sb.order?'in order':'any order'}</span></span>
          <span class="chev" aria-hidden="true">${open?'▴':'▾'}</span></button>
        <div class="lacts"><button class="btn sm" data-subedit="${esc(sb.id)}">Edit subject</button><button class="btn sm gold" data-addl="${esc(sb.id)}">+ Add lesson</button></div></div>
      ${open?`<div class="sublist" data-sid="${esc(sb.id)}">${sb.desc?`<p class="small muted" style="margin:0 0 6px">${esc(sb.desc)}</p>`:''}${ix.map(k=>row(k,ix)).join('')||'<p class="small muted" style="margin:0">No lessons yet. Use + Add lesson.</p>'}</div>`:''}</div>`; };
  return `<div class="card"><div class="hd"><h3>Academy subjects</h3><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="subNew">+ New subject</button><button class="btn gold" id="plImport">Import YouTube playlist</button></div></div>
      <p class="small muted" style="margin:0">Each subject is a group of lessons, for example one YouTube playlist. Agents pick a subject, then watch its videos. ${subs.length?subs.length+' subject'+(subs.length===1?'':'s')+', '+S.lessons.length+' lesson'+(S.lessons.length===1?'':'s')+'.':'Start with Import YouTube playlist, or + New subject.'}</p></div>
    ${subs.length?`<div class="card" style="padding:10px"><div class="small muted" style="padding:2px 6px 8px">Click a subject to see and edit its lessons.</div>${subs.map(block).join('')}</div>`:''}
    <p class="small muted" style="margin:0">YouTube links play for every agent. Unlisted YouTube videos work too, private ones don't. A video file plays only on the computer that added it until file storage is turned on.</p>`;
}
function lessonVideoModal(k,sid0){ // k = lesson index (edit everything about it), or null for a new lesson
  ensureSubjects(); if(!SUBJ().length) SUBJ().push({id:'S1',name:'General',order:true});
  const l=k==null?null:S.lessons[k], s=l&&lessonSrc(l), qz=l?quizOf(k):null, hasQ0=l?!!l.quiz:true, sub0=l?l.sub:(sid0||SUBJ()[0].id);
  let mode=!s||s.kind==='yt'||s.kind==='url'?'link':'file', file=null;
  openModal(`<h3>${l?'Edit lesson '+(k+1):'Add lesson'}</h3>
    <label class="field" for="vT">Lesson title<input id="vT" value="${l?esc(l.t):''}" placeholder="e.g. Handling price objections"></label>
    <label class="field" for="vD">Short description (optional)<input id="vD" value="${l?esc(l.d||''):''}" placeholder="What the agent will learn"></label>
    <label class="field" for="vS">Subject<select id="vS">${SUBJ().map(x=>`<option value="${esc(x.id)}" ${x.id===sub0?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
    <p class="small" style="margin:8px 0 6px;font-weight:600">Where is the video?</p>
    <div class="vchoice" role="radiogroup" aria-label="Video source">
      <button type="button" role="radio" data-vm="link"><span class="vdot" aria-hidden="true"></span><span class="vico" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg></span><span><b>Video link</b><small>YouTube, a playlist, Google Drive or any website.</small></span></button>
      <button type="button" role="radio" data-vm="file"><span class="vdot" aria-hidden="true"></span><span class="vico" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 15V4M7 9l5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/></svg></span><span><b>Video file</b><small>Upload from this computer.</small></span></button>
    </div>
    <div data-vp="link"><label class="field" for="vY">Video link<input id="vY" inputmode="url" placeholder="Paste a YouTube link, playlist or any https:// link" value="${l&&l.yt?'https://youtu.be/'+l.yt:l&&l.url?esc(l.url):''}"></label>
      <div id="vYp" class="ytprev"></div></div>
    <div data-vp="file"><label class="field" for="vF">Video file (MP4 or WebM)<input type="file" id="vF" accept="video/mp4,video/webm,video/quicktime"></label>
      <p class="small muted" style="margin:0">${l&&l.file?'Current file: '+esc(l.file.name)+'. ':''}For now a file plays only on this computer. To show a file to every agent, file storage has to be turned on first, so a video link is the better choice for now.</p></div>
    <label style="display:flex;gap:8px;align-items:center;font-size:14px;margin-top:10px"><input type="checkbox" id="vQ" ${hasQ0?'checked':''}> ${l?'Has a quiz':'Add a quiz'}</label>
    <div id="vQz" class="eqz" ${hasQ0?'':'hidden'}>
      <label class="field" for="vQq">Quiz question<input id="vQq" value="${esc((qz||[''])[0])}" placeholder="e.g. Who approves a co-broke split?"></label>
      <span class="small muted">Answers: tick the correct one.</span>
      ${[0,1,2].map(n=>`<div style="display:flex;gap:8px;align-items:center"><input type="radio" name="vQc" value="${n}" aria-label="Answer ${n+1} is correct" ${(qz?qz[2]:0)===n?'checked':''}><input id="vQo${n}" style="flex:1" value="${esc(((qz||[])[1]||[])[n]||'')}" placeholder="Answer ${n+1}"></div>`).join('')}
    </div>
    <p class="small" id="vErr" style="color:var(--bad);margin:8px 0 0" role="alert"></p>
    <div class="row">${l&&s?'<button class="btn" id="vRm" style="margin-right:auto">Remove video</button>':''}<button class="btn" data-close>Cancel</button><button class="btn primary" id="saveV">${l?'Save changes':'Add to track'}</button></div>`,()=>{
    const setMode=m=>{ mode=m; document.querySelectorAll('[data-vm]').forEach(b=>{ const on=b.dataset.vm===m; b.classList.toggle('on',on); b.setAttribute('aria-checked',on); });
      document.querySelectorAll('[data-vp]').forEach(p=>p.hidden=p.dataset.vp!==m); document.getElementById('vErr').textContent=''; };
    document.querySelectorAll('[data-vm]').forEach(b=>b.onclick=()=>setMode(b.dataset.vm)); setMode(mode);
    const prev=()=>{ const raw=document.getElementById('vY').value, id=ytId(raw), p=document.getElementById('vYp');
      p.innerHTML=id?`<img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="Video thumbnail"><span class="small chip good">YouTube video · plays in the app and progress is tracked</span>`
        :!raw.trim()?''
        :okUrl(raw)?`<span class="small chip info">${/[?&]list=/.test(raw)?'YouTube playlist':'Link to '+esc(linkHost(okUrl(raw)))} · opens in a new tab</span><span class="small muted">Agents tap "Open lesson", then "I've finished this lesson" when done. The app can't see how much they watched there.</span>`
        :'<span class="small" style="color:var(--warn)">Paste the full link, starting with https://</span>'; };
    document.getElementById('vY').oninput=prev; prev();
    let fileSecs=0;
    document.getElementById('vF').onchange=e=>{ file=e.target.files[0]||null; fileSecs=0;
      if(file&&/^video\//.test(file.type)){ const v=document.createElement('video'), u=URL.createObjectURL(file); v.preload='metadata'; v.onloadedmetadata=()=>{ if(v.duration>0&&isFinite(v.duration)) fileSecs=Math.round(v.duration); URL.revokeObjectURL(u); }; v.src=u; } };
    const vQ=document.getElementById('vQ'); vQ.onchange=()=>{ document.getElementById('vQz').hidden=!vQ.checked; };
    const rm=document.getElementById('vRm'); rm&&(rm.onclick=()=>{ delete l.yt; delete l.file; delete l.url; closeModal(); toast('Video removed from lesson '+(k+1)+'.'); render(); });
    document.getElementById('saveV').onclick=()=>{
      const err=document.getElementById('vErr'), t=document.getElementById('vT').value.trim();
      if(!t){ err.textContent='Give the lesson a title.'; return; }
      let m=l?l.min:10;
      // video: a link (one YouTube video plays inside the app; anything else opens in a new tab) or a file
      let vid=null;
      if(mode==='link'){ const raw=document.getElementById('vY').value, id=ytId(raw), u=okUrl(raw);
        if(id) vid={yt:id}; else if(u) vid={url:u}; else if(raw.trim()||!l){ err.textContent=raw.trim()?'Paste the full link, starting with https://':'Paste the video link.'; return; } }
      else { if(!file){ if(l&&l.file&&VFILES[l.file.key]) vid={file:l.file}; else if(l&&l.file) vid={file:l.file}; else { err.textContent='Choose a video file first.'; return; } }
        else { if(!/^video\//.test(file.type)){ err.textContent='That file is not a video.'; return; }
          const key='v'+Date.now().toString(36)+Math.random().toString(36).slice(2,6); VFILES[key]=URL.createObjectURL(file); vid={file:{name:file.name,key}}; } }
      // quiz
      const hasQ=vQ.checked; let q=null;
      if(hasQ){ const qq=document.getElementById('vQq').value.trim(), os=[0,1,2].map(n=>document.getElementById('vQo'+n).value.trim()), c=+((document.querySelector('input[name=vQc]:checked')||{}).value||0);
        if(!qq){ err.textContent='Write the quiz question, or untick "'+(l?'Has a quiz':'Add a quiz')+'".'; return; }
        if(os.some(o=>!o)){ err.textContent='Fill in all three answers.'; return; }
        q=[qq,os,c]; }
      const d=document.getElementById('vD').value.trim();
      if(l){
        if(t!==l.t&&!l.qk&&QUIZ_T[l.t]) l.qk=l.t;   // keep its built-in quiz question after a rename
        const same=vid&&((vid.yt&&vid.yt===l.yt)||(vid.file&&l.file&&vid.file.key===l.file.key));
        l.t=t; l.d=d; l.min=m; l.quiz=hasQ; l.sub=document.getElementById('vS').value;
        if(!same) delete l.secs;
        if(q&&!jeq(q,QUIZ_T[l.qk||l.t]||null)) l.q=q; else delete l.q;
        delete l.yt; delete l.file; delete l.url; if(vid) Object.assign(l,vid);
        if(vid&&vid.file&&fileSecs){ l.secs=fileSecs; l.min=Math.max(1,Math.round(fileSecs/60)); }
        closeModal(); toast('Lesson '+(k+1)+' saved.');
      } else {
        const nl={id:"L"+Date.now().toString(36),t,d,min:m,prog:0,quiz:hasQ,sub:document.getElementById('vS').value}; if(q) nl.q=q; if(vid&&vid.file&&fileSecs){ nl.secs=fileSecs; nl.min=Math.max(1,Math.round(fileSecs/60)); }
        S.lessons.push(Object.assign(nl,vid||{}));
        closeModal(); toast('Lesson added at the end of the track.');
      }
      render();
    };
  });
}
