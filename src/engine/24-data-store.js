/* =====================================================================
   CENTRAL DATA STORE
   Every dashboard number is calculated from the records in S below, through
   the Q.* query helpers. The data is loaded from Firestore app/live.
   Records:  S.agents   [name, branch, team, role, academy %, status, joined]
             S.listings  {id, owner, title, type, status, date, ...}
             S.leadLog   {i, a: agent, d: date, s: source, l: about}
             S.events    {d, t, k: Monday|QHomes|Manager|Friday, team?}
             S.att       {agent: one letter per event: P present, L late, A absent, E excused, - not expected}
             S.pointLog  {a: agent, d: date, p: points, t: task, c: challenge id}
             S.verifs    {id, a, t, c, p, st: pending|verified}
   ===================================================================== */
const DATA_VERSION=3;
const TEAMS=[], BRANCHES=[];   // filled from S.org (HQ → Teams)
let LEADER_TEAM='';
const teamBranch=t=>(TEAMS.find(x=>x.name===t)||{branch:''}).branch;
const PTYPES={'Terrace':'Residential','2-storey terrace':'Residential','Condominium':'Residential','Serviced residence':'Residential','Apartment':'Residential','Semi-D':'Residential','Bungalow':'Residential',
  'Shoplot':'Commercial','Office suite':'Commercial','Factory':'Industrial','Warehouse':'Industrial','Land':'Land','Agricultural land':'Land','Room':'Other','Other':'Other'};
const catOf=t=>PTYPES[t]||'Other';

/* ---------- dates ---------- */
const isoOf=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const dOf=s=>new Date(s+'T00:00:00');
const addD=(s,n)=>{const d=dOf(s); d.setDate(d.getDate()+n); return isoOf(d);};
const today=()=>isoOf(new Date());
const daysBetween=(a,b)=>Math.round((dOf(b)-dOf(a))/864e5);
const inR=(d,r)=>d>=r.from&&d<=r.to;
const relDay=d=>{const n=daysBetween(d,today()); return n===0?'Today':n===1?'Yesterday':n>1&&n<7?n+' days ago':fmtD(d);};
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

/* ---------- queries (swap these for database queries later) ---------- */
function A(a){const ac=a[0]===ME.name&&(!REAL||ROLE!=='hq')?academyPct():REAL?academyOf(a[0]):null; return {name:a[0],branch:a[1],team:a[2],role:a[3],academy:ac==null?(a[4]||0):ac,status:a[5],joined:a[6]};}
const isActive=a=>a.status==='Active'||a.status==='Onboarding';
const coversAgent=(c,ag)=>c.scope==='All branches'||c.scope===ag.branch+' branch'||c.scope===ag.team;
const ptsSum=a=>a.reduce((s,e)=>s+e.p,0);
const initials=n=>n.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
const Q={
  agents(sc={}){return S.agents.map(A).filter(a=>(!sc.branch||sc.branch==='all'||a.branch===sc.branch)&&(!sc.team||sc.team==='all'||a.team===sc.team)&&(!sc.agent||sc.agent==='all'||a.name===sc.agent)&&(!sc.noLeaders||a.role!=='Team leader'));},
  listings(names,r){return S.listings.filter(l=>names.has(l.owner)&&(!r||inR(l.date,r)));},
  leads(names,r){return S.leadLog.filter(l=>names.has(l.a)&&(!r||inR(l.d,r)));},
  points(names,r,cids){return S.pointLog.filter(e=>names.has(e.a)&&(!r||inR(e.d,r))&&(!cids||cids.includes(e.c)));},
  marks(names,r){const out=[]; S.events.forEach((e,i)=>{ if(r&&!inR(e.d,r)) return; names.forEach(n=>{const m=(S.att[n]||'')[i]; if(m&&m!=='-') out.push({e,m,a:n,i});}); }); return out;},
  liveChallenges(){return S.challenges.filter(c=>c.status==='Live');}
};
const scopeNames=sc=>new Set(Q.agents(sc).map(a=>a.name));
// attendance rate = (present + late) / (present + late + absent); excused sessions are left out
const attStats=recs=>{const c={P:0,L:0,A:0,E:0}; recs.forEach(x=>c[x.m]++); const base=c.P+c.L+c.A; return {...c,total:recs.length,rate:base?(c.P+c.L)/base:null};};
const livePts=name=>{const ids=Q.liveChallenges().map(c=>c.id); return ptsSum(S.pointLog.filter(e=>e.a===name&&ids.includes(e.c)));};
const doneTasks=(name,c)=>{const names=new Set(c.tasks.map(t=>t.t)); return new Set(S.pointLog.filter(e=>e.a===name&&e.c===c.id&&names.has(e.t)).map(e=>e.t)).size;};
function boardFor(branch){const live=Q.liveChallenges(); return S.agents.map(A).filter(a=>a.branch===branch&&isActive(a)&&live.some(c=>coversAgent(c,a))).map(a=>[a.name,a.team,livePts(a.name)]).sort((x,y)=>y[2]-x[2]||x[0].localeCompare(y[0]));}
function atRiskOf(members){
  return members.filter(isActive).map(a=>{
    const ms=[]; const s=S.att[a.name]||'';
    for(let i=S.events.length-1;i>=0&&ms.length<8;i--){ if(S.events[i].k==='Monday'){const m=s[i]; if(m&&m!=='-'&&m!=='E') ms.push(m);} }
    const ok=ms.filter(m=>m==='P'||m==='L').length;
    if(ms.length>=4&&ok/ms.length<RULES().mon/100) return [a.name,`Monday circle at ${Math.round(ok/ms.length*100)}% over the last ${ms.length} weeks, under the ${RULES().mon}% rule`];
    const days=daysBetween(a.joined,today());
    if(a.status==='Onboarding'&&a.academy<50&&days>21) return [a.name,`Academy at ${a.academy}% after ${days} days of onboarding`];
    return null;}).filter(Boolean);
}
const joinedTxt=c=>c.status==='Draft'?'Not started':`${new Set(S.pointLog.filter(e=>e.c===c.id).map(e=>e.a)).size} agents taking part`;

/* ---------- workflow writes (each one updates the shared records once) ---------- */
function completeTask(agent,c,task,d){
  if(!c||!task) return false;
  if(S.pointLog.some(e=>e.a===agent&&e.c===c.id&&e.t===task.t)) return false;
  S.pointLog.push({a:agent,d:d||today(),p:task.pts,t:task.t,c:c.id});
  if(agent===ME.name) task.done=true;
  return true;
}
function autoComplete(agent,kind,n){ // kind: listing | cobroke | lesson. Ticks matching "Automatic" tasks; returns points added
  const row=S.agents.find(a=>a[0]===agent); if(!row) return 0; const ag=A(row); let pts=0;
  Q.liveChallenges().filter(c=>coversAgent(c,ag)).forEach(c=>c.tasks.filter(t=>t.type==='auto').forEach(t=>{
    const trig=t.trig||(/co-broke/i.test(t.t)?'Co-broke approved':/lesson/i.test(t.t)?'Lesson completed':/listing/i.test(t.t)?'Listing published':'');
    let ok=false;
    if(kind==='listing'&&trig==='Listing published'){ const need=+((t.t.match(/(\d+) new listing/i)||[])[1]||1);
      ok=S.listings.filter(l=>l.owner===agent&&l.status!=='Pending approval'&&l.status!=='Rejected'&&l.date>=c.start&&l.date<=c.end).length>=need; }
    if(kind==='cobroke'&&trig==='Co-broke approved') ok=true;
    if(kind==='lesson'&&trig==='Lesson completed'){ const m=t.t.match(/lesson (\d+)/i); ok=!m||+m[1]===n; }
    if(ok&&completeTask(agent,c,t)) pts+=t.pts;
  }));
  return pts;
}
function verifyTask(v){
  if(!v||v.st!=='pending') return false;
  v.st='verified'; v.vd=today();
  const c=S.challenges.find(c=>c.id===v.c), t=(c&&c.tasks.find(t=>t.t===v.t))||{t:v.t,pts:v.p};
  completeTask(v.a,c||{id:v.c},t); return true;
}
function normAtt(){const n=S.events.length; S.agents.forEach(a=>{const s=S.att[a[0]]||''; if(s.length<n) S.att[a[0]]=s.padEnd(n,'-');});}
function recordSession(t,k,team,marks){ // marks: {agent name: 'P' | 'L' | 'A' | 'E'}
  const d=today(); let i=S.events.findIndex(e=>e.d===d&&e.t===t);
  if(i<0){ S.events.push(team?{d,t,k,team}:{d,t,k}); i=S.events.length-1; }
  normAtt();
  Object.entries(marks).forEach(([n,m])=>{const s=S.att[n]; if(s!=null) S.att[n]=s.slice(0,i)+m+s.slice(i+1);});
  return i;
}
function recordCheckin(t,k,how,team){ const i=recordSession(t,k,team||null,{[ME.name]:'P'});(S.checkHow=S.checkHow||{})[ME.name+'|'+i]=how; }
function approveItem(k){
  const x=S.approvals.splice(k,1)[0]; if(!x) return; let extra='';
  if(x.k==='Listing'){ const l=S.listings.find(l=>l.id===x.lid)||S.listings.find(l=>x.t.startsWith(l.title));
    if(l){ l.status='Active'; publishPage(l.owner); const p=autoComplete(l.owner,'listing'); if(p) extra=` +${p} challenge points for ${l.owner.split(' ')[0]}.`; } }
  if(x.k==='QHomeProp bio'&&x.bio!=null&&x.a){ P(x.a).bio=x.bio; if(x.a===ME.name) ME.bio=x.bio; publishPage(x.a); }
  toast(x.k+' approved.'+extra);
}
function declineItem(k){
  const x=S.approvals.splice(k,1)[0]; if(!x) return;
  if(x.k==='Listing'){ const l=S.listings.find(l=>l.id===x.lid)||S.listings.find(l=>x.t.startsWith(l.title)); if(l) l.status='Rejected'; }
  toast(x.k+' declined. '+x.by.split(' ')[0]+' will see the reason.');
}
function myHistory(){
  const out=[], s=S.att[ME.name]||'';
  for(let i=S.events.length-1;i>=0;i--){const m=s[i]; if(m&&m!=='-'){const e=S.events[i];
    out.push({d:e.d,t:e.t,k:e.k,m,how:(m==='P'||m==='L')?((S.checkHow||{})[ME.name+'|'+i]||(REAL?'Checked in':e.k==='Manager'||e.k==='Friday'?'Leader scan':i%4===0?'Selfie':'Venue QR')):''});}}
  return out;
}

