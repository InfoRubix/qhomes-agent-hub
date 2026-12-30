/* ---------- Branches & teams (real accounts: HQ sets them up) ---------- */
function cmsTeams(){
  const o=S.org||{branches:[],teams:[]};
  const members=t=>S.agents.filter(a=>a[2]===t&&a[5]!=='Inactive');
  return `<div class="split even"><div class="card"><div class="hd"><h3>Branches</h3><span class="chip navy num">${o.branches.length}</span></div>
      <ul class="list-reset">${o.branches.map(b=>`<li class="task"><span class="tname"><b style="font-weight:600">${esc(b)}</b><div class="small muted">${o.teams.filter(t=>t.branch===b).length} team${o.teams.filter(t=>t.branch===b).length===1?'':'s'}</div></span>${o.teams.some(t=>t.branch===b)?'':`<button class="btn sm dangerline" data-brdel="${esc(b)}">Remove</button>`}</li>`).join('')||'<li class="small muted">No branches yet. Add your first one below.</li>'}</ul>
      <div class="accform" style="grid-template-columns:minmax(0,1fr) auto;margin-top:12px"><label class="field" for="brN">New branch<input id="brN" placeholder="e.g. Bangi"></label><button class="btn primary" id="brAdd">Add branch</button></div></div>
    <div class="card"><div class="hd"><h3>Teams</h3><span class="chip navy num">${o.teams.length}</span></div>
      ${o.teams.length?`<div class="tablewrap"><table><thead><tr><th>Team</th><th>Branch</th><th>Leader</th><th class="num">Members</th><th></th></tr></thead><tbody>${o.teams.map(t=>{const m=members(t.name), ld=m.filter(a=>a[3]==='Team leader').map(a=>a[0]);
        return `<tr><td><b>${esc(t.name)}</b></td><td>${esc(t.branch)}</td><td class="small">${ld.length?esc(ld.join(', ')):'<span class="chip warn">No leader yet</span>'}</td><td class="num">${m.length}</td><td style="text-align:right">${m.length?'':`<button class="btn sm dangerline" data-tmdel="${esc(t.name)}">Remove</button>`}</td></tr>`;}).join('')}</tbody></table></div>`:'<p class="muted small" style="margin:0">No teams yet.</p>'}
      <div class="accform" style="grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) auto;margin-top:12px"><label class="field" for="tmN">New team<input id="tmN" placeholder="e.g. Team Nur"></label>
        <label class="field" for="tmB">Branch<select id="tmB">${o.branches.map(b=>`<option>${esc(b)}</option>`).join('')||'<option value="">Add a branch first</option>'}</select></label><button class="btn primary" id="tmAdd">Add team</button></div></div></div>
    ${firmCard()}
    <p class="small muted" style="margin:0">Set up branches and teams first, then add people in Agents → Sign-in access. A team's leader is the person you give the Team leader role in that team.</p>`;
}
function bindTeams(){
  const $=id=>document.getElementById(id), o=S.org||(S.org={branches:[],teams:[]});
  const has=(a,n)=>a.some(x=>x.toLowerCase()===n.toLowerCase());
  $('brAdd')&&($('brAdd').onclick=()=>{ const n=$('brN').value.trim().replace(/\s+/g,' ');
    if(!n){ toast('Type the branch name first.'); return; } if(has(o.branches,n)){ toast('That branch is already there.'); return; }
    o.branches.push(n); applyOrg(); toast(n+' branch added.'); render(); });
  $('tmAdd')&&($('tmAdd').onclick=()=>{ const n=$('tmN').value.trim().replace(/\s+/g,' '), b=$('tmB').value;
    if(!b){ toast('Add a branch first.'); return; } if(!n){ toast('Type the team name first.'); return; }
    if(has(o.teams.map(t=>t.name),n)){ toast('There is already a team with that name.'); return; }
    o.teams.push({name:n,branch:b}); applyOrg(); toast(n+' added to '+b+'.'); render(); });
  document.querySelectorAll('[data-brdel]').forEach(x=>x.onclick=()=>{ o.branches=o.branches.filter(b=>b!==x.dataset.brdel); applyOrg(); toast('Branch removed.'); render(); });
  document.querySelectorAll('[data-tmdel]').forEach(x=>x.onclick=()=>{ o.teams=o.teams.filter(t=>t.name!==x.dataset.tmdel); applyOrg(); toast('Team removed.'); render(); });
}
function cmsLeadsTab(){
  const r=cmsLeadR||rangeOf('month'), names=scopeNames(cmsScope), rows=Q.leads(names,r).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:b.i-a.i);
  const by={}; rows.forEach(l=>{by[l.a]=(by[l.a]||0)+1;}); const top=Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,6), max=top.length?top[0][1]:1;
  const team=n=>(S.agents.find(a=>a[0]===n)||[])[2]||'';
  return `<div class="filters"><select id="ldRange" aria-label="Period">${RANGES.filter(x=>x[0]!=='custom').map(([k,l])=>`<option value="${k}" ${!cmsLeadR&&k==='month'||cmsLeadR&&cmsLeadR.label===l?'selected':''}>${l}</option>`).join('')}${cmsLeadR&&!RANGES.some(x=>x[1]===cmsLeadR.label)?`<option selected>${esc(cmsLeadR.label)}</option>`:''}</select>${scopeChip()}</div>
    <div class="split"><div class="card"><div class="hd"><h3>Leads</h3><span class="chip info num">${rows.length} · ${esc(r.label)}</span></div>
      ${rows.length?`<div class="tablewrap"><table><thead><tr><th>Date</th><th>Agent</th><th>Source</th><th>About</th></tr></thead><tbody>${rows.slice(0,30).map(l=>`<tr><td class="num" style="white-space:nowrap">${relDay(l.d)}</td><td><b>${esc(l.a)}</b><div class="small muted">${team(l.a)}</div></td><td><span class="chip ${l.s==='WhatsApp'?'good':l.s==='Enquiry form'?'info':'navy'}">${esc(l.s)}</span></td><td class="small">${esc(l.l)}</td></tr>`).join('')}</tbody></table></div>
        ${rows.length>30?`<p class="small muted" style="margin:8px 0 0">Showing the latest 30 of ${rows.length}.</p>`:''}`:`<p class="muted" style="margin:0">No leads ${perTxt(r)}.</p>`}</div>
    <div class="card"><div class="hd"><h3>Top agents by leads</h3><span class="small muted">${esc(r.label)}</span></div>
      ${top.map(([n,c])=>`<div style="margin:10px 0"><div style="display:flex;justify-content:space-between" class="small"><b>${esc(n)}</b><span class="num">${c} lead${c===1?'':'s'}</span></div><div class="bar"><i style="width:${c/max*100}%"></i></div></div>`).join('')||'<p class="muted small">No leads yet.</p>'}</div></div>`;
}
function vCms(){
  const pendingSubs=S.subs.filter(s=>s.state==='pending').length;
  if(cmsTab==='overview') cmsTab='agents';
  const tabs=[['agents','Agents'],...(REAL?[['teams','Branches & teams']]:[]),['leads','Leads'],['academy','Academy'],['challenges','Challenges'+(pendingSubs?` (${pendingSubs})`:'')],['attendance','Attendance'],['qr','Venue QR'],['awards','Awards'],['approvals','Approvals'],['baju','Baju orders']];
  if(cmsTab==='teams'&&!REAL) cmsTab='agents';
  let body='';
  if(cmsTab==='baju') body=cmsBaju();
  if(cmsTab==='agents') body=cmsAgents();
  if(cmsTab==='teams') body=cmsTeams();
  if(cmsTab==='leads') body=cmsLeadsTab();
  if(cmsTab==='academy') body=cmsAcademy()
    +academyProgressCard(S.agents.filter(a=>a[5]!=='Inactive'&&scopeNames(cmsScope).has(a[0])),'Agent progress');
  if(cmsTab==='qr') body=cmsQrReal();
  if(cmsTab==='challenges'){
    const pend=S.subs.filter(s=>s.state==='pending');
    const stChip={Live:'good',Draft:'info',Ended:'navy'};
    body=`<div class="card"><div class="hd"><h3>Proof to review</h3><span class="chip ${pend.length?'warn':'good'} num">${pend.length} waiting</span></div>
      ${pend.length?`<ul class="list-reset">${pend.map(s=>`<li class="task appr"><span class="chip ${TYPE[s.kind][1]}">${TYPE[s.kind][0]}</span><span class="tname"><b style="font-weight:600">${esc(s.agent)}</b> · ${esc(s.task)}
        <div class="small" style="margin-top:2px">${s.kind==='link'?`<a href="${esc(s.val)}" target="_blank" rel="noopener noreferrer" style="word-break:break-all">${esc(s.val)}</a>`:`<span class="chip navy">File</span> ${esc(s.val)}${s.file?` · <a href="#" data-fview="${esc(s.file)}">View</a>`:''}`}</div>
        <div class="small muted">${esc(s.ch)} · ${s.at}${s.note?' · "'+esc(s.note)+'"':''}</div></span>
        <button class="btn sm primary" data-subok="${s.id}">Approve +${s.pts}</button><button class="btn sm ghost" data-subno="${s.id}">Reject</button></li>`).join('')}</ul>`:'<p class="muted" style="margin:0">Nothing to review. All caught up.</p>'}
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><h3 style="font-size:18px">Challenges</h3><button class="btn gold" id="newCh">+ New challenge</button></div>
    <div class="grid g2">${S.challenges.map(c=>{
      const mix=Object.keys(TYPE).map(k=>[k,c.tasks.filter(t=>t.type===k).length]).filter(x=>x[1]);
      return `<article class="card" style="display:flex;flex-direction:column;gap:10px">
        <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><h3>${esc(c.name)}</h3><div class="small muted">${fmtD(c.start)} to ${fmtD(c.end)} · ${esc(c.scope)}</div></div><span class="chip ${stChip[c.status]}">${c.status}</span></div>
        <div class="small"><b>Reward:</b> ${esc(c.reward||'Not set')}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">${mix.map(([k,n])=>`<span class="chip ${TYPE[k][1]} num">${n} × ${TYPE[k][0]}</span>`).join('')}</div>
        <ul class="list-reset small">${c.tasks.map(t=>`<li style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px dashed var(--line)"><span>${esc(t.t)}${t.type==='auto'&&t.trig?` <span class="muted">(${t.trig})</span>`:''}</span><span class="pts num">+${t.pts}</span></li>`).join('')}</ul>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span class="small muted num" style="margin-right:auto">${joinedTxt(c)} ·${c.tasks.reduce((a,t)=>a+t.pts,0)} pts available</span>
          ${c.status!=='Ended'?`<button class="btn sm" data-chedit="${c.id}">Edit</button>`:''}
          ${c.status==='Draft'?`<button class="btn sm primary" data-chpub="${c.id}">Publish</button>`:''}
          ${c.status==='Live'?`<button class="btn sm ghost" data-chend="${c.id}">End</button>`:''}
          ${c.status==='Ended'?`<button class="btn sm" data-chdup="${c.id}">Run again</button>`:''}</div>
      </article>`;}).join('')}</div>`;
  }
  if(cmsTab==='attendance') body=cmsAttendance();
  if(cmsTab==='awards') body=cmsAwards();
  if(cmsTab==='approvals'){ const sn=scopeNames(cmsScope), items=S.approvals.map((x,k)=>({x,k})).filter(o=>!o.x.a||sn.has(o.x.a));
    body=`<div class="card"><div class="hd"><h3>Approvals</h3><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${scopeChip()}<span class="chip navy num">${items.length} waiting</span></div></div>${approvalsList(0,items)}</div>`; }
  return `<div class="tabs cmstabs">${tabs.map(t=>`<button class="tab ${cmsTab===t[0]?'on':''}" data-cmstab="${t[0]}">${t[1]}</button>`).join('')}</div>${body}`;
}
function approvalsList(n,items){ // items: [{x: approval, k: its index in S.approvals}]
  items=items||S.approvals.map((x,k)=>({x,k}));
  const a=n?items.slice(0,n):items;
  if(!a.length) return '<p class="muted">Nothing waiting. All caught up.</p>';
  return `<ul class="list-reset">${a.map(({x,k})=>`<li class="task appr"><span class="chip ${x.k==='Listing'?'info':x.k==='Testimonial'?'gold':'navy'}">${x.k}</span><span class="tname">${esc(x.t)}<div class="small muted">${esc(x.by)}${x.d?' · '+relDay(x.d):''}</div></span><button class="btn sm primary" data-appr="${k}">Approve</button><button class="btn sm ghost" data-decl="${k}">Decline</button></li>`).join('')}</ul>
    ${n&&items.length>n?`<p class="small muted" style="margin:8px 0 0">${items.length-n} more waiting.</p>`:''}`;
}

function vLogin(){
  return `<div class="login"><div class="l"><div><img src="${LOGO_FULL}" alt="QHomes Realty" style="height:132px;width:auto;display:block"><div class="brand-name" style="margin-top:12px"><small>AGENT HUB</small></div></div>
    <div><h2>Your Quality Home Begins Here</h2><p style="color:#c9d4ee;max-width:42ch">Training, listings, co-broke and challenges for every QHomes agent, in one place.</p></div>
    <div class="hash">#STRONGERTOGETHER · #SUCCESSTOGETHER</div></div>
    <div class="r"><form id="loginForm"><h3 style="font-size:22px">Sign in</h3><p class="muted small" style="margin:0">Use the Google account HQ registered for you.</p>
      <button class="btn gbtn" type="submit" id="loginBtn"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 2.9-2.2 5.4-4.7 7.1l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.5z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg> Continue with Google</button>
      <p class="small muted" style="margin:0">One device per account. Signing in here signs you out elsewhere.</p></form></div></div>`;
}

