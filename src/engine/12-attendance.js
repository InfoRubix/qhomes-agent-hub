/* ---------- Events & attendance (agent) ---------- */
function vAttendance(){
  const h=myHistory(), yr=today().slice(0,4), went=x=>x.m==='P'||x.m==='L';
  const mon=h.filter(x=>x.k==='Monday').slice(0,12), ms=attStats(mon), pct=ms.rate==null?null:Math.round(ms.rate*100);
  const qhAll=h.filter(x=>x.k==='QHomes'&&x.d.startsWith(yr)), qh=qhAll.filter(went).length, mg=h.filter(x=>x.k==='Manager'&&x.d.startsWith(yr)), mgP=mg.filter(went).length;
  const tile=(k,v,sub,st)=>`<div class="card tile"><div class="k">${k}</div><div class="v num">${v}</div><div class="d"><span class="chip ${st[0]}">${st[1]}</span> <span class="muted">${sub}</span></div></div>`;
  const R=RULES(), up=nextCheckins();
  return `<div class="grid g3">
    ${tile('Monday Full Time Circle',pct==null?'—':pct+'%',`last ${mon.length} weeks · rule ${R.mon}%`, pct==null?['grey','No sessions yet']:pct>=R.mon?['good','On track']:['bad','Below '+R.mon+'%'])}
    ${tile('QHomes Programs '+yr,qh+' of '+qhAll.length,'held this year · minimum '+R.min, qh>=R.min?['good','Met']:['warn',(R.min-qh)+' more needed'])}
    ${tile("Manager's Programs "+yr,mgP+' of '+mg.length,'attended', !mg.length?['grey','None yet']:mgP/mg.length>=.6?['good','Good']:['warn','Low'])}
  </div>
  <div class="split"><div class="card"><div class="hd"><h3>Upcoming check-ins</h3></div>
    <ul class="list-reset">${up.map(e=>`<li class="task"><span class="tname"><b style="font-weight:600">${esc(e.t)}</b><div class="small muted">${esc(e.dl)}${e.time?' · '+esc(e.time):''} · ${esc(e.v)}</div></span><span class="chip ${KCHIP[e.k]}">${e.k==='Monday'?'Weekly':KNAME[e.k]}</span>${e.done?`<span class="chip good">Checked in · ${esc(e.done)}</span>`:e.open?`<button class="btn sm primary" data-ckqr="${e.i}">Scan QR</button><button class="btn sm" data-cksf="${e.i}">Selfie</button>`:'<span class="chip grey">Opens on the day</span>'}</li>`).join('')||'<li class="small muted">Nothing coming up in the next two weeks.</li>'}</ul>
    <p class="small muted" style="margin:10px 0 0">No QR screen at the venue? Check in with a selfie. It saves the time and your location, and your manager checks anything outside the venue.</p></div>
    <div class="card"><div class="hd"><h3>Recent attendance</h3></div><ul class="list-reset">${h.slice(0,7).map(x=>`<li class="task"><span class="tname">${esc(x.t)}<div class="small muted">${fmtD(x.d)}${x.how?' · '+x.how:''}</div></span><span class="chip ${ATT[x.m][1]}">${ATT[x.m][0]}</span></li>`).join('')||'<li class="small muted">No attendance records yet.</li>'}</ul></div></div>
  <p class="small muted" style="margin:0">Attendance rules shown are drafts, to be confirmed by QHomes. Late counts as attended; excused sessions are left out of the percentage.</p>`;
}

