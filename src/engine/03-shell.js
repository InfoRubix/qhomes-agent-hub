/* ---------- Shell ---------- */
const NAV = [
  {group:'Agent', items:[['dashboard','Dashboard','home'],['academy','Video Academy','play'],['listings','Listings & co-broke','list'],['challenges','Challenges','qr'],['qhomeprop','My QHomeProp page','page']]},
  {group:'Leader', items:[['team','My team','team']]},
  {group:'HQ admin', items:[['cms','Admin CMS','cms']]}
];
const TITLES = {dashboard:['Dashboard','Bangi branch · '+ME.team], academy:['Video Academy','Subjects and lessons'], listings:['Listings & co-broke','All QHomes listings'], challenges:['Challenges','45-Day Challenge'], qhomeprop:['My QHomeProp page','What buyers see'], team:['My team','Leader view · '+ME.team], cms:['Admin CMS','QHomes HQ']};

function shell(route, inner){
  const nav = navHtml(route);
  return `<div class="app">
  <aside class="side" id="sideNav">
    <div class="brand">${LOGO(40)}<div class="brand-name">QHomes Realty<small>AGENT HUB</small></div><button type="button" class="menux" data-menuclose aria-label="Close menu">✕</button></div>
    ${nav}
    <div class="me"><div class="avatar">${esc(WHO().i)}</div><div style="min-width:0"><b>${esc(WHO().n)}</b><span>${esc(WHO().sub)}</span></div>
      <a href="#login" data-signout class="btn ghost sm" style="margin-left:auto;color:#a9b7da;padding:4px" aria-label="Sign out"><span style="width:18px;height:18px;display:block">${ICON.out}</span></a></div>
  </aside>
  <div class="navscrim" data-menuclose></div>
  <div class="main">
    <header class="top"><button type="button" class="menubtn" data-menu aria-label="Open menu" aria-controls="sideNav" aria-expanded="false"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button><div><h1>${esc(titleOf(route)[0])}</h1><div class="sub">${esc(titleOf(route)[1])}</div></div><div class="spacer"></div>${REAL?'':'<span class="demo">Demo data</span>'}</header>
    <main class="view" id="view">${inner}</main>
  </div></div>`;
}

