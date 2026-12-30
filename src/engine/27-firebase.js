/* ===================== Firebase: QHomesAgentHub-DB ===================== */
// Settings come from src/config/firebase.js (put on the page by src/components/AgentHub.jsx).
const firebaseConfig = window.QH_FIREBASE_CONFIG;
firebase.initializeApp(firebaseConfig);
const auth=firebase.auth(), db=firebase.firestore();
const LIVE_DOC=db.collection('app').doc('live');
let STATE_DOC=LIVE_DOC;
let CURRENT_USER=null, authKnown=false, stateReady=false, lastSaved='', saveT=null, stateUnsub=null, saving=false, saveAgain=false;

/* All app data (S and X) is kept as one JSON document: app/state for the test accounts,
   app/live for real accounts. JSON because Firestore can't store arrays inside arrays.
   Each person's own progress is moved into S.people first (storePersonal), and the
   copies the screens use are left out, so one person's progress never shows as another's. */
function stateJson(){
  storePersonal();
  const {monthShown,card,baju,cardOthers,bajuOthers,...x}=X;
  const s={...S,lessons:S.lessons.map(({prog,...l})=>l),quizPassed:{},current:0,
    challenges:S.challenges.map(c=>({...c,tasks:c.tasks.map(({done,sub,...t})=>t)}))};
  delete s.tasks;
  return JSON.stringify({S:s,X:x});
}
function applyState(json){
  let d; try{ d=JSON.parse(json); }catch(_){ return false; }
  if(!d.S||!(d.S.v>=2)) return false;                    // very old demo data: reseed instead
  const ms=X.monthShown;
  setObj(S,d.S); setObj(X,{...LIVE0().X,...d.X}); X.monthShown=ms;
  if(S.v<3) toModel3();
  ['people','cobs','approvals','subs','verifs','pointLog','leadLog','events','challenges','lessons','listings','agents'].forEach(k=>{ if(!S[k]) S[k]=k==='people'?{}:[]; });
  if(!S.att) S.att={}; if(!S.rules) S.rules={turn:15,min:3,mon:60};
  normAtt();
  if(S.challenges[0]) S.tasks=S.challenges[0].tasks;   // keep the two linked, as the app expects
  applyOrg(); loadPersonal();
  return true;
}
async function loadState(){
  const snap=await STATE_DOC.get();
  if(snap.exists && snap.data().json && applyState(snap.data().json)){ lastSaved=snap.data().json; }
  else if(REAL&&snap.exists){ throw new Error('The live data could not be read. Nothing was changed.'); }   // never overwrite real data
  else {
    if(REAL){ setObj(S,LIVE0().S); setObj(X,LIVE0().X); applyOrg(); loadPersonal(); }   // first real sign-in ever: start empty
    lastSaved=stateJson(); await STATE_DOC.set({json:lastSaved,updatedAt:firebase.firestore.FieldValue.serverTimestamp(),updatedBy:CURRENT_USER.email});
  }
  stateReady=true;
  stateUnsub=STATE_DOC.onSnapshot(s=>{                // someone else saved: show their change
    const j=s.exists&&s.data().json;
    if(!j||j===lastSaved||s.metadata.hasPendingWrites) return;
    if(modalOpen()||window._vidPlaying){ window._remoteJ=j; return; }   // applied when the form closes or the video pauses
    takeRemote(j);
  });
}
const modalOpen=()=>document.getElementById('scrim').classList.contains('open');
function takeRemote(j){
  const mine=stateJson(); let next=j;
  if(mine!==lastSaved){ try{ next=JSON.stringify(merge3(JSON.parse(lastSaved),JSON.parse(mine),JSON.parse(j))); }catch(_){ next=j; } }   // keep this tab's unsaved change too
  if(!applyState(next)) return;
  lastSaved=j; if(next!==j) queueSave();
  destroyCharts(); renderUI(); fillPhotos();
}
function applyRemote(){
  const j=window._remoteJ; window._remoteJ=null;
  if(!j||j===lastSaved) return; takeRemote(j);
}
async function pushSave(){
  if(!stateReady||!CURRENT_USER) return;
  if(saving){ saveAgain=true; return; }
  const j=stateJson(); if(j===lastSaved) return;
  saving=true; const base=lastSaved; let out=j;
  try{
    await db.runTransaction(async tx=>{
      const s=await tx.get(STATE_DOC), r=s.exists?s.data().json:null;
      out=r&&r!==base?JSON.stringify(merge3(JSON.parse(base),JSON.parse(j),JSON.parse(r))):j;
      tx.set(STATE_DOC,{json:out,updatedAt:firebase.firestore.FieldValue.serverTimestamp(),updatedBy:CURRENT_USER.email});
    });
    lastSaved=out; if(REAL&&ROLE!=='hq') publishPage(ME.name);
    if(out!==j){ // someone else had saved too: show the combined result
      if(stateJson()===j){ applyState(out); if(!modalOpen()&&!window._vidPlaying){ destroyCharts(); renderUI(); fillPhotos(); } }
      else { window._remoteJ=null; queueSave(); }
    }
  }catch(e){ console.error(e); toast('Could not save: '+(e.code==='permission-denied'?'no permission. Check that firestore.rules is published.':e.message)); }
  saving=false; if(saveAgain){ saveAgain=false; pushSave(); }
}
function flushSave(){ // save right away (used when the page is closed or refreshed)
  if(!saveT||!stateReady||!CURRENT_USER) return; clearTimeout(saveT); saveT=null; pushSave();
}
addEventListener('pagehide',flushSave);
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') flushSave(); });
function queueSave(){
  if(!stateReady||!CURRENT_USER) return;
  clearTimeout(saveT);
  saveT=setTimeout(()=>{ saveT=null; pushSave(); },600);
}

const renderUI=render;
render=function(){
  const root=document.getElementById('root'), r=(location.hash||'#login').slice(1);
  if(r.startsWith('p/')){ destroyCharts(); renderPublic(decodeURIComponent(r.slice(2))); return; }
  if(/^(ci|ag)=/.test(r)){ try{ sessionStorage.setItem('qh_pend',r); }catch(_){} location.replace(CURRENT_USER?ROLE_GO[CURRENT_USER.role]:'#login'); return; }
  if(!authKnown){ root.innerHTML='<div class="muted" style="padding:48px;text-align:center">Loading…</div>'; return; }
  if(!CURRENT_USER && r!=='login'){ location.replace('#login'); return; }
  if(CURRENT_USER && r==='login'){ location.replace(ROLE_GO[CURRENT_USER.role]); return; }
  if(isSuspendedMe()){ destroyCharts(); root.innerHTML=vSuspended(); bindNew('suspended'); return; }
  destroyCharts(); renderUI(); fillPhotos(); queueSave(); runPending();
};
const ROLE_GO={agent:'#dashboard',leader:'#dashboard',hq:'#dashboard'};
document.addEventListener('click',e=>{ if(e.target.closest('[data-signout]')){ e.preventDefault(); endSession(); } });
// The page reloads afterwards, so nothing from one account is left in memory for the next.
function endSession(){
  const u=auth.currentUser, done=()=>{ location.hash='#login'; location.reload(); };
  flushSave();
  setTimeout(()=>{ (u&&u.isAnonymous?u.delete().catch(()=>auth.signOut()):auth.signOut()).then(done,done); },500);
}

auth.onAuthStateChanged(async user=>{
  if(stateUnsub){ stateUnsub(); stateUnsub=null; }
  stateReady=false; CURRENT_USER=null;
  if(user){
    try{
      if(user.isAnonymous){ await user.delete().catch(()=>auth.signOut()); return; }   // old test sign-ins are no longer allowed
      const email=(user.email||'').toLowerCase();
      const prof=await db.collection('users').doc(email).get();
      const role=prof.exists&&prof.data().role;
      if(!ROLE_GO[role]){ await auth.signOut(); authKnown=true; location.replace('#login'); render(); showNotInvited(email); return; }
      // Real account: its own data store, starting empty
      STATE_DOC=LIVE_DOC;
      CURRENT_USER={email,role,name:prof.data().name||user.displayName||email};
      setRole(role); setME(prof.data(),email);
      setObj(S,LIVE0().S); setObj(X,LIVE0().X); applyOrg();
      await loadState();
      ensureMyRow();
      authKnown=true; if(role!=='hq') setTimeout(()=>pullEnquiries(true),1500);
      if(!location.hash||location.hash==='#login'){ toast('Signed in as '+CURRENT_USER.name); location.replace(ROLE_GO[role]); }
      render();
      if(role!=='hq'&&!isSuspendedMe()&&(!ME.ren||!ME.phone)) profileModal(true);
      return;
    }catch(e){
      console.error(e);
      toast(e.code==='permission-denied'?'No permission to open the data. Publish the new firestore.rules in Firebase, then try again.':'Could not load your account: '+e.message);
      await auth.signOut(); authKnown=true; location.replace('#login'); render(); return;
    }
  }
  authKnown=true;
  if(location.hash!=='#login'&&!location.hash.startsWith('#p/')) location.replace('#login');
  render();
});
render();
