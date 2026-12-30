/* ---------- Router ---------- */
const VIEWS={dashboard:()=>'',academy:vAcademy,listings:vListings,challenges:vChallenges,qhomeprop:vQHomeProp,team:vTeam,cms:vCms};
let qrTimer;
function render(){
  clearInterval(qrTimer);
  let r=(location.hash||'#login').slice(1);
  const root=document.getElementById('root');
  if(r==='login'){ window._lastR='login'; root.innerHTML=vLogin2(); bindLogin2(); return; }
  if(r==='suspended'){ root.innerHTML=vSuspended(); bindNew('suspended'); return; }
  if(!VIEWS[r]) r=HOME[ROLE];
  if(!allowed(r)){ location.replace('#'+HOME[ROLE]); return; }
  const oldSide=root.querySelector('.side'), prevLeft=oldSide?oldSide.scrollLeft:0;
  const oldSl=root.querySelector('.sublist'), slSid=oldSl&&oldSl.dataset.sid, slTop=oldSl?oldSl.scrollTop:0;
  root.innerHTML=shell(r, VIEWS[r]());
  const newSl=root.querySelector('.sublist'); if(newSl&&slSid&&newSl.dataset.sid===slSid) newSl.scrollTop=slTop;   // keep the lesson list where it was
  if(r!==window._lastR){ const v=document.getElementById('view'); v&&v.classList.add('enter'); const ap=root.querySelector('.app'); ap&&ap.classList.add('enter'); if(!window._lastR||window._lastR==='login') ap&&ap.classList.add('fresh'); }
  window._lastR=r;
  const side=root.querySelector('.side'), on=side&&side.querySelector('.nav.on');
  if(side && side.scrollWidth>side.clientWidth){
    side.scrollLeft=prevLeft;
    if(on){const target=on.offsetLeft-(side.clientWidth-on.offsetWidth)/2;
      const smooth=!matchMedia('(prefers-reduced-motion: reduce)').matches;
      requestAnimationFrame(()=>side.scrollTo({left:Math.max(0,target),behavior:smooth?'smooth':'auto'}));}
  }
  bind(r); bindNew(r);
}
window.addEventListener('hashchange',()=>{render(); window.scrollTo(0,0);});
