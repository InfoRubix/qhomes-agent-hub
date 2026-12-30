/* ---------- Roles: each role gets its own sidebar ---------- */
let ROLE='agent';
try{ ROLE=sessionStorage.getItem('qh_role')||'agent'; }catch(_){}
function setRole(r){ ROLE=r; try{sessionStorage.setItem('qh_role',r);}catch(_){} if(r==='hq') cmsTab='agents'; }
const HOME={agent:'dashboard',leader:'team',hq:'cms'};
const ROLE_NAV={
  agent:[{group:'My work',items:[['dashboard','Dashboard','home'],['academy','Video Academy','play'],['listings','Listings & co-broke','list'],['challenges','Challenges','qr'],['qhomeprop','My QHomeProp page','page']]},
         {group:'Events & office',items:[['attendance','Events & attendance','pin'],['takwim','Takwim','cal'],['rooms','Meeting rooms','door'],['requests','Card & baju','idcard']]}],
  leader:[{group:'My team',items:[['team','Team overview','team']]},
          {group:'Leader tools',items:[['takwim','Takwim','cal'],['rooms','Meeting rooms','door']]}],
  hq:[{group:'HQ admin',items:[['cms:overview','Overview','home'],['cms:agents','Agents','team'],['cms:teams','Branches & teams','pin'],['cms:academy','Academy','play'],['cms:challenges','Challenges','qr'],['cms:attendance','Attendance','pin'],['cms:qr','Venue QR','qr'],['cms:awards','Awards','idcard'],['cms:approvals','Approvals','list'],['cms:baju','Baju orders','idcard']]},
      {group:'Calendar & rooms',items:[['takwim','Takwim','cal'],['rooms','Meeting rooms','door']]}]
};
const ROLE_LABEL={agent:'Agent',leader:'Team leader',hq:'HQ admin'};
function allowed(r){ if(r==='suspended') return ROLE==='hq'; return ROLE_NAV[ROLE].some(g=>g.items.some(it=>it[0]===r||(r==='cms'&&it[0].startsWith('cms:')))); }
function WHO(){ const w=WHO0(); if(!REAL&&CURRENT_USER&&CURRENT_USER.name){ w.n=CURRENT_USER.name; w.i=CURRENT_USER.name.split(/\s+/).map(s=>s[0]).join('').slice(0,2).toUpperCase(); } return w; }
function WHO0(){
  if(REAL){ const u=CURRENT_USER||{}, n=ROLE==='hq'?(u.name||'QHomes HQ'):ME.name;
    return {i:initials(n),n,sub:ROLE==='hq'?'HQ admin · All branches':ROLE==='leader'?'Team leader · '+(LEADER_TEAM||'no team yet'):(ME.ren||'Agent')+(ME.branch?' · '+ME.branch:'')}; }
  return {i:ME.initials,n:ME.name,sub:ME.ren}; }
function navHtml(route){
  const pend=S.subs.filter(s=>s.state==='pending').length;
  const pillFor=id=>{let n=0;
    if(id==='listings') n=myIncoming().filter(r=>r.state==='requested').length;
    if(id==='cms:approvals') n=S.approvals.length;
    if(id==='cms:baju') n=allBaju().filter(b=>b.st===2).length;
    if(id==='cms:challenges') n=pend;
    if(id==='team') n=teamReq().waiting;
    return n?`<span class="pill">${n}</span>`:'';};
  return `<div class="rolechip"><span>Signed in as</span><b>${ROLE_LABEL[ROLE]}</b></div>`+ROLE_NAV[ROLE].map(g=>`<div class="navgroup"><div class="navlabel">${g.group}</div>${g.items.filter(it=>REAL||it[0]!=='cms:teams').map(([id,label,ic])=>{
    const isCms=id.startsWith('cms:'), tab=isCms?id.slice(4):'', on=isCms?(route==='cms'&&cmsTab===tab):route===id;
    return `<a class="nav ${on?'on':''}" href="#${isCms?'cms':id}" ${isCms?`data-cmsnav="${tab}"`:''}>${ICON[ic]}<span>${label}</span>${pillFor(id)}</a>`;}).join('')}</div>`).join('');
}
document.addEventListener('click',e=>{const a=e.target.closest('[data-cmsnav]'); if(!a) return; e.preventDefault(); cmsTab=a.dataset.cmsnav; cmsScope={...SCOPE0}; cmsAgF={status:'all',role:'all',sort:''}; cmsLeadR=null; if(location.hash!=='#cms') location.hash='#cms'; else {render(); window.scrollTo(0,0);}});

/* phone menu: the sidebar slides in from the left */
function setMenu(open){ document.body.classList.toggle('navopen',open); const b=document.querySelector('[data-menu]'); b&&b.setAttribute('aria-expanded',open); }
document.addEventListener('click',e=>{
  if(e.target.closest('[data-menu]')){ e.preventDefault(); setMenu(true); return; }
  if(e.target.closest('[data-menuclose]')||e.target.closest('.side .nav')||e.target.closest('.side [data-signout]')) setMenu(false);
});
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&document.body.classList.contains('navopen')) setMenu(false); });
window.addEventListener('resize',()=>{ if(innerWidth>760&&document.body.classList.contains('navopen')) setMenu(false); });

