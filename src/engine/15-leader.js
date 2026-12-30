/* ---------- Leader additions ---------- */
function teamExtra(){
  const tq=teamReq(), cards=tq.cards, bj=tq.baju, waiting=tq.waiting;
  const risk=atRiskOf(Q.agents({team:LEADER_TEAM,noLeaders:true})), nudged=X.nudged||{};
  return `<div class="split even"><div class="card"><div class="hd"><h3>At risk this week</h3><span class="chip ${risk.length?'bad':'good'} num">${risk.length} agent${risk.length===1?'':'s'}</span></div>
      <ul class="list-reset">${risk.map(a=>`<li class="task"><span class="tname"><b style="font-weight:600">${esc(a[0])}</b><div class="small muted">${a[1]}</div></span>${nudged[a[0]]?`<span class="chip good">Reminder sent ${relDay(nudged[a[0]]).toLowerCase()}</span>`:`<button class="btn sm" data-nudge="${esc(a[0])}">Send reminder</button>`}</li>`).join('')||'<li class="small muted">No one is at risk this week.</li>'}</ul>
      <p class="small muted" style="margin:10px 0 0">Flagged every Monday from the attendance rules. A reminder shows on the agent's dashboard until they tap OK.</p></div>
  <div class="card"><div class="hd"><h3>Requests to approve</h3><span class="chip ${waiting?'warn':'good'} num">${waiting} waiting</span></div><ul class="list-reset">
    ${cards.map(c=>`<li class="task appr"><span class="chip navy">Business card</span><span class="tname"><b style="font-weight:600">${esc(c.who)}</b><div class="small muted">Template: ${TPL[c.tpl]||esc(c.tpl)}</div></span><button class="btn sm primary" data-cardok="${esc(c.who)}">Approve</button></li>`).join('')}
    ${bj.filter(b=>b.st===0).map(b=>`<li class="task appr"><span class="chip gold">Baju</span><span class="tname"><b style="font-weight:600">${esc(b.who)}</b><div class="small muted">Size ${esc(b.size)} ·“${esc(b.name)}” · ${b.qty} pc</div></span><button class="btn sm primary" data-bajuok="${b.id}">Approve</button></li>`).join('')}
    ${waiting?'':'<li class="small muted">Nothing waiting.</li>'}</ul>
    ${bj.some(b=>b.st===1)?`<div style="margin-top:12px"><button class="btn gold" id="toMedia">Send ${bj.filter(b=>b.st===1).length} approved baju to Media team</button></div>`:''}</div></div>`;
}

