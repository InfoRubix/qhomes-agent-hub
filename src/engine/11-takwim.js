/* ---------- Takwim ---------- */
let tkYear=null;
const tkCanAdd=()=>!REAL||ROLE==='hq'||(ROLE==='leader'&&!!LEADER_TEAM);
const tkCanDel=p=>REAL&&(ROLE==='hq'||(ROLE==='leader'&&p.k==='Manager'&&p.team===LEADER_TEAM));
const tkSees=p=>!REAL||ROLE==='hq'||p.k!=='Manager'||!p.team||p.team===(ROLE==='leader'?LEADER_TEAM:ME.team);
function vTakwim(){
  if(!REAL) tkYear=2027; else if(!tkYear) tkYear=+today().slice(0,4);
  const q=X.quarter, months=[0,1,2].map(i=>(q-1)*3+i), Y=String(tkYear);
  const cols=months.map(m=>{
    const ev=X.programs.filter(p=>p.d.startsWith(Y)&&+p.d.slice(5,7)-1===m&&tkSees(p)).sort((a,b)=>a.d<b.d?-1:1);
    return `<div class="card"><div class="hd"><h3>${MONTHS[m]} ${Y}</h3><span class="chip navy num">${ev.length}</span></div>
    <ul class="list-reset">${ev.map(p=>`<li class="tk"><div class="tkd num"><b>${+p.d.slice(8)}</b><span>${DOW[new Date(p.d+'T00:00:00').getDay()]}</span></div><div style="flex:1;min-width:0"><b style="font-weight:600">${esc(p.t)}</b><div class="small muted">${p.time?esc(p.time)+' · ':''}${esc(p.v)}${REAL&&p.k==='Manager'&&p.team&&ROLE==='hq'?' · '+esc(p.team):''}</div></div><span class="chip ${KCHIP[p.k]}">${KNAME[p.k]}</span>${tkCanDel(p)&&p.id!=null?`<button class="btn sm ghost" data-tkdel="${p.id}" aria-label="Delete ${esc(p.t)}">✕</button>`:''}</li>`).join('')||'<li class="small muted">No programs yet.</li>'}</ul></div>`;}).join('');
  return `<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">${REAL?`<div style="display:flex;gap:6px;align-items:center"><button class="btn sm" data-tky="-1" aria-label="Previous year">‹</button><b class="num">${Y}</b><button class="btn sm" data-tky="1" aria-label="Next year">›</button></div>`:''}<div class="tabs" style="flex:1;min-width:0">${[1,2,3,4].map(i=>`<button class="tab ${i===q?'on':''}" data-q="${i}">Q${i} · ${['Jan–Mar','Apr–Jun','Jul–Sep','Oct–Dec'][i-1]}</button>`).join('')}</div>
    <button class="btn" id="tkPrint">Save Q${q} as PDF</button>${tkCanAdd()?'<button class="btn gold" id="tkAdd">+ Add program</button>':''}</div>
    <div class="card" style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;padding:14px 18px"><b>Every week</b><span><span class="chip info">Monday</span> Full Time Circle · 9:30 am · branch office</span><span><span class="chip warn">Friday</span> Part Time Gathering · 8:30 pm · run by each manager</span></div>
    <div class="grid g3">${cols}</div>
    <p class="small muted" style="margin:0">QHomes Programs are set by HQ. Manager's Programs are added by each manager and show only to their team.</p>`;
}

