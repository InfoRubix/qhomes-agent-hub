/* ---------- Admin CMS: attendance + awards ---------- */
function cmsAttendance(){
  const t0=today(), q0=`${t0.slice(0,4)}-${String(Math.floor((+t0.slice(5,7)-1)/3)*3+1).padStart(2,'0')}-01`, qr={from:q0,to:t0};
  const lastProg=S.events.map((e,i)=>({e,i})).filter(o=>o.e.k==='QHomes'&&o.e.d<=t0).pop();
  const teams=TEAMS.filter(t=>(cmsScope.branch==='all'||t.branch===cmsScope.branch)&&(cmsScope.team==='all'||t.name===cmsScope.team)).map(t=>{
    const m=Q.agents({team:t.name}).filter(isActive), n=new Set(m.map(a=>a.name)), mon=attStats(Q.marks(n,qr).filter(x=>x.e.k==='Monday'));
    const turn=lastProg&&m.length?Math.round(m.filter(a=>'PL'.includes((S.att[a.name]||'')[lastProg.i]||'-')).length/m.length*100):null;
    return [t.name,m.length,mon.rate==null?null:Math.round(mon.rate*100),turn,atRiskOf(m).length];});
  const pc=(v,rule)=>v==null?'<span class="chip grey">No sessions</span>':`<span class="chip ${v>=rule?'good':'bad'} num">${v}%</span>`;
  return `${scopeChip()?`<div class="filters">${scopeChip()}</div>`:''}<div class="card"><div class="hd"><h3>Attendance rules</h3><span class="chip warn">Draft, to confirm with QHomes</span></div>
    <div class="rulebox">
      <label class="field" for="ruleTurn">Program turnout (% of group's current members)<input id="ruleTurn" type="number" min="0" max="100" value="${RULES().turn}"></label>
      <label class="field" for="ruleMin">Minimum QHomes Programs a year<input id="ruleMin" type="number" min="0" max="50" value="${RULES().min}"></label>
      <label class="field" for="ruleMon">Monday circle attendance (%)<input id="ruleMon" type="number" min="0" max="100" value="${RULES().mon}"></label>
    </div><div style="margin-top:12px"><button class="btn primary" id="ruleSave">Save rules</button></div></div>
  <div class="card"><div class="hd"><h3>Teams this quarter</h3><span class="small muted">From ${fmtD(q0)}${lastProg?` · last programme: ${esc(lastProg.e.t)}, ${fmtD(lastProg.e.d)}`:''}</span></div><div class="tablewrap"><table><thead><tr><th>Team</th><th>Active members</th><th>Monday circle</th><th>Last program turnout</th><th>At risk</th></tr></thead><tbody>
    ${teams.map(t=>`<tr><td><b>${esc(t[0])}</b></td><td class="num">${t[1]}</td><td>${pc(t[2],RULES().mon)}</td><td>${pc(t[3],RULES().turn)}</td><td class="num">${t[4]}</td></tr>`).join('')||'<tr><td colspan="5" class="muted">No teams in this filter.</td></tr>'}
  </tbody></table></div><p class="small muted" style="margin:10px 0 0">Green meets the rule, red is below it. Late counts as attended; excused sessions are left out. Managers see their own team's at-risk list every Monday.</p></div>`;
}
function poster(cat,r,place,yr){return `<div class="poster"><img class="pl" src="${LOGO_MARK}" alt=""><div class="pk">${place} · TOP ${cat.toUpperCase()} AGENT ${yr||2026}</div><div class="pa">${esc(initials(r[0]))}</div><div class="pn">${esc(r[0])}</div><div class="pf">${[r[1],r[2],r[3]].filter(Boolean).map(esc).join(' · ')}</div><div class="pf" style="color:var(--gold);font-weight:600">#STRONGERTOGETHER</div></div>`;}
// Real accounts: today's events, with the people who checked in so far
let qrSel=0;
function todaysEvents(){
  const t0=today(), out=[];
  if(dOf(t0).getDay()===1) out.push({t:'Monday Full Time Circle',k:'Monday',v:'Branch offices',time:'9:30 am'});
  X.programs.filter(p=>p.d===t0).forEach(p=>out.push({t:p.t,k:p.k,v:p.v,time:p.time||'',team:p.team}));
  return out;
}
function cmsQrReal(){
  const ev=todaysEvents();
  if(!ev.length) return `<div class="card"><h3>No events today</h3><p class="muted" style="margin:6px 0 0">The venue QR is for the day of an event. Add QHomes programs in the Takwim; on the day they show here with the check-in list.</p></div>`;
  if(qrSel>=ev.length) qrSel=0;
  const e=ev[qrSel], ei=S.events.findIndex(x=>x.d===today()&&x.t===e.t);
  const ins=ei<0?[]:Object.keys(S.att).filter(n=>'PL'.includes((S.att[n]||'')[ei]||'-')).map(n=>({n,how:(S.checkHow||{})[n+'|'+ei]||'',pic:(S.checkPic||{})[n+'|'+ei]||''}));
  return `${ev.length>1?`<div class="tabs">${ev.map((x,i)=>`<button class="tab ${i===qrSel?'on':''}" data-qrsel="${i}">${esc(x.t)}</button>`).join('')}</div>`:''}<div class="split"><div class="card" style="text-align:center"><h3>${esc(e.t)}${e.v?' · '+esc(e.v):''}</h3><p class="small muted">Today${e.time?' · '+esc(e.time):''}${e.team?' · '+esc(e.team):''}</p>
      <div class="qrbox"><canvas id="venueQr" width="232" height="232" aria-label="Rotating venue QR code"></canvas></div>
      <p class="num" style="margin:12px 0 0">New code in <b id="qrCount">30</b>s</p><p class="small muted" style="margin:4px 0 0">Show this on the event screen. Agents tap <b>Scan QR</b> in Events &amp; attendance, or scan it with the phone camera.</p></div>
    <div class="card"><div class="hd"><h3>Check-ins so far</h3><span class="chip navy num">${ins.length}</span></div><ul class="list-reset" style="margin-top:8px">${ins.map(x=>`<li class="task"><span class="tick" style="background:var(--good);border-color:var(--good)">${ICON.check}</span><span class="tname">${esc(x.n)}${x.how?`<div class="small muted">${esc(x.how)}${x.pic?` · <a href="#" data-fview="${esc(x.pic)}">See selfie</a>`:''}</div>`:''}</span></li>`).join('')||'<li class="small muted">Nobody has checked in yet.</li>'}</ul></div></div>`;
}
/* Real accounts: HQ uploads a CSV with Name, Category (subsale or project), Sales, Volume */
function parseCsv(txt){
  const rows=[]; let row=[], cur='', q=false;
  for(let i=0;i<txt.length;i++){ const ch=txt[i];
    if(q){ if(ch==='"'){ if(txt[i+1]==='"'){cur+='"'; i++;} else q=false; } else cur+=ch; }
    else if(ch==='"') q=true; else if(ch===','){ row.push(cur); cur=''; }
    else if(ch==='\n'||ch==='\r'){ if(ch==='\r'&&txt[i+1]==='\n') i++; row.push(cur); rows.push(row); row=[]; cur=''; }
    else cur+=ch; }
  if(cur||row.length){ row.push(cur); rows.push(row); }
  return rows.map(r=>r.map(c=>c.trim())).filter(r=>r.some(Boolean));
}
const salesNum=s=>{ const t=String(s||'').toLowerCase(), n=parseFloat(t.replace(/[^0-9.]/g,''))||0; return /mil|\bm\b/.test(t)?n*1e6:/\bk\b/.test(t)?n*1e3:n; };
function awardsFromCsv(txt){
  const rows=parseCsv(txt); if(!rows.length) return {err:'The file is empty.'};
  let h=rows[0].map(c=>c.toLowerCase()), col={n:0,c:1,s:2,v:3}, body=rows;
  if(h.some(c=>/name|agent/.test(c))){ const f=re=>h.findIndex(c=>re.test(c)); col={n:f(/name|agent/),c:f(/categ|type/),s:f(/sales|value|amount/),v:f(/vol|deal|unit|count/)}; body=rows.slice(1); }
  if(col.n<0||col.c<0||col.s<0) return {err:'The file needs columns: Name, Category, Sales, Volume.'};
  const out=[], bad=[];
  body.forEach((r,i)=>{ const n=r[col.n], c=(r[col.c]||'').toLowerCase(); if(!n) return;
    const cat=/sub/.test(c)?'subsale':/proj/.test(c)?'project':null; if(!cat){ bad.push(i+2); return; }
    out.push({n,cat,sales:r[col.s]||'',vol:col.v>=0?(r[col.v]||''):''}); });
  if(!out.length) return {err:'No rows with a name and a category of subsale or project were found.'};
  return {rows:out,bad};
}
function metMinimum(name,yr){ const s=S.att[name]||''; return S.events.filter((e,i)=>e.k==='QHomes'&&e.d.startsWith(yr)&&'PL'.includes(s[i]||'-')).length>=RULES().min; }
function cmsAwardsReal(){
  const A0=S.awards, yr=(A0&&A0.year)||today().slice(0,4);
  if(!A0) return `<div class="card"><div class="hd"><h3>Yearly awards ${yr}</h3></div>
    <p class="muted" style="margin-top:0">Upload the year's sales figures as a CSV file (save the Excel sheet as CSV first). Columns: <b>Name, Category, Sales, Volume</b>. Category is <i>subsale</i> or <i>project</i>. Agents are ranked in each category and QHomes posters are made for the top 3.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end"><label class="field" for="awYear">Year<input id="awYear" type="number" min="2020" max="2100" value="${yr}" style="width:110px"></label><label class="field" for="awFile">Sales file (CSV)<input type="file" id="awFile" accept=".csv,text/csv"></label></div>
    <label style="display:flex;gap:8px;align-items:center;font-size:14px;margin-top:12px"><input type="checkbox" id="awElig" checked> Only agents who met the yearly attendance minimum (${RULES().min} QHomes programs)</label>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:14px;padding-top:12px;border-top:1px dashed var(--line)"><button class="btn" id="awDeals">Rank from deals recorded in the hub</button><span class="small muted">${(S.deals||[]).filter(d=>String(d.d).startsWith(yr)&&d.cat!=='Rental').length} subsale/project deals recorded for ${yr}. Agents record them in Listings → My deals.</span></div>
    <p class="small" id="awErr" style="margin:8px 0 0;color:var(--bad)"></p></div>`;
  const teamOf=n=>(S.agents.find(a=>a[0].toLowerCase()===n.toLowerCase())||[])[2]||'';
  const cat=c=>A0.rows.filter(r=>r.cat===c&&(!A0.elig||metMinimum(r.n,A0.year))).sort((a,b)=>salesNum(b.sales)-salesNum(a.sales)).map(r=>[r.n,teamOf(r.n),r.sales,r.vol]);
  const left=A0.elig?A0.rows.filter(r=>!metMinimum(r.n,A0.year)).length:0;
  window._awRows={subsale:cat('subsale'),project:cat('project')}; window._awYear=A0.year;
  const tbl=(c,rows)=>`<div class="card"><div class="hd"><h3>${c==='subsale'?'Subsale':'Project'}</h3><span class="chip navy num">${rows.length}</span></div>${rows.length?`<div class="tablewrap"><table><thead><tr><th>#</th><th>Agent</th><th>Sales</th><th>Volume</th></tr></thead><tbody>${rows.slice(0,10).map((r,i)=>`<tr><td class="num">${i+1}</td><td><b>${esc(r[0])}</b><div class="small muted">${esc(r[1]||'Not in the agent list')}</div></td><td class="num">${esc(r[2])}</td><td class="num">${esc(r[3])}</td></tr>`).join('')}</tbody></table></div>
    <div class="grid g3" style="margin-top:12px;gap:10px">${rows.slice(0,3).map((r,i)=>poster(c,r,['1ST','2ND','3RD'][i],A0.year)).join('')}</div>
    <div style="margin-top:10px"><button class="btn sm" data-awdl="${c}">Download ${c} posters</button></div>`:'<p class="muted small" style="margin:0">No agents in this category.</p>'}</div>`;
  return `<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><span class="small muted">${A0.year} · ranked from ${esc(A0.file)}${left?` · ${left} left out for attendance`:''}${A0.bad&&A0.bad.length?` · rows skipped (no category): ${A0.bad.slice(0,8).join(', ')}`:''}</span><button class="btn sm ghost" id="awReset">Upload a different file</button></div>
    <div class="grid g2">${tbl('subsale',cat('subsale'))}${tbl('project',cat('project'))}</div>`;
}
function cmsAwards(){ return cmsAwardsReal(); }

