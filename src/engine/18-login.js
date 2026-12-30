/* ---------- Login mockup (Google sign-in) ---------- */
const GSVG='<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 2.9-2.2 5.4-4.7 7.1l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.5z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
function vLogin2(){
  return `<div class="login"><div class="l"><div><img src="${LOGO_FULL}" alt="QHomes Realty" style="height:132px;width:auto;display:block"><div class="brand-name" style="margin-top:12px"><small>AGENT HUB</small></div></div>
    <div><h2>Your Quality Home Begins Here</h2><p style="color:#c9d4ee;max-width:44ch">Training, listings, co-broke, challenges, events and attendance for every QHomes agent, in one place.</p></div>
    <div class="hash">#STRONGERTOGETHER · #SUCCESSTOGETHER</div></div>
    <div class="r"><div class="lgbox">
      <img src="${LOGO_MARK}" alt="" style="height:48px;width:auto;align-self:flex-start">
      <div><h3 style="font-size:24px">Welcome back</h3><p class="muted small" style="margin:6px 0 0">Sign in with the Google account QHomes HQ registered for you.</p></div>
      <button class="btn gbtn" id="gSignIn" style="width:100%">${GSVG} Continue with Google</button>
      <div class="lgrule"><span>How it works</span></div>
      <ul class="list-reset small lglist">
        <li><span class="chip navy">1</span> HQ invites you with your Gmail address</li>
        <li><span class="chip navy">2</span> Tap Continue with Google, no password to remember</li>
        <li><span class="chip navy">3</span> You land on your own screen: agent, leader or HQ</li>
      </ul>
      <p class="small muted" style="margin:0">One device per account. Signing in here signs you out on your other device.</p>
      <p class="small muted" style="margin:0">New agent, not invited yet? WhatsApp your team leader or QHomes HQ.</p>
    </div></div></div>`;
}
function bindLogin2(){
  document.getElementById('gSignIn').onclick=async()=>{
    const p=new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({prompt:'select_account'});
    try{ await auth.signInWithPopup(p); }
    catch(e){ if(e.code!=='auth/popup-closed-by-user'&&e.code!=='auth/cancelled-popup-request') toast('Sign-in failed: '+e.message); }
  };
}
function showNotInvited(email){
  openModal(`<h3>This account isn't registered</h3><p style="margin:0"><b>${esc(email)}</b> hasn't been invited to the QHomes Agent Hub.</p><p class="small muted" style="margin:0">Ask your team leader or QHomes HQ to invite this Gmail address, then try again.</p><div class="row"><button class="btn primary" data-close>OK</button></div>`);
}


