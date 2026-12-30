/* ---------- Fake QR (decorative, demo only) ---------- */
/* ---------- Modal + toast ---------- */
const scrim=document.getElementById('scrim'), modal=document.getElementById('modal');
function openModal(html, onReady, wide){ modal.classList.toggle('wide',!!wide); modal.classList.toggle('xwide',wide==='x'); modal.innerHTML=html; scrim.classList.add('open'); onReady&&onReady(); const f=modal.querySelector('button,input,select,textarea'); f&&f.focus(); }
function closeModal(){ scrim.classList.remove('open'); clearInterval(window._camT); if(typeof stopCam==='function') stopCam();
  // Another tab saved while this form was open: if this form changed nothing, show their change now
  // (otherwise this tab would later save its older copy over it).
  setTimeout(()=>{ if(window._remoteJ&&typeof applyRemote==='function') applyRemote(); },0); }
scrim.addEventListener('click',e=>{ if(e.target===scrim||e.target.closest('[data-close]')) closeModal(); });
document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeModal(); });
let tT; function toast(m){const t=document.getElementById('toast'); t.textContent=m; t.classList.add('show'); clearTimeout(tT); tT=setTimeout(()=>t.classList.remove('show'),2800);}

