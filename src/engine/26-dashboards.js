/* =====================================================================
   DASHBOARDS
   ===================================================================== */
Object.assign(ICON,{
  bell:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 21a2 2 0 0 0 4 0"/></svg>',
  checkc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  chat:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z"/></svg>',
  star:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
  trophy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6"/></svg>',
  calcheck:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/></svg>',
  grad:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c2 2 10 2 12 0v-5"/></svg>',
  userok:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="8" r="4"/><path d="M3 21c.8-4 3.6-6 7-6 1.3 0 2.5.3 3.5.8M16 19l2 2 4-4"/></svg>',
  userx:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="8" r="4"/><path d="M3 21c.8-4 3.6-6 7-6 1.3 0 2.5.3 3.5.8M17 17l4 4M21 17l-4 4"/></svg>',
  shield:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
  flag:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
  badge:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="8" r="5"/><path d="M8.5 12.5L7 21l5-3 5 3-1.5-8.5"/></svg>'
});
// Status colours, the same everywhere: green good, orange pending/late, red rejected/absent/suspended, blue info, grey inactive
const HC={good:'#1f8a5b',warn:'#b7791f',bad:'#c2413a',info:'#2b5bd7',navy:'#0b2a6b',gold:'#e9b52e',grey:'#9aa4ba',teal:'#2a9d8f'};
const LSTAT=[['Active','Active',HC.good],['Pending approval','Pending',HC.warn],['Booked','Booked',HC.gold],['Sold','Sold',HC.info],['Rejected','Rejected',HC.bad]];
const ATT={P:['Present','good',HC.good],L:['Late','warn',HC.warn],A:['Absent','bad',HC.bad],E:['Excused','grey',HC.grey]};
const CATS=[['Residential',HC.navy],['Commercial',HC.info],['Industrial',HC.gold],['Land',HC.teal],['Other',HC.grey]];
const METRIC={listings:['Listings',HC.navy],leads:['Leads',HC.info],points:['Challenge points',HC.gold]};
if(window.Chart){ const D=Chart.defaults; D.font.family='Figtree, "Segoe UI", Arial, sans-serif'; D.color='#5b6782'; D.animation=false; D.maintainAspectRatio=false;
  D.plugins.legend.position='bottom'; D.plugins.legend.labels.usePointStyle=true; D.plugins.legend.labels.boxWidth=8; D.plugins.tooltip.backgroundColor='#071c4a'; D.plugins.tooltip.padding=10; }

/* ---------- filter state (kept in memory, not saved) ---------- */
const DASH={range:'year',from:'',to:'',err:'',branch:'all',team:'all',agent:'all',tp:'listings',ia:'listings',ht:'listings',lg:'month'};
const RANGES=[['today','Today'],['week','This week'],['month','This month'],['year','This year'],['custom','Custom range']];
function rangeOf(k,from,to){
  const t=today(), d=dOf(t);
  if(k==='today') return {from:t,to:t,label:'Today'};
  if(k==='week') return {from:addD(t,-((d.getDay()+6)%7)),to:t,label:'This week'};
  if(k==='month') return {from:t.slice(0,8)+'01',to:t,label:'This month'};
  if(k==='year') return {from:t.slice(0,4)+'-01-01',to:t,label:'This year'};
  return {from,to,label:fmtD(from)+' to '+fmtD(to)};
}
const curRange=()=>DASH.range==='custom'&&DASH.from&&DASH.to?rangeOf('custom',DASH.from,DASH.to):rangeOf(DASH.range==='custom'?'month':DASH.range);
const prevOf=r=>{const n=daysBetween(r.from,r.to)+1; return {from:addD(r.from,-n),to:addD(r.from,-1)};};
const rk=r=>({from:r.from,to:r.to,label:r.label});
const perTxt=r=>({Today:'today','This week':'this week','This month':'this month','This year':'this year'})[r.label]||'in this period';
const pctTxt=x=>x==null?'—':Math.round(x*100)+'%';
function buckets(r,gran){
  const n=daysBetween(r.from,r.to)+1, out=[]; gran=gran||(n<=31?'day':n<=120?'week':'month');
  const lbl=s=>+s.slice(8)+' '+MON[+s.slice(5,7)-1];
  if(gran==='day') for(let d=r.from;d<=r.to;d=addD(d,1)) out.push({from:d,to:d,label:lbl(d)});
  else if(gran==='week'){ let s=addD(r.from,-((dOf(r.from).getDay()+6)%7)); for(;s<=r.to;s=addD(s,7)){const e=addD(s,6); out.push({from:s<r.from?r.from:s,to:e>r.to?r.to:e,label:'Wk '+lbl(s)});} }
  else { let y=+r.from.slice(0,4), m=+r.from.slice(5,7); const multi=r.from.slice(0,4)!==r.to.slice(0,4);
    for(;;){ const s=`${y}-${String(m).padStart(2,'0')}-01`; if(s>r.to) break; const e=isoOf(new Date(y,m,0));
      out.push({from:s<r.from?r.from:s,to:e>r.to?r.to:e,label:MON[m-1]+(multi?' '+String(y).slice(2):'')}); if(++m>12){m=1;y++;} } }
  out.gran=gran; return out;
}
const series=(b,dates)=>b.map(x=>dates.filter(d=>d>=x.from&&d<=x.to).length);
function metricItems(names,r,m){ if(m==='listings') return Q.listings(names,r).map(l=>({d:l.date,v:1})); if(m==='leads') return Q.leads(names,r).map(l=>({d:l.d,v:1})); return Q.points(names,r).map(e=>({d:e.d,v:e.p})); }
const seriesV=(b,items)=>b.map(x=>items.filter(i=>i.d>=x.from&&i.d<=x.to).reduce((s,i)=>s+i.v,0));
const metricTotal=(names,r,m)=>metricItems(names,r,m).reduce((s,i)=>s+i.v,0);

/* ---------- building blocks ---------- */
let KGO=[], CQ=[], CHARTS=[], NGO=[];
function goTo(g){ if(!g) return; g.fn&&g.fn(); if(location.hash==='#'+g.route){ render(); window.scrollTo(0,0); } else location.hash=g.route; }
const goLink=(g,label,cls)=>`<a class="${cls||'small'}" href="#${g.route}" data-kgo="${KGO.push(g)-1}">${label}</a>`;
function kpi(o){
  const i=KGO.push(o.go)-1;
  return `<a class="kpi card" href="#${o.go.route}" data-kgo="${i}">
    <div class="kh"><span class="ki ${o.tone||''}" aria-hidden="true">${ICON[o.icon]||''}</span><span class="kt">${o.title}</span>${o.now?'<span class="know" title="Current state, not changed by the date filter">Now</span>':''}</div>
    <div class="kv num">${o.value}</div><div class="ks">${o.sub||''}</div>${o.delta||''}</a>`;
}
function delta(cur,prev,isRate){
  if(isRate){ if(prev==null) return '<span class="dl muted">No records in the previous period</span>';
    const pp=Math.round((cur-prev)*100); return pp===0?'<span class="dl muted">Same as the previous period</span>':`<span class="dl ${pp>0?'up':'down'}">${pp>0?'▲':'▼'} ${Math.abs(pp)} pts vs previous period</span>`; }
  if(prev===0) return cur===0?'<span class="dl muted">None in the previous period either</span>':'<span class="dl up">▲ Up from 0 in the previous period</span>';
  const p=Math.round((cur-prev)/prev*100);
  return p===0?'<span class="dl muted">Same as the previous period</span>':`<span class="dl ${p>0?'up':'down'}">${p>0?'▲':'▼'} ${Math.abs(p)}% vs previous period (${prev})</span>`;
}
const panel=(title,sub,body,extra,cls)=>`<section class="card dpanel ${cls||''}"><div class="hd"><div style="min-width:0"><h3>${title}</h3>${sub?`<div class="small muted">${sub}</div>`:''}</div>${extra||''}</div>${body}</section>`;
const emptyBox=msg=>`<div class="empty"><b>No data</b><span>${msg}</span></div>`;
function chartBox(id,cfg,h,label){
  if(!window.Chart) return `<div class="empty err"><b>Chart couldn't load</b><span>The chart library didn't load. Check the internet connection and refresh the page.</span></div>`;
  CQ.push({id,cfg}); return `<div class="chartbox" style="height:${h||260}px"><canvas id="${id}" role="img" aria-label="${esc(label)}"></canvas></div>`;
}
function mountCharts(){ const q=CQ; CQ=[]; q.forEach(({id,cfg})=>{const el=document.getElementById(id); if(el) try{CHARTS.push(new Chart(el,cfg));}catch(e){console.error(e); el.parentNode.outerHTML='<div class="empty err"><b>Chart error</b><span>This chart could not be drawn.</span></div>';}}); }
function destroyCharts(){ CHARTS.forEach(c=>{try{c.destroy();}catch(_){}}); CHARTS=[]; }
const seg=(key,opts)=>`<div class="seg" role="group">${opts.map(([v,l])=>`<button type="button" class="${DASH[key]===v?'on':''}" data-seg="${key}:${v}" aria-pressed="${DASH[key]===v}">${l}</button>`).join('')}</div>`;
const metricSeg=key=>seg(key,Object.entries(METRIC).map(([k,v])=>[k,k==='points'?'Points':v[0]]));
const valLabels={id:'vl',afterDatasetsDraw(ch){const {ctx}=ch; ctx.save(); ctx.font='600 11px Figtree, Arial'; ctx.fillStyle='#121a2e'; ctx.textBaseline='middle';
  ch.data.datasets.forEach((ds,di)=>{const meta=ch.getDatasetMeta(di); if(meta.hidden) return; meta.data.forEach((el,i)=>ctx.fillText(ds.data[i],el.x+6,el.y));}); ctx.restore();}};
function barCfg(labels,datasets,o={}){
  const h=!!o.horizontal, val={beginAtZero:true,ticks:{precision:0,...(o.pct?{callback:v=>v+'%'}:{})},grid:{color:'#eef1f7'},border:{display:false},stacked:!!o.stacked,...(o.max?{max:o.max}:{})};
  const cat={grid:{display:false},stacked:!!o.stacked,ticks:{autoSkip:!h}};
  return {type:'bar',data:{labels,datasets:datasets.map(d=>({borderRadius:5,maxBarThickness:h?22:34,...d}))},plugins:h&&!o.stacked?[valLabels]:[],
    options:{indexAxis:h?'y':'x',layout:{padding:{right:h?30:0}},plugins:{legend:{display:datasets.length>1},tooltip:o.pct?{callbacks:{label:c=>` ${c.dataset.label}: ${h?c.parsed.x:c.parsed.y}%`}}:{}},
      scales:h?{x:val,y:cat}:{x:cat,y:val}}};
}
function lineCfg(labels,datasets){
  return {type:'line',data:{labels,datasets:datasets.map(d=>({tension:.3,cubicInterpolationMode:'monotone',pointRadius:labels.length>40?0:3,pointHoverRadius:5,borderWidth:2,fill:false,...d}))},
    options:{interaction:{mode:'index',intersect:false},plugins:{legend:{display:datasets.length>1}},scales:{x:{grid:{display:false}},y:{beginAtZero:true,ticks:{precision:0},grid:{color:'#eef1f7'},border:{display:false}}}}};
}
function donut(id,items,label,center){
  const total=items.reduce((s,x)=>s+x[1],0); if(typeof center==='string') center=[total,center];
  if(!total) return emptyBox('Nothing to show for this period and filter.');
  const ctr={id:'ctr',afterDraw(ch){const {ctx,chartArea:a}=ch; if(!a) return; const x=(a.left+a.right)/2,y=(a.top+a.bottom)/2; ctx.save(); ctx.textAlign='center';
    ctx.fillStyle='#121a2e'; ctx.font='700 22px Montserrat, Arial'; ctx.fillText(center?center[0]:total,x,y+3); ctx.fillStyle='#5b6782'; ctx.font='12px Figtree, Arial'; ctx.fillText(center?center[1]:'total',x,y+21); ctx.restore();}};
  const box=chartBox(id,{type:'doughnut',plugins:[ctr],data:{labels:items.map(x=>x[0]),datasets:[{data:items.map(x=>x[1]),backgroundColor:items.map(x=>x[2]),borderWidth:2,borderColor:'#fff'}]},
    options:{cutout:'66%',plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>` ${c.label}: ${c.parsed} (${Math.round(c.parsed/total*100)}%)`}}}}},210,label);
  return `<div class="donut">${box}<ul class="list-reset dleg">${items.map(x=>`<li><i style="background:${x[2]}"></i><span>${x[0]}</span><b class="num">${x[1]}</b><span class="muted num">${Math.round(x[1]/total*100)}%</span></li>`).join('')}
    <li class="dtot"><i></i><span>Total</span><b class="num">${total}</b><span class="muted num">100%</span></li></ul></div>`;
}
function progRow(name,done,total,extra){
  if(!total) return `<div class="pgrow"><div class="pgh"><b>${esc(name)}</b><span class="muted">No tasks to count</span></div></div>`;
  const pc=Math.round(done/total*100);
  return `<div class="pgrow"><div class="pgh"><b>${esc(name)}</b><span class="num">${done} of ${total} tasks · <b>${pc}%</b></span></div>
    <div class="bar good" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pc}" aria-label="${esc(name)} ${pc}% complete"><i style="width:${pc}%"></i></div>${extra?`<div class="small muted" style="margin-top:4px">${extra}</div>`:''}</div>`;
}
const rankRow=(r,k,hi,unit,tag)=>`<div class="rank ${r[0]===hi?'me-row':''}"><span class="pos num">${k+1}</span><div class="avatar" style="width:30px;height:30px;font-size:12px">${initials(r[0])}</div>
  <div style="flex:1;min-width:0"><b style="font-weight:600">${esc(r[0])}</b>${r[0]===hi?` <span class="chip gold">${tag}</span>`:''}<div class="small muted">${esc(r[1])}</div></div><span class="pts num">${r[2]} <span class="small muted" style="font-weight:500">${unit}</span></span></div>`;
function leaderboard(rows,hi,n,unit,tag){
  if(!rows.length) return emptyBox('No one to rank yet.');
  const i=rows.findIndex(r=>r[0]===hi);
  return `<div class="lb">${rows.slice(0,n).map((r,k)=>rankRow(r,k,hi,unit,tag)).join('')}${i>=n?`<div class="lbgap">⋯</div>${rankRow(rows[i],i,hi,unit,tag)}`:''}</div>`;
}
function heatmap(recs,r){
  const byDay={}; recs.forEach(x=>{(byDay[x.e.d]=byDay[x.e.d]||[]).push(x);});
  const start=addD(r.from,-((dOf(r.from).getDay()+6)%7)), cells=[];
  for(let d=start;d<=r.to;d=addD(d,1)){
    if(d<r.from){cells.push('<span class="hc out"></span>'); continue;}
    const x=byDay[d];
    if(!x){cells.push(`<span class="hc" title="${fmtD(d)}: no session"></span>`); continue;}
    const m=['A','L','E','P'].find(k=>x.some(y=>y.m===k)), tip=`${fmtD(d)} · ${x.map(y=>y.e.t+': '+ATT[y.m][0]).join(' · ')}`;
    cells.push(`<button type="button" class="hc on" style="background:${ATT[m][2]}" data-hm="${esc(tip)}" title="${esc(tip)}" aria-label="${esc(tip)}">${m}</button>`);
  }
  return `<div class="hmwrap"><div class="hmdays" aria-hidden="true"><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span><span>Sun</span></div>
    <div class="hm" style="grid-template-columns:repeat(${Math.ceil(cells.length/7)},var(--hc))">${cells.join('')}</div></div>
    <div class="hmleg">${Object.entries(ATT).map(([k,s])=>`<span><i style="background:${s[2]}"></i>${k} = ${s[0]}</span>`).join('')}<span><i class="nos"></i>No session</span></div>
    <p class="small muted hmtip" id="hmTip" aria-live="polite">Tap or hover over a coloured day to see the session.</p>`;
}
const sel=(id,label,opts,cur,allLbl)=>`<label class="fsel" for="${id}"><span>${label}</span><select id="${id}">${opts.map(o=>`<option value="${esc(o)}" ${o===cur?'selected':''}>${o==='all'?allLbl:esc(o)}</option>`).join('')}</select></label>`;

/* ---------- notifications (bell) ---------- */
function notifications(){
  const n=[], add=(t,g)=>n.push({t,g});
  if(ROLE==='agent'){
    const req=myIncoming().filter(r=>r.state==='requested').length; if(req) add(`${req} co-broke request${req>1?'s are':' is'} waiting for your reply`,{route:'listings',fn:()=>setListF({tab:'req'})});
    (S.cobs||[]).filter(r=>r.from===ME.name&&r.state==='countered').forEach(r=>add(`${esc(r.owner)} sent a counter offer on ${esc(r.listing)}`,{route:'listings',fn:()=>setListF({tab:'cob'})}));
    const pen=S.listings.filter(l=>l.owner===ME.name&&l.status==='Pending approval').length; if(pen) add(`${pen} of your listing${pen>1?'s are':' is'} waiting for HQ approval`,{route:'listings',fn:()=>setListF({tab:'mine',status:'Pending approval'})});
    S.challenges.flatMap(c=>c.tasks).filter(t=>t.sub==='rejected'&&!t.done).forEach(t=>add(`HQ rejected your proof for "${esc(t.t)}". Resubmit it.`,{route:'challenges'}));
    const nx=nextCheckins().find(e=>!e.done&&e.open)||(!REAL&&nextCheckins().find(e=>!e.done)); if(nx) add(`Check in for ${esc(nx.t)}, ${esc(nx.dl)}`,{route:'attendance'});
  } else if(ROLE==='leader'){
    const team=new Set(Q.agents({team:LEADER_TEAM}).map(a=>a.name));
    const v=S.verifs.filter(v=>v.st==='pending'&&team.has(v.a)).length; if(v) add(`${v} task${v>1?'s are':' is'} waiting for your verification`,{route:'team',fn:()=>{teamF={...TEAMF0,focus:'verify'};}});
    const tq=teamReq(), cards=tq.cards.length, baju=tq.baju.filter(b=>b.st===0).length;
    if(cards+baju) add(`${cards+baju} business card or baju request${cards+baju>1?'s':''} to approve`,{route:'team'});
    const risk=atRiskOf(Q.agents({team:LEADER_TEAM,noLeaders:true})).filter(r=>!(X.nudged||{})[r[0]]).length; if(risk) add(`${risk} agent${risk>1?'s are':' is'} at risk this week`,{route:'team'});
  } else {
    if(S.approvals.length) add(`${S.approvals.length} item${S.approvals.length>1?'s':''} waiting for approval`,{route:'cms',fn:()=>{cmsTab='approvals'; cmsScope={...SCOPE0};}});
    const pr=S.subs.filter(s=>s.state==='pending').length; if(pr) add(`${pr} challenge proof${pr>1?'s':''} to review`,{route:'cms',fn:()=>{cmsTab='challenges';}});
    const inv=S.agents.filter(a=>a[5]==='Invited').length; if(inv) add(`${inv} invited agent${inv>1?'s have':' has'}n't signed in yet`,{route:'cms',fn:()=>{cmsTab='agents'; cmsScope={...SCOPE0}; cmsAgF={status:'inactive',role:'all',sort:''};}});
  }
  return n;
}
function openNotes(){
  const n=notifications(); NGO=n.map(x=>x.g);
  openModal(`<h3>Notifications</h3>${n.length?`<ul class="list-reset">${n.map((x,i)=>`<li class="task"><span class="tname">${x.t}</span><button class="btn sm" data-ngo="${i}">Open</button></li>`).join('')}</ul>`:'<p class="muted" style="margin:0">You\'re all caught up.</p>'}
    <div class="row"><button class="btn" data-close>Close</button></div>`,()=>modal.querySelectorAll('[data-ngo]').forEach(b=>b.onclick=()=>{closeModal(); goTo(NGO[+b.dataset.ngo]);}));
}

/* ---------- header ---------- */
function dashHeader(first,roleLbl,filters,note,extra){
  const h=new Date().getHours(), greet=h<12?'Good morning':h<18?'Good afternoon':'Good evening', notes=notifications();
  const dateStr=new Date().toLocaleDateString('en-MY',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  return `<div class="card dhead">
    <div class="dwel"><h2>${greet}, ${esc(first)}</h2><div class="small dsub"><span class="chip gold">${roleLbl}</span> ${dateStr}</div></div>
    <div class="dctl">
      <button type="button" class="bell" id="dBell" aria-label="Notifications: ${notes.length} new">${ICON.bell}${notes.length?`<span class="bdg num">${notes.length}</span>`:''}</button>
      <label class="fsel" for="fRange"><span>Period</span><select id="fRange">${RANGES.map(([k,l])=>`<option value="${k}" ${k===DASH.range?'selected':''}>${l}</option>`).join('')}</select></label>
      ${filters||''}
    </div>
    ${DASH.range==='custom'?`<div class="dcustom"><label class="fsel" for="fFrom"><span>From</span><input type="date" id="fFrom" value="${DASH.from}" max="${today()}"></label>
      <label class="fsel" for="fTo"><span>To</span><input type="date" id="fTo" value="${DASH.to}" max="${today()}"></label><button type="button" class="btn sm gold" id="fApply">Apply</button>
      <span class="small ferr" role="alert">${esc(DASH.err||'')}</span></div>`:''}
    <p class="fnote">${note}</p>${extra||''}
  </div>`;
}
const monthCard=()=>`<div class="dmonth"><span class="ki info" aria-hidden="true">${ICON.bell}</span><span class="small">Month-end sales reminder pops up from the 28th of each month.</span><button type="button" class="btn sm" id="mPrev">Preview</button></div>`;

/* ---------- AGENT ---------- */
function dashAgent(){
  const r=curRange(), p=prevOf(r), per=perTxt(r), me=new Set([ME.name]), meA=A(S.agents.find(a=>a[0]===ME.name));
  const mine=S.listings.filter(l=>l.owner===ME.name), act=mine.filter(l=>l.status==='Active'), pen=mine.filter(l=>l.status==='Pending approval');
  const L=Q.listings(me,r), Lp=Q.listings(me,p), ld=Q.leads(me,r), ldp=Q.leads(me,p);
  const pts=ptsSum(Q.points(me,r)), ptsp=ptsSum(Q.points(me,p));
  const bd=boardFor(ME.branch), pos=bd.findIndex(x=>x[0]===ME.name)+1;
  const marks=Q.marks(me,r), at=attStats(marks), atp=attStats(Q.marks(me,p));
  const done=doneCount(), tot=S.lessons.length;
  const cards=[
    kpi({icon:'list',title:'Total listings',value:L.length,sub:`Added ${per}`,delta:delta(L.length,Lp.length),go:{route:'listings',fn:()=>setListF({tab:'mine',range:r})}}),
    kpi({icon:'checkc',tone:'good',title:'Active listings',now:1,value:act.length,sub:`${act.filter(l=>l.cob).length} open for co-broke`,go:{route:'listings',fn:()=>setListF({tab:'mine',status:'Active'})}}),
    kpi({icon:'clock',tone:'warn',title:'Pending approvals',now:1,value:pen.length,sub:pen.length?'Listings waiting for HQ':'Nothing waiting for HQ',go:{route:'listings',fn:()=>setListF({tab:'mine',status:'Pending approval'})}}),
    kpi({icon:'chat',tone:'info',title:'Total leads',value:ld.length,sub:ld.length?`${ld.filter(l=>l.s==='WhatsApp').length} via WhatsApp`:`No leads ${per}`,delta:delta(ld.length,ldp.length),go:{route:'qhomeprop',fn:()=>{leadF=rk(r); qpTab='leads';}}}),
    kpi({icon:'star',tone:'gold',title:'Challenge points',value:pts,sub:`Earned ${per}`,delta:delta(pts,ptsp),go:{route:'challenges'}}),
    kpi({icon:'trophy',tone:'gold',title:'Current ranking',now:1,value:pos?'#'+pos:'—',sub:pos?`of ${bd.length} in ${ME.branch} branch · live challenge`:'Not in a live challenge',go:{route:'challenges'}}),
    kpi({icon:'calcheck',tone:'good',title:'Attendance rate',value:pctTxt(at.rate),sub:at.total?`${at.P+at.L} of ${at.P+at.L+at.A} sessions attended${at.E?` · ${at.E} excused`:''}`:`No sessions ${per}`,delta:at.rate==null?'':delta(at.rate,atp.rate,true),go:{route:'attendance'}}),
    kpi({icon:'grad',title:'Academy progress',now:1,value:tot?Math.round(done/tot*100)+'%':'—',sub:tot?`${done} of ${tot} lessons done`:'HQ hasn\'t added lessons yet',go:{route:'academy'}})
  ];
  const b=buckets(r), lives=Q.liveChallenges().filter(c=>coversAgent(c,meA));
  const charts=[
    panel('Monthly listing performance',`Listings you added, by ${b.gran} · ${r.label}`,
      L.length?chartBox('cA1',barCfg(b.map(x=>x.label),[{label:'Listings added',data:series(b,L.map(l=>l.date)),backgroundColor:HC.navy}]),190,`Bar chart: listings you added per ${b.gran}`):emptyBox(`You didn't add any listings ${per}.`),
      goLink({route:'listings',fn:()=>setListF({tab:'mine',range:r})},'My listings')),
    panel('Attendance performance',`Your sessions ${per} · ${at.total?`${pctTxt(at.rate)} attended`:'no sessions'}`,marks.length?heatmap(marks,r):emptyBox(`No attendance sessions ${per}.`),goLink({route:'attendance'},'Events & attendance')),
    panel('Challenge progress','Live challenges · tasks you have completed',
      lives.length?lives.map(c=>progRow(c.name,doneTasks(ME.name,c),c.tasks.length,`${ptsSum(S.pointLog.filter(e=>e.a===ME.name&&e.c===c.id))} points earned · ends ${fmtD(c.end)}`)).join(''):emptyBox('There is no live challenge for you right now.'),
      goLink({route:'challenges'},'Open challenges')),
    panel('Personal ranking',`Live challenge points · ${ME.branch} branch`,leaderboard(bd,ME.name,5,'pts','You'),goLink({route:'challenges'},'Full leaderboard'))
  ];
  const cur=S.lessons[S.current]||null, ne=nextCheckins().find(e=>!e.done);
  const np=X.programs.filter(x=>x.d>=today()&&(x.k!=='Manager'||!x.team||x.team===ME.team)).sort((a,b)=>a.d<b.d?-1:1)[0];
  const recent=S.leadLog.filter(l=>l.a===ME.name).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:b.i-a.i).slice(0,3);
  const quizWait=cur&&cur.prog>=90&&cur.quiz&&!S.quizPassed[S.current];
  const lessonStep=!cur||done>=tot?'':quizWait
    ?`<li><span class="ki" aria-hidden="true">${ICON.play}</span><span class="tname"><b>Take the quiz: ${esc(cur.t)}</b><div class="small muted">${esc((subOf(cur.sub)||{}).name||'Academy')} · video watched</div></span><a class="btn sm gold" href="#academy">Take quiz</a></li>`
    :`<li><span class="ki" aria-hidden="true">${ICON.play}</span><span class="tname"><b>${cur.prog?'Continue':'Start'}: ${esc(cur.t)}</b><div class="small muted">${[esc((subOf(cur.sub)||{}).name||''),cur.prog?cur.prog+'% watched':'',lenTxt(cur)].filter(Boolean).join(' · ')}</div></span><a class="btn sm gold" href="#academy">${cur.prog?'Resume':'Start'}</a></li>`;
  const waitingReq=myIncoming().filter(r=>r.state==='requested').length;
  const noSteps=!lessonStep&&!ne&&!(X.programs.some(x=>x.d>=today()));
  const nextCard=`<div class="card"><div class="hd"><h3>Your next steps</h3></div><ul class="list-reset actlist">
      ${lessonStep}
      ${ne?`<li><span class="ki good" aria-hidden="true">${ICON.pin}</span><span class="tname"><b>Check in: ${esc(ne.t)}</b><div class="small muted">${esc(ne.dl)}${ne.time?" · "+esc(ne.time):""} · ${esc(ne.v)}</div></span><a class="btn sm primary" href="#attendance">${ne.open?"Check in":"View"}</a></li>`:''}
      ${np?`<li><span class="ki gold" aria-hidden="true">${ICON.cal}</span><span class="tname"><b>Upcoming programme: ${esc(np.t)}</b><div class="small muted">${fmtD(np.d)} · ${esc(np.v)}</div></span><a class="btn sm" href="#takwim">Takwim</a></li>`:''}${noSteps?`<li class="small muted">Nothing to do right now. New lessons, events and programmes show up here.</li>`:''}
    </ul></div>`;
  const leadsCard=`<div class="card"><div class="hd"><h3>Recent leads</h3>${goLink({route:'qhomeprop',fn:()=>{leadF=null; qpTab='leads';}},'All my leads')}</div>
      <ul class="list-reset">${recent.map(l=>`<li class="task"><div class="tname">${esc(l.l)}<div class="small muted">${esc(l.s)}</div></div><span class="small muted">${relDay(l.d)}</span></li>`).join('')||'<li class="small muted">No leads yet.</li>'}</ul></div>`;
  const cobCard=`<div class="card"><div class="hd"><h3>Co-broke requests waiting for you ${waitingReq?`<span class="tpill num">${waitingReq}</span>`:''}</h3>${goLink({route:'listings',fn:()=>setListF({tab:'req'})},'View all')}</div>${waitingReq?incomingTable(true):'<p class="muted" style="margin:0">No requests waiting. New ones from other agents show up here.</p>'}</div>`;
  return dashHeader(ME.first,`Agent · ${ME.team} · ${ME.branch} branch`,'','Your own figures. The ranking compares you with agents in your branch.',monthCard())
    +`<div class="kpis">${cards.join('')}</div><div class="agrid"><div class="acol">${charts[0]}${charts[1]}${nextCard}</div><div class="acol">${charts[2]}${charts[3]}${leadsCard}</div></div>${cobCard}`;
}

/* ---------- TEAM LEADER ---------- */
function dashLeader(){
  const team=Q.agents({team:LEADER_TEAM,noLeaders:true});
  if(DASH.agent!=='all'&&!team.some(a=>a.name===DASH.agent)) DASH.agent='all';
  const one=DASH.agent!=='all', sc=one?team.filter(a=>a.name===DASH.agent):team, names=new Set(sc.map(a=>a.name));
  const r=curRange(), p=prevOf(r), per=perTxt(r), who=one?DASH.agent.split(' ')[0]:'your team';
  const act=team.filter(isActive), ina=team.filter(a=>!isActive(a));
  const L=Q.listings(names,r), Lp=Q.listings(names,p), ld=Q.leads(names,r), ldp=Q.leads(names,p);
  const pend=S.verifs.filter(v=>v.st==='pending'&&names.has(v.a)), at=attStats(Q.marks(names,r)), atp=attStats(Q.marks(names,p));
  const toTeam=o=>({route:'team',fn:()=>{teamF={...TEAMF0,agent:DASH.agent,...o};}});
  const brk=[['Inactive','inactive'],['Suspended','suspended'],['Invited','invited']].map(([s,l])=>[ina.filter(a=>a.status===s).length,l]).filter(x=>x[0]).map(x=>x.join(' ')).join(' · ');
  const cards=[
    kpi({icon:'team',title:'Total team members',now:1,value:team.length,sub:`Agents in ${LEADER_TEAM}, not counting you`,go:toTeam({agent:'all'})}),
    kpi({icon:'userok',tone:'good',title:'Active agents',now:1,value:act.length,sub:`${ina.length?brk:'No inactive agents'} · ${act.filter(a=>a.status==='Onboarding').length} still onboarding`,go:toTeam({agent:'all',status:'active'})}),
    kpi({icon:'shield',tone:'warn',title:'Pending verifications',now:1,value:pend.length,sub:pend.length?'Tasks waiting for your scan':'Nothing to verify',go:toTeam({focus:'verify'})}),
    kpi({icon:'calcheck',tone:'good',title:'Team attendance rate',value:pctTxt(at.rate),sub:at.total?`${at.P+at.L} of ${at.P+at.L+at.A} check-ins${at.E?` · ${at.E} excused`:''}`:`No sessions ${per}`,delta:at.rate==null?'':delta(at.rate,atp.rate,true),go:toTeam({range:rk(r),sort:'attendance'})})
  ];
  const b=buckets(r), tp=DASH.tp, ia=DASH.ia, tpItems=metricItems(names,r,tp);
  const indiv=team.map(a=>[a.name,metricTotal(new Set([a.name]),r,ia)]).sort((x,y)=>y[1]-x[1]);
  const lives=Q.liveChallenges().filter(c=>team.some(a=>coversAgent(c,a)));
  let cd=0, ct=0;
  const chRows=lives.map(c=>{const el=sc.filter(a=>isActive(a)&&coversAgent(c,a)), d=el.reduce((s,a)=>s+doneTasks(a.name,c),0), t=el.length*c.tasks.length; cd+=d; ct+=t;
    return progRow(c.name,d,t,`${el.length} agent${el.length===1?'':'s'} × ${c.tasks.length} tasks · ends ${fmtD(c.end)}`);}).join('');
  const top=act.map(a=>[a.name,a.status==='Onboarding'?'Onboarding':a.role,ptsSum(Q.points(new Set([a.name]),r))]).sort((x,y)=>y[2]-x[2]||x[0].localeCompare(y[0]));
  const charts=[
    panel('Team performance',`${METRIC[tp][0]} by ${b.gran} · ${one?DASH.agent:LEADER_TEAM} · ${r.label}`,
      tpItems.length?chartBox('cL1',lineCfg(b.map(x=>x.label),[{label:METRIC[tp][0],data:seriesV(b,tpItems),borderColor:METRIC[tp][1],backgroundColor:METRIC[tp][1]}]),260,`Line chart: team ${METRIC[tp][0].toLowerCase()} over time`):emptyBox(`No ${METRIC[tp][0].toLowerCase()} ${per}.`),
      metricSeg('tp'),'span2'),
    panel('Individual agent performance',`${METRIC[ia][0]} per agent · ${r.label}${one?' · selected agent in gold':''}`,
      indiv.some(x=>x[1])?chartBox('cL2',barCfg(indiv.map(x=>x[0]),[{label:METRIC[ia][0],data:indiv.map(x=>x[1]),backgroundColor:indiv.map(x=>x[0]===DASH.agent?HC.gold:METRIC[ia][1])}],{horizontal:true}),Math.max(220,indiv.length*30+40),`Horizontal bar chart: ${METRIC[ia][0].toLowerCase()} per agent`):emptyBox(`No ${METRIC[ia][0].toLowerCase()} ${per}.`),
      metricSeg('ia')),
    panel('Challenge completion',`Live challenges · ${one?DASH.agent:'active agents in '+LEADER_TEAM}`,
      lives.length?`<div class="bigpct num">${ct?Math.round(cd/ct*100)+'%':'—'}</div><div class="small muted" style="margin-bottom:6px">${cd} of ${ct} assigned tasks completed</div>${chRows}`:emptyBox('There is no live challenge for your team right now.')),
    panel('Top performing agents',`Challenge points earned ${per}`,leaderboard(top,one?DASH.agent:'',5,'pts','Selected'),goLink(toTeam({agent:'all',range:rk(r),sort:'points'}),'View all'))
  ];
  const tq=teamReq(), cardsW=tq.cards.length, baju=tq.baju.filter(b=>b.st===0).length, risk=atRiskOf(team);
  const ops=`<div class="card"><div class="hd"><h3>Needs your attention</h3>${goLink({route:'team',fn:()=>{teamF={...TEAMF0};}},'Open my team')}</div><ul class="list-reset actlist">
    <li><span class="ki" aria-hidden="true">${ICON.idcard}</span><span class="tname"><b>Business card approvals</b><div class="small muted">${cardsW?cardsW+' waiting':'Nothing waiting'}</div></span>${goLink({route:'team'},'Review','btn sm')}</li>
    <li><span class="ki gold" aria-hidden="true">${ICON.idcard}</span><span class="tname"><b>Baju order approvals</b><div class="small muted">${baju?baju+' waiting':'Nothing waiting'}</div></span>${goLink({route:'team'},'Review','btn sm')}</li>
    <li><span class="ki bad" aria-hidden="true">${ICON.userx}</span><span class="tname"><b>At-risk agents</b><div class="small muted">${risk.length?esc(risk.map(x=>x[0]).join(', ')):'No one at risk this week'}</div></span>${goLink({route:'team'},'Send reminders','btn sm')}</li>
  </ul></div>`;
  const filters=sel('fAgent','Agent',['all',...team.map(a=>a.name)],DASH.agent,'Entire team');
  return dashHeader(WHO().n.split(' ')[0],`Team leader · ${LEADER_TEAM} · ${teamBranch(LEADER_TEAM)} branch`,filters,'The agent filter changes listings, leads, verifications, attendance and the charts. Member counts always show the whole team.')
    +`<div class="kpis">${cards.join('')}</div><div class="charts">${charts.slice(0,3).join('')}</div>
      <div class="agrid" style="align-items:stretch">${ops}${charts[3]}</div>`;
}

/* ---------- HQ ADMIN ---------- */
const SCOPE0={branch:'all',team:'all',agent:'all'};
function hqScope(){
  if(DASH.branch!=='all'&&DASH.team!=='all'&&teamBranch(DASH.team)!==DASH.branch) DASH.team='all';
  if(DASH.agent!=='all'){ const a=S.agents.find(x=>x[0]===DASH.agent); if(!a||(DASH.branch!=='all'&&a[1]!==DASH.branch)||(DASH.team!=='all'&&a[2]!==DASH.team)) DASH.agent='all'; }
  return {branch:DASH.branch,team:DASH.team,agent:DASH.agent};
}
const scopeLabel=sc=>sc.agent!=='all'?sc.agent:sc.team!=='all'?sc.team:sc.branch!=='all'?sc.branch+' branch':'Whole company';
function dashHQ(){
  const sc=hqScope(), all=Q.agents(sc), names=new Set(all.map(a=>a.name)), r=curRange(), p=prevOf(r), per=perTxt(r), lbl=scopeLabel(sc);
  const act=all.filter(isActive), leaders=all.filter(a=>a.role==='Team leader'), joined=all.filter(a=>inR(a.joined,r));
  const ld=Q.leads(names,r), ldp=Q.leads(names,p), L=Q.listings(names,r);
  const appr=S.approvals.map((x,k)=>({x,k})).filter(o=>(!o.x.a||names.has(o.x.a))), apprL=appr.filter(o=>o.x.k==='Listing').length;
  const at=attStats(Q.marks(names,r)), atp=attStats(Q.marks(names,p));
  const pool=all.filter(a=>a.status!=='Invited'), comp=pool.filter(a=>a.academy>=100), avg=pool.length?Math.round(pool.reduce((s,a)=>s+a.academy,0)/pool.length):0;
  const lives=Q.liveChallenges().filter(c=>all.some(a=>coversAgent(c,a)));
  const toCms=(tab,fn)=>({route:'cms',fn:()=>{cmsTab=tab; cmsScope={...sc}; fn&&fn();}});
  const cards=[
    kpi({icon:'team',title:'Total registered agents',now:1,value:all.length,sub:joined.length?`${joined.length} joined ${per}`:`No new agents ${per}`,go:toCms('agents',()=>{cmsAgF={status:'all',role:'all',sort:''};})}),
    kpi({icon:'userok',tone:'good',title:'Active agents',now:1,value:act.length,sub:all.length?`${Math.round(act.length/all.length*100)}% of registered · ${act.filter(a=>a.status==='Onboarding').length} onboarding`:'No agents in this filter',go:toCms('agents',()=>{cmsAgF={status:'active',role:'all',sort:''};})}),
    kpi({icon:'badge',title:'Total team leaders',now:1,value:leaders.length,sub:`One per team · ${new Set(all.map(a=>a.team)).size} team${new Set(all.map(a=>a.team)).size===1?'':'s'} in this view`,go:toCms('agents',()=>{cmsAgF={status:'all',role:'Team leader',sort:''};})}),
    kpi({icon:'clock',tone:'warn',title:'Pending approvals',now:1,value:appr.length,sub:appr.length?`${apprL} listing${apprL===1?'':'s'} · ${appr.length-apprL} other`:'All caught up',go:toCms('approvals')}),
    kpi({icon:'calcheck',tone:'good',title:'Overall attendance',value:pctTxt(at.rate),sub:at.total?`${at.P+at.L} of ${at.P+at.L+at.A} check-ins · excused not counted`:`No sessions ${per}`,delta:at.rate==null?'':delta(at.rate,atp.rate,true),go:toCms('attendance')}),
    kpi({icon:'grad',title:'Academy completion',now:1,value:pool.length?Math.round(comp.length/pool.length*100)+'%':'—',sub:pool.length?`${comp.length} of ${pool.length} agents finished · average ${avg}%`:'No agents in this filter',go:toCms('agents',()=>{cmsAgF={status:'all',role:'all',sort:'academy'};})})
  ];
  const b=buckets(r), teams=TEAMS.filter(t=>(sc.branch==='all'||t.branch===sc.branch)&&(sc.team==='all'||t.name===sc.team));
  const hiTeam=sc.agent!=='all'?(S.agents.find(a=>a[0]===sc.agent)||[])[2]:'';
  const tNames=t=>new Set(S.agents.filter(a=>a[2]===t.name).map(a=>a[0]));
  const tCol=(t,c)=>hiTeam&&t.name!==hiTeam?c+'66':c;
  const teamVals=teams.map(t=>metricTotal(tNames(t),r,DASH.ht));
  const stS=[['Active',act.length,HC.good],['Inactive',all.filter(a=>a.status==='Inactive'||a.status==='Invited').length,HC.grey],['Suspended',all.filter(a=>a.status==='Suspended').length,HC.bad]];
  const inv=all.filter(a=>a.status==='Invited').length;
  const lgB=buckets(r,DASH.lg), lgP=buckets(prevOf(r),DASH.lg), cur=series(lgB,ld.map(l=>l.d)), prv=series(lgP,ldp.map(l=>l.d)).slice(0,lgB.length);
  const attT=teams.map(t=>{const n=new Set([...tNames(t)].filter(x=>names.has(x)||sc.agent==='all')); return attStats(Q.marks(n,r));});
  const acT=teams.map(t=>{const m=S.agents.filter(a=>a[2]===t.name).map(A).filter(a=>a.status!=='Invited'); return [m.length?Math.round(m.filter(a=>a.academy>=100).length/m.length*100):0,m.length?Math.round(m.reduce((s,a)=>s+a.academy,0)/m.length):0];});
  const elig=act.filter(a=>Q.liveChallenges().some(c=>coversAgent(c,a))), part=elig.filter(a=>S.pointLog.some(e=>e.a===a.name&&Q.liveChallenges().some(c=>c.id===e.c&&coversAgent(c,a))));
  const charts=[
    panel('Agent growth',`New agent registrations by ${b.gran} · ${lbl} · ${r.label}`,
      joined.length?chartBox('cH1',lineCfg(b.map(x=>x.label),[{label:'New agents',data:series(b,joined.map(a=>a.joined)),borderColor:HC.navy,backgroundColor:HC.navy}]),250,'Line chart: new agents over time'):emptyBox(`No new agents joined ${per}.`)),
    panel('Company listing performance',`Listings added by ${b.gran} · ${lbl} · ${r.label}`,
      L.length?chartBox('cH2',barCfg(b.map(x=>x.label),[{label:'Listings added',data:series(b,L.map(l=>l.date)),backgroundColor:HC.navy}]),250,'Bar chart: listings added over time'):emptyBox(`No listings added ${per}.`)),
    panel('Property categories',`Listings added ${per} · ${lbl}`,donut('cH3',CATS.map(([c,col])=>[c,L.filter(l=>catOf(l.type)===c).length,col]),'Doughnut chart: property categories','listings')),
    panel('Agent status',`Registered agents now · ${lbl}`,donut('cH5',stS,'Doughnut chart: agent status','agents')+(inv?`<p class="small muted" style="margin:8px 0 0">Inactive includes ${inv} invited agent${inv>1?'s':''} who haven't signed in yet. Active includes agents still onboarding.</p>`:'')),
    panel('Team performance',`${METRIC[DASH.ht][0]} per team · ${r.label}${hiTeam?' · '+esc(sc.agent)+'\'s team highlighted':''}`,
      teamVals.some(v=>v)?chartBox('cH4',barCfg(teams.map(t=>t.name),[{label:METRIC[DASH.ht][0],data:teamVals,backgroundColor:teams.map(t=>tCol(t,METRIC[DASH.ht][1]))}],{horizontal:true}),Math.max(200,teams.length*44+40),'Horizontal bar chart: team performance'):emptyBox(`No ${METRIC[DASH.ht][0].toLowerCase()} ${per}.`),
      metricSeg('ht')),
    panel('Lead generation',`Incoming enquiries by ${DASH.lg} · ${lbl} · ${r.label} vs the period before`,
      cur.some(v=>v)||prv.some(v=>v)?chartBox('cH6',lineCfg(lgB.map(x=>x.label),[{label:r.label,data:cur,borderColor:HC.info,backgroundColor:HC.info},{label:'Previous period',data:prv,borderColor:HC.grey,backgroundColor:HC.grey,borderDash:[5,4]}]),250,'Line chart: leads over time compared with the previous period'):emptyBox(`No leads ${per} or in the period before.`),
      seg('lg',[['month','Monthly'],['week','Weekly']])),
    panel('Attendance analysis',`Check-ins per team ${per}`,
      attT.some(a=>a.total)?chartBox('cH7',barCfg(teams.map(t=>t.name),Object.entries(ATT).map(([k,s])=>({label:s[0],data:attT.map(a=>a[k]),backgroundColor:s[2]})),{stacked:true}),260,'Stacked bar chart: attendance per team'):emptyBox(`No attendance sessions ${per}.`)),
    panel('Academy performance','Onboarding track per team, now',
      teams.length?chartBox('cH8',barCfg(teams.map(t=>t.name),[{label:'Finished the track',data:acT.map(x=>x[0]),backgroundColor:HC.good},{label:'Average progress',data:acT.map(x=>x[1]),backgroundColor:HC.info}],{pct:true,max:100}),260,'Bar chart: academy completion per team'):emptyBox('No teams in this filter.')),
    panel('Challenge participation',`Active agents in live challenges · ${lbl}`,
      elig.length?donut('cH9',[['Participating',part.length,HC.good],['Not participating',elig.length-part.length,HC.grey]],'Doughnut chart: challenge participation',[Math.round(part.length/elig.length*100)+'%','taking part']):emptyBox('There is no live challenge for these agents.'),
      goLink(toCms('challenges'),'Challenges'))
  ];
  const tmOpts=['all',...TEAMS.filter(t=>sc.branch==='all'||t.branch===sc.branch).map(t=>t.name)];
  const agOpts=['all',...S.agents.filter(a=>(sc.branch==='all'||a[1]===sc.branch)&&(sc.team==='all'||a[2]===sc.team)).map(a=>a[0]).sort()];
  const filters=sel('fBranch','Branch',['all',...BRANCHES],sc.branch,'All branches')+sel('fTeam','Team',tmOpts,sc.team,'All teams')+sel('fAgent','Agent',agOpts,sc.agent,'All agents');
  return dashHeader('HQ team','HQ admin · '+lbl,filters,'Branch, team and agent filters change every card and chart. Team comparison charts show all teams in the selected branch.')
    +`<div class="kpis k3">${cards.join('')}</div><div class="charts">${charts.join('')}</div>`;
}

function vDash(){
  KGO=[]; CQ=[];
  try{ return `<div class="dash">${nudgeBanner()}${followBanner()}${ROLE==='leader'?dashLeader():ROLE==='hq'?dashHQ():dashAgent()}</div>`; }
  catch(e){ console.error(e); CQ=[];
    return `<div class="card empty err" style="min-height:220px"><b>The dashboard couldn't load</b><span>${esc(e.message)}</span><button type="button" class="btn sm" id="dRetry">Try again</button></div>`; }
}
function bindDash(){
  const $=s=>document.querySelector(s), $$=s=>document.querySelectorAll(s);
  mountCharts();
  $$('[data-kgo]').forEach(a=>a.onclick=e=>{e.preventDefault(); goTo(KGO[+a.dataset.kgo]);});
  $('#dRetry')&&($('#dRetry').onclick=()=>render());
  $('#dBell')&&($('#dBell').onclick=openNotes);
  $('#fRange')&&($('#fRange').onchange=e=>{DASH.range=e.target.value; DASH.err=''; if(DASH.range==='custom'&&!DASH.from){const m=rangeOf('month'); DASH.from=m.from; DASH.to=m.to;} render();});
  $('#fApply')&&($('#fApply').onclick=()=>{const f=$('#fFrom').value, t=$('#fTo').value;
    if(!f||!t) DASH.err='Pick both dates.'; else if(f>t) DASH.err='The start date is after the end date.'; else {DASH.err=''; DASH.from=f; DASH.to=t;} render();});
  $('#fBranch')&&($('#fBranch').onchange=e=>{DASH.branch=e.target.value; render();});
  $('#fTeam')&&($('#fTeam').onchange=e=>{DASH.team=e.target.value; render();});
  $('#fAgent')&&($('#fAgent').onchange=e=>{DASH.agent=e.target.value; render();});
  $$('[data-seg]').forEach(b=>b.onclick=()=>{const [k,v]=b.dataset.seg.split(':'); DASH[k]=v; render();});
  $$('[data-hm]').forEach(b=>{const f=()=>{const t=$('#hmTip'); if(t) t.textContent=b.dataset.hm;}; b.onclick=f; b.onmouseenter=f; b.onfocus=f;});
  $$('[data-appr]').forEach(b=>b.onclick=()=>{approveItem(+b.dataset.appr); render();});
  $$('[data-decl]').forEach(b=>b.onclick=()=>{declineItem(+b.dataset.decl); render();});
}

/* ---------- module filters that the dashboard cards open ---------- */
let qpTab='page', leadF=null, cmsLeadR=null, cmsScope={...SCOPE0}, cmsAgF={status:'all',role:'all',sort:''};
const TEAMF0={status:'all',agent:'all',range:null,sort:'name',focus:''};
let teamF={...TEAMF0};
function setListF(o){ listTab=o.tab||'all'; fStatus=o.status||'All'; fRange=o.range?rk(o.range):null; fArea='All'; fType='All'; listShow=12; }
const clearChip=(label,attr)=>`<span class="chip navy fchip">${label} <button type="button" class="chipx" ${attr} aria-label="Clear this filter">✕</button></span>`;

/* ---------- wire into the app ---------- */
VIEWS.dashboard=vDash;
Object.defineProperty(TITLES,'dashboard',{configurable:true,enumerable:true,get(){
  return ROLE==='leader'?['Dashboard','Team leader · '+LEADER_TEAM]:ROLE==='hq'?['Dashboard','HQ admin · company overview']:['Dashboard',ME.branch+' branch · '+ME.team];}});
ROLE_NAV.leader[0].items.unshift(['dashboard','Dashboard','home']);
ROLE_NAV.hq[0].items.splice(0,1,['dashboard','Dashboard','home']);
ROLE_NAV.hq[0].items.splice(2,0,['cms:leads','Leads','chat']);
HOME.leader='dashboard'; HOME.hq='dashboard';
if(cmsTab==='overview') cmsTab='agents';

