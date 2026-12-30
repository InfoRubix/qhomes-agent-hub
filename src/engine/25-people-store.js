/* =====================================================================
   TWO DATA STORES
   All accounts are real Google accounts and share app/live, which starts empty (LIVE0).
   Anything that belongs to one person (lesson progress, business card,
   baju orders, REN number, bio) is kept in S.people[name], so every
   person sees only their own. ME is whoever is signed in.
   ===================================================================== */
let REAL=true;   // always real accounts now (the test accounts and dummy data were removed)
const LIVE0=()=>({
  S:{v:DATA_VERSION,real:true,seedDate:today(),lessons:[],current:0,quizPassed:{},listings:[],tasks:[],agents:[],approvals:[],challenges:[],subs:[],
     leadLog:[],events:[],att:{},checkHow:{},verifs:[],pointLog:[],people:{},cobs:[],org:{branches:[],teams:[]},rules:{turn:15,min:3,mon:60},awards:null},
  X:{quarter:Math.floor(new Date().getMonth()/3)+1,day:0,checked:{},awards:null,programs:[],next:[],rooms:[],bookings:[],card:null,cardOthers:[],baju:[],bajuOthers:[],nudged:{}}
});
function setObj(o,n){ Object.keys(o).forEach(k=>delete o[k]); Object.assign(o,n); }
const RULES=()=>S.rules||{turn:15,min:3,mon:60};
function P(name){ const ps=S.people||(S.people={}); return ps[name]||(ps[name]={lessons:{},current:null,card:null,baju:[]}); }
const myP=()=>P(ME.name);
function ensureLessonIds(){ S.lessons.forEach((l,i)=>{ if(!l.id) l.id='L'+(i+1)+'-'+Math.random().toString(36).slice(2,7); }); ensureSubjects(); }
const academyPct=()=>S.lessons.length?Math.round(doneCount()/S.lessons.length*100):0;
function lessonRec(name,l){ const p=S.people&&S.people[name]; return (p&&p.lessons&&p.lessons[l.id])||null; }
function lessonState(name,l,k,row){ // {cls,txt} for one cell of the progress table
  let r=lessonRec(name,l);
  if(!r&&!REAL&&row){ const n=Math.round((row[4]||0)/100*S.lessons.length); if(k<n) r={prog:100,quiz:true}; }   // test data: worked out from the old %
  if(!r||!r.prog) return {cls:'grey',txt:'Not started'};
  if(r.prog>=90&&(!l.quiz||r.quiz)) return {cls:'good',txt:'Done'+(r.d?' · '+fmtD(r.d):'')};
  if(r.prog>=90) return {cls:'warn',txt:'Quiz to do'};
  return {cls:'info',txt:r.prog+'% watched'};
}
function academyProgressCard(rows,title){ // rows: S.agents rows
  const L=S.lessons;
  if(!L.length) return '';
  const pct=a=>{ const v=a[0]===ME.name&&ROLE!=='hq'?academyPct():academyOf(a[0]); return v==null?(REAL?0:(a[4]||0)):v; };
  const last=a=>{ const p=S.people&&S.people[a[0]]; const ws=p?Object.values(p.lessons||{}).map(r=>r.w).filter(Boolean).sort():[]; return ws.length?relDay(ws.pop()):'—'; };
  return `<div class="card"><div class="hd"><h3>${title}</h3><span class="chip navy num">${rows.length} ${rows.length===1?'person':'people'}</span></div>
    ${rows.length?`<div class="tablewrap"><table><thead><tr><th>Agent</th><th>Progress</th>${SUBJ().filter(x=>subIdx(x.id).length).map(x=>`<th>${esc(x.name)}</th>`).join('')}<th>Last active</th></tr></thead><tbody>
    ${rows.map(a=>{ const v=pct(a); return `<tr><td><b>${esc(a[0])}</b><div class="small muted">${esc(a[2]||'')}</div></td><td style="min-width:110px"><div class="bar"><i style="width:${v}%"></i></div><span class="small muted num">${v}%</span></td>${SUBJ().filter(x=>subIdx(x.id).length).map(x=>{ const ix=subIdx(x.id), d=ix.filter(k=>lessonState(a[0],S.lessons[k],k,a).cls==='good').length, st=ix.some(k=>lessonState(a[0],S.lessons[k],k,a).cls!=='grey'); return `<td><span class="chip ${d===ix.length?'good':st?'info':'grey'} num" style="white-space:nowrap">${d} / ${ix.length}</span></td>`; }).join('')}<td class="small muted" style="white-space:nowrap">${last(a)}</td></tr>`;}).join('')}
    </tbody></table></div>`:'<p class="muted small" style="margin:0">Nobody here yet.</p>'}
    <p class="small muted" style="margin:10px 0 0">Saved automatically while agents watch. Each column shows lessons done in that subject. A lesson counts as done at 90% watched, plus its quiz if it has one.</p></div>`;
}
function academyOf(name){ // real accounts: worked out from that person's own lesson record
  const p=S.people&&S.people[name]; if(!p||!S.lessons.length) return null;
  const n=S.lessons.filter(l=>{const r=(p.lessons||{})[l.id]; return r&&r.prog>=90&&(!l.quiz||r.quiz);}).length;
  return Math.round(n/S.lessons.length*100);
}
const defaultCard=()=>({status:'draft',tpl:'navy',name:ME.name,ren:ME.ren||'',phone:ME.phone||'',email:REAL&&CURRENT_USER?CURRENT_USER.email:'aina.rahman@gmail.com',tag:''});
// Copy the signed-in person's own record into the fields the screens use (lesson %, quiz ticks, card...)
function loadPersonal(){
  ensureLessonIds();
  const p=ROLE==='agent'?myP():(S.people||{})[ME.name], L=(p&&p.lessons)||{};
  S.quizPassed={};
  S.lessons.forEach((l,k)=>{ const r=L[l.id]||{}; l.prog=r.prog||0; if(r.quiz) S.quizPassed[k]=true; });
  const ci=p&&p.current?S.lessons.findIndex(l=>l.id===p.current):-1;
  S.current=S.lessons.length?(ci>=0?ci:firstOpen()):0;
  S.challenges.forEach(c=>c.tasks.forEach(t=>{ t.done=S.pointLog.some(e=>e.a===ME.name&&e.c===c.id&&e.t===t.t);
    const s=S.subs.find(x=>x.agent===ME.name&&x.ch===c.name&&x.task===t.t); t.sub=s?s.state:null; }));
  if(p){ if(ROLE==='agent'&&!p.card) p.card=defaultCard(); X.card=p.card; X.baju=p.baju||(p.baju=[]); }
  else { X.card=defaultCard(); X.baju=[]; }
  if(REAL){ ME.ren=(p&&p.ren)||''; ME.phone=(p&&p.phone)||''; }
  ME.bio=(p&&p.bio)||'';
  ME.pic=(p&&p.pic)||'';
}
// ...and back again before saving
function storePersonal(){
  if(!S.people||ROLE==='hq') return;
  const p=myP(), L={};
  S.lessons.forEach((l,k)=>{ if(!(l.prog||S.quizPassed[k])) return;
    const o=(p.lessons||{})[l.id]||{}, r={prog:l.prog||0,quiz:!!S.quizPassed[k]}, done=r.prog>=90&&(!l.quiz||r.quiz);
    if(o.d||done) r.d=o.d||today();                                        // date the lesson was completed
    r.w=(o.prog!==r.prog||!!o.quiz!==r.quiz)?today():(o.w||today());       // last time the agent watched or did the quiz
    L[l.id]=r; });
  Object.keys(p.lessons||{}).forEach(id=>{ if(!S.lessons.some(l=>l.id===id)) L[id]=p.lessons[id]; });
  p.lessons=L; p.current=(S.lessons[S.current]||{}).id||null;
  const row=S.agents.find(a=>a[0]===ME.name);
  if(row){ row[4]=academyPct(); if(row[5]==='Onboarding'&&S.lessons.length&&row[4]>=100) row[5]='Active'; }
}
// Older test data (before per-person records) is converted once
function toModel3(){
  if(S.v>=3) return;
  const me=ME.name; S.people=S.people||{}; ensureLessonIds();
  const p=P(me);
  S.lessons.forEach((l,k)=>{ if(l.prog||(S.quizPassed||{})[k]) p.lessons[l.id]={prog:l.prog||0,quiz:!!(S.quizPassed||{})[k]}; });
  p.current=(S.lessons[S.current]||{}).id||null;
  if(X.card) p.card=X.card;
  (X.cardOthers||[]).forEach(o=>{ P(o.who).card={status:'pending',tpl:o.tpl,name:o.who,ren:'',phone:'',email:'',tag:''}; });
  p.baju=(X.baju||[]).slice(); (X.bajuOthers||[]).forEach(b=>{ const {who,...r}=b; P(who).baju.push(r); });
  X.cardOthers=[]; X.bajuOthers=[];
  S.cobs=(S.incoming||[]).map((r,i)=>{ const l=S.listings.find(x=>x.title===r.listing&&x.owner===me);
    return {id:i+1,from:r.from,ren:r.ren,lid:l?l.id:null,listing:r.listing,owner:me,split:r.split,note:r.note,state:r.state,d:today()}; });
  S.listings.forEach(l=>{ if(l.req&&l.owner!==me) S.cobs.push({id:9000+l.id,from:me,ren:ME.ren,lid:l.id,listing:l.title,owner:l.owner,share:50,note:'',state:l.req==='approved'?'approved':'requested',d:today()}); delete l.req; delete l.mine; });
  delete S.incoming;
  (X.bookings||[]).forEach((b,i)=>{ if(!b.date) b.date=addD(today(),b.day||0); if(b.id==null) b.id=i+1; delete b.mine; delete b.day; });
  S.rules=S.rules||{turn:15,min:3,mon:60};
  S.v=3;
}
// Real accounts: branches and teams come from the data HQ sets up
function applyOrg(){
  if(!REAL) return;
  const o=S.org||(S.org={branches:[],teams:[]});
  TEAMS.splice(0,TEAMS.length,...o.teams.map(t=>({...t}))); BRANCHES.splice(0,BRANCHES.length,...o.branches);
}
function setScopes(){ LEADER_TEAM=ME.team; MY_SCOPES.splice(0,MY_SCOPES.length,'All branches',ME.branch+' branch',ME.team); }
function setME(prof,email){
  const n=(prof.name||email).trim();
  Object.assign(ME,{name:n,first:n.split(/\s+/)[0],ren:'',phone:'',branch:prof.branch||'',team:prof.team||'',
    slug:n.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),initials:initials(n),bio:''});
  setScopes();
}
// A real agent or leader always has a row in S.agents; their first sign-in moves them from Invited to Onboarding
function ensureMyRow(){
  if(ROLE==='hq') return;
  let row=S.agents.find(a=>a[0]===ME.name);
  if(!row){ row=[ME.name,ME.branch,ME.team,ROLE==='leader'?'Team leader':'Agent',0,'Invited',today()]; S.agents.push(row); normAtt(); }
  if(row[5]==='Invited') row[5]=ROLE==='leader'?'Active':'Onboarding';
  ME.branch=row[1]; ME.team=row[2]; setScopes(); loadPersonal();
}
const myRow=()=>S.agents.find(a=>a[0]===ME.name);
const isSuspendedMe=()=>REAL&&ROLE!=='hq'&&(myRow()||[])[5]==='Suspended';

/* ---------- co-broke requests: one record per request, between two agents ---------- */
const myIncoming=()=>(S.cobs||[]).filter(r=>r.owner===ME.name);
const myRequestOn=l=>(S.cobs||[]).filter(r=>r.lid===l.id&&r.from===ME.name).pop();
const splitTxt=r=>r.split||`${100-r.share} / ${r.share} (you / them)`;   // shown to the listing owner
/* ---------- business card + baju waiting for a team leader ---------- */
function allBaju(){ const ps=S.people||{}; return Object.keys(ps).flatMap(n=>((ps[n]&&ps[n].baju)||[]).map(b=>({...b,who:n,ref:b,team:(S.agents.find(a=>a[0]===n)||[])[2]||''}))).filter(b=>b.st>=2).sort((a,b)=>a.st-b.st||b.id-a.id); }
function cmsBaju(){
  const rows=allBaju(), todo=rows.filter(b=>b.st<4);
  return `<div class="card"><div class="hd"><h3>Baju orders</h3><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="chip ${rows.filter(b=>b.st===2).length?'warn':'good'} num">${rows.filter(b=>b.st===2).length} new</span>${todo.length?'<button class="btn sm" id="bjCsv">Download list for the printer (CSV)</button>':''}</div></div>
    <p class="small muted" style="margin-top:0">Orders appear here after the team leader approves them and sends them to Media. Update the status as the shirts are printed; agents see it on their Card &amp; baju page.</p>
    ${rows.length?`<div class="tablewrap"><table><thead><tr><th>Agent</th><th>Size</th><th class="num">Qty</th><th>Name on back</th><th>Status</th><th class="act"><span class="sr-only">Actions</span></th></tr></thead><tbody>${rows.map(b=>`<tr><td><b>${esc(b.who)}</b><div class="small muted">${esc(b.team)}</div></td><td>${esc(b.size)}</td><td class="num">${b.qty}</td><td>${esc(b.name)}</td><td><span class="chip ${b.st===4?'good':b.st===3?'info':'warn'}">${BAJU_STEPS[b.st]}</span></td><td class="act">${b.st<4?`<button class="btn sm primary" data-bjst="${esc(b.who)}|${b.id}">${b.st===2?'Mark printing':'Mark ready to collect'}</button>`:''}</td></tr>`).join('')}</tbody></table></div>`:'<p class="muted" style="margin:0">No baju orders yet.</p>'}</div>`;
}
function teamReq(){
  const names=Q.agents({team:LEADER_TEAM}).map(a=>a.name).filter(n=>REAL||n!==ME.name||ROLE==='leader'), ps=S.people||{};
  if(!REAL&&!names.includes(ME.name)) names.push(ME.name);
  const cards=names.filter(n=>ps[n]&&ps[n].card&&ps[n].card.status==='pending').map(n=>({who:n,tpl:ps[n].card.tpl}));
  const baju=names.flatMap(n=>((ps[n]&&ps[n].baju)||[]).map(b=>({...b,who:n,ref:b})));
  return {cards,baju,waiting:cards.length+baju.filter(b=>b.st===0).length};
}
/* ---------- check-ins coming up for the signed-in agent ---------- */
function nextDow(dow){ let d=today(); while(dOf(d).getDay()!==dow) d=addD(d,1); return d; }
function nextCheckins(){
  if(!REAL) return X.next.map((e,i)=>({...e,dl:e.d,done:X.checked[i]||'',open:true,i}));
  const t0=today(), end=addD(t0,14), out=[{t:'Monday Full Time Circle',d:nextDow(1),time:'9:30 am',v:ME.branch?ME.branch+' office':'Branch office',k:'Monday'}];
  X.programs.filter(p=>p.d>=t0&&p.d<=end&&(p.k!=='Manager'||!p.team||p.team===ME.team)).forEach(p=>out.push({t:p.t,d:p.d,time:p.time||'',v:p.v,k:p.k,team:p.team}));
  out.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
  return out.map((e,i)=>{ const ei=S.events.findIndex(x=>x.d===e.d&&x.t===e.t), m=ei>=0?(S.att[ME.name]||'')[ei]:'';
    return {...e,dl:fmtD(e.d)+(e.d===t0?' (today)':''),done:m==='P'||m==='L'?((S.checkHow||{})[ME.name+'|'+ei]||'Checked in'):'',open:e.d===t0,i}; });
}

/* ---------- saving when several people use the app at once ----------
   Each save is a transaction. If someone else saved since this tab last
   loaded, the two versions are combined (merge3) instead of one
   overwriting the other: both sets of changes are kept. */
const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const jeq=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);
const mkey=e=>!e||typeof e!=='object'?undefined:Array.isArray(e)?(typeof e[0]==='string'?'r:'+e[0]:undefined):e.id!=null?'i:'+e.id:e.i!=null?'n:'+e.i:undefined;
function merge3(b,m,t){ // b = what both started from, m = mine, t = theirs
  if(jeq(m,t)) return m; if(jeq(b,m)) return t; if(jeq(b,t)) return m;
  if(isObj(m)&&isObj(t)){ const B=isObj(b)?b:{}, o={};
    new Set([...Object.keys(m),...Object.keys(t)]).forEach(k=>{
      if(k in m&&k in t) o[k]=merge3(B[k],m[k],t[k]);
      else if(k in m){ if(!(k in B)||!jeq(B[k],m[k])) o[k]=m[k]; }
      else if(!(k in B)||!jeq(B[k],t[k])) o[k]=t[k]; });
    return o; }
  if(Array.isArray(m)&&Array.isArray(t)) return mergeArr(Array.isArray(b)?b:[],m,t);
  if([b,m,t].every(x=>typeof x==='string')&&/^[PLAE-]*$/.test(b+m+t)){ // attendance marks: one letter per session
    let s=''; for(let i=0;i<Math.max(m.length,t.length);i++){ const mi=m[i], ti=t[i]; s+=mi!==undefined&&mi!==b[i]?mi:ti!==undefined?ti:mi; } return s; }
  return m;
}
function mergeArr(b,m,t){
  if([...b,...m,...t].every(e=>mkey(e)!==undefined)){ // records with an id (or a name): match them up
    const K=a=>new Map(a.map(e=>[mkey(e),e])), Bm=K(b), Mm=K(m), Tm=K(t), out=[];
    t.forEach(e=>{ const k=mkey(e);
      if(Mm.has(k)) out.push(merge3(Bm.get(k),Mm.get(k),e));
      else if(!Bm.has(k)||!jeq(Bm.get(k),e)) out.push(e); });     // I removed it and they didn't change it: stays removed
    m.forEach((e,i)=>{ const k=mkey(e); if(Tm.has(k)||Bm.has(k)) return;
      let at=0; for(let j=i-1;j>=0;j--){ const p=out.findIndex(x=>mkey(x)===mkey(m[j])); if(p>=0){ at=p+1; break; } }
      out.splice(at,0,e); });
    const ord=a=>a.map(mkey).filter(k=>Bm.has(k)&&Mm.has(k)&&Tm.has(k)).join('|');
    if(ord(m)!==ord(b)){ const mi=new Map(m.map((e,i)=>[mkey(e),i])), slots=[], items=[];   // I changed the order: my order wins
      out.forEach((e,i)=>{ if(mi.has(mkey(e))){ slots.push(i); items.push(e); } });
      items.sort((x,y)=>mi.get(mkey(x))-mi.get(mkey(y))); slots.forEach((p,j)=>{ out[p]=items[j]; }); }
    return out;
  }
  const cnt=a=>{ const c=new Map(); a.forEach(e=>{ const s=JSON.stringify(e); c.set(s,(c.get(s)||0)+1); }); return c; };
  const cb=cnt(b), cm=cnt(m), out=t.slice();
  cb.forEach((n,s)=>{ let r=n-(cm.get(s)||0); for(let i=out.length-1;i>=0&&r>0;i--) if(JSON.stringify(out[i])===s){ out.splice(i,1); r--; } });
  cm.forEach((n,s)=>{ let a=n-(cb.get(s)||0); m.forEach((e,i)=>{ if(a>0&&JSON.stringify(e)===s){ if(i<m.length/2) out.unshift(e); else out.push(e); a--; } }); });
  return out;
}

