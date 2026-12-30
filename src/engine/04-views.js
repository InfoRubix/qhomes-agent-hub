/* ---------- Views ---------- */
/* (The dashboards for all three roles are built further down: see DASHBOARDS.) */

let acadFresh=true;   // true until the Academy is drawn after arriving from another page
function vAcademy(){
  const AL=S.lessons;
  ensureSubjects();
  const subs=SUBJ().filter(x=>subIdx(x.id).length);
  if(acadFresh){ acadFresh=false; acadSub=subs.length===1?subs[0].id:null; const c0=AL[S.current]; if(c0&&isDoneK(S.current)) S.current=firstOpenIn(c0.sub); }
  if(subs.length===1) acadSub=subs[0].id;
  if(AL.length&&(!acadSub||!subs.some(x=>x.id===acadSub))) return subjectGrid(subs);
  const IX=AL.length?subIdx(acadSub):[], sb=subOf(acadSub);
  if(IX.length&&!IX.includes(S.current)) S.current=firstOpenIn(acadSub);
  const i=S.current, cur=AL[i], pos=IX.indexOf(i), n=IX.length;
  if(!cur) return `<div class="card"><h3>No lessons yet</h3><p class="muted" style="margin:6px 0 0">${ROLE==="hq"?"Add the first lesson in HQ admin → Academy. Agents will see it here straight away.":"HQ has not added any onboarding lessons yet. They will appear here when HQ adds them."}</p></div>`;
  const watched = cur.prog>=90;
  const needQuiz = cur.quiz && !S.quizPassed[i];
  const src = lessonSrc(cur);
  const list = IX.map(k=>{ const l=AL[k];
    const isDone = l.prog>=90 && (!l.quiz||S.quizPassed[k]);
    const locked = lockedK(k);
    const cls = isDone?'done':(locked?'locked':(k===i?'current':''));
    return `<button class="lesson ${cls}" ${locked?'disabled aria-disabled="true"':''} data-lesson="${k}">
      <div class="n">${isDone?ICON.check:IX.indexOf(k)+1}</div>
      <div class="t"><b>${esc(l.t)}</b><span class="small ${locked?'':'muted'}">${[lenTxt(l),l.quiz?'quiz':''].filter(Boolean).join(' · ')}${locked?' · locked':''}${isDone&&ROLE!=='hq'&&(lessonRec(ME.name,l)||{}).d?' · done '+fmtD(lessonRec(ME.name,l).d):''}</span></div>
      ${locked?ICON.lock:isDone?'<span class="chip good">Done</span>':l.prog?`<span class="chip warn num">${l.prog}%</span>`:''}</button>`;}).join('');
  return `${subs.length>1?`<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><button class="btn sm" data-subback>← All subjects</button><b style="font-size:16px">${esc(sb.name)}</b></div>`:''}<div class="split">
    <div style="display:flex;flex-direction:column;gap:16px">
      ${src&&src.kind==='url'?`<div class="player" aria-label="Lesson link"><div style="text-align:center;padding:0 24px;max-width:460px">
          <b>This lesson is on ${esc(linkHost(src.url))}</b><div class="small" style="opacity:.85;margin:6px 0 14px">It opens in a new tab. Come back here when you have finished it.</div>
          <a class="btn gold" id="lnkOpen" href="${esc(src.url)}" target="_blank" rel="noopener noreferrer">Open lesson ↗</a></div>
        <div class="ttl"><div><div class="small" style="color:var(--gold)">Lesson ${pos+1} of ${n}</div><b>${esc(cur.t)}</b></div><span class="small num" id="vidPct">${cur.prog>=90?'Finished':'Not finished yet'}</span></div></div>`
      :src&&src.kind!=='missing'?`<div class="player vid" aria-label="Lesson video">
        <span class="wm">QHomes Realty</span>
        ${src.kind==='yt'?'<div id="ytFrame"></div>':`<video id="lessonVid" src="${src.url}" controls controlslist="nodownload noplaybackrate" disablepictureinpicture playsinline preload="metadata"></video>`}
      </div>
      <div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><span class="small muted">Lesson ${pos+1} of ${n}${src.kind==='yt'?' · YouTube':''}</span><span class="small num" id="vidPct">${cur.prog}% watched</span></div>`
      :`<div class="player" aria-label="Video player">
        <span class="wm">QHomes Realty</span>
        ${src?`<div style="text-align:center;padding:0 24px;max-width:420px"><b>Video not available on this device</b><div class="small" style="opacity:.8;margin-top:6px">This lesson's video file was added on another computer. Ask HQ to add it as a YouTube link.</div></div>`
            :REAL?`<div style="text-align:center;padding:0 24px;max-width:420px"><b>Video not added yet</b><div class="small" style="opacity:.8;margin-top:6px">HQ has not added the video for this lesson. Check back later.</div></div>`
          :`<button class="play" id="watchBtn" aria-label="Play">${'<svg width="28" height="28" viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z" fill="#071c4a"/></svg>'}</button>`}
        <div class="ttl"><div><div class="small" style="color:var(--gold)">Lesson ${pos+1} of ${n}</div><b>${esc(cur.t)}</b></div><span class="small num" id="vidPct">${cur.prog}% watched</span></div>
      </div>`}
      <div class="bar gold" id="vidBar"><i style="width:${cur.prog}%"></i></div>
      <div class="card">
        <h3>${esc(cur.t)}</h3><p class="muted" style="margin:6px 0 12px">${esc(cur.d||'')}</p>
        <p class="small muted" style="margin:0">${src&&src.kind==='url'?'Open the lesson, go through it, then tap "I\'ve finished this lesson".':'Skipping ahead is turned off. The lesson counts as watched at 90%.'} ${cur.quiz?'Then pass the short quiz to unlock the next one.':''}</p>
        ${src&&src.kind!=='url'&&src.kind!=='missing'?resumeNote(cur):''}
        <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap">
          ${!watched&&src&&src.kind==='url'&&ROLE!=='hq'?`<button class="btn primary" id="lnkDone" ${LINK_OPENED.has(cur.id)?'':'disabled title="Open the lesson first"'}>I've finished this lesson</button>${LINK_OPENED.has(cur.id)?'':'<span class="small muted" style="align-self:center">Open the lesson first.</span>'}`:''}
          ${!watched&&!src&&!REAL?`<button class="btn primary" id="watchBtn2">Watch next 25% (demo)</button>`:''}
          ${watched && needQuiz?`<span class="chip info">Watched. Quiz below</span>`:''}
          ${watched && !needQuiz?`<span class="chip good">Completed · progress saved</span>`:''}
          ${watched && !needQuiz && pos<n-1?`<button class="btn gold" id="nextBtn">Go to lesson ${pos+2}</button>`:''}
          ${watched && !needQuiz && pos===n-1&&IX.every(isDoneK)?`<span class="chip good">Subject complete</span>`:''}${watched && !needQuiz && pos===n-1&&subs.length>1?`<button class="btn" data-subback>Back to all subjects</button>`:''}
        </div>
      </div>
      ${watched && needQuiz ? quizCard(i) : ''}
    </div>
    <div class="card"><div class="hd"><h3>${esc(sb?sb.name:'Lessons')}</h3><span class="chip navy num">${IX.filter(isDoneK).length} / ${n}</span></div>${list}
      ${sb&&sb.desc?`<p class="small muted" style="margin:14px 0 0">${esc(sb.desc)}</p>`:''}</div>
  </div>`;
}
