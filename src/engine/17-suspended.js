/* ---------- Suspended screen ---------- */
function vSuspended(){
  if(REAL){ const sp=(S.people&&S.people[ME.name]&&S.people[ME.name].susp)||{};
    return `<div class="susp"><div class="card"><img src="${LOGO_MARK}" alt="QHomes Realty" style="height:64px;width:auto">
    <h2 style="font-size:22px">Your account is suspended</h2>
    <p class="muted" style="margin:0">${esc(ME.name)}${ME.ren?' · '+esc(ME.ren):''}${sp.d?'<br>Suspended by HQ on '+fmtD(sp.d):''}</p>
    ${sp.why?`<div class="card" style="background:#f7f8fb;padding:14px;width:100%;text-align:left"><div class="small muted">Reason</div><b style="font-weight:600">${esc(sp.why)}</b></div>`:''}
    <p class="small muted" style="margin:0">Listings, challenges and your QHomeProp page are paused. Talk to your team leader or HQ to get back on track.</p>
    ${(ld=>ld&&P(ld[0]).phone?`<a class="btn wa" style="width:100%;justify-content:center" target="_blank" rel="noopener" href="${esc(waLink(P(ld[0]).phone,'Hi '+ld[0].split(' ')[0]+', my Agent Hub account is suspended. Can we talk about getting back on track?'))}">WhatsApp ${esc(ld[0].split(' ')[0])} (team leader)</a>`:'')(S.agents.find(a=>a[2]===ME.team&&a[3]==='Team leader'&&a[0]!==ME.name))}
    <a href="#login" data-signout class="btn" style="width:100%;justify-content:center">Sign out</a></div></div>`; }
  return `<div class="susp"><div class="card"><img src="${LOGO_MARK}" alt="QHomes Realty" style="height:64px;width:auto">
    <h2 style="font-size:22px">Your account is suspended</h2>
    <p class="muted" style="margin:0">Amirul Hadi · REN 27719<br>Suspended by HQ on 28 November 2026</p>
    <div class="card" style="background:#f7f8fb;padding:14px;width:100%;text-align:left"><div class="small muted">Reason</div><b style="font-weight:600">Attendance below the minimum for 3 months in a row</b></div>
    <p class="small muted" style="margin:0">Listings, challenges and your QHomeProp page are paused. Talk to your leader to get back on track.</p>
    <button class="btn wa" id="susWa" style="width:100%;justify-content:center">WhatsApp my leader</button>
    <a class="small" href="#cms">← Back to Admin CMS (demo)</a></div></div>`;
}


