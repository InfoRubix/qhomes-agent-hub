/* ---------- Interactions ---------- */
function bind(r){
  const $=s=>document.querySelector(s), $$=s=>document.querySelectorAll(s);
  if(r!=='qhomeprop') qpTab='page';
  if(r!=='academy') acadFresh=true;   // opening My QHomeProp from the menu starts on the page; dashboard lead links pick the Leads tab
  // co-broke incoming
  const cobOf=id=>(S.cobs||[]).find(r=>String(r.id)===String(id));
  $$('[data-acc]').forEach(b=>b.onclick=()=>{const q=cobOf(b.dataset.acc); if(!q) return; q.state='approved'; const p=autoComplete(ME.name,'cobroke'); toast('Co-broke approved. The split is locked and the agent gets the listing pack.'+(p?' +'+p+' challenge points.':'')); render();});
  $$('[data-rej]').forEach(b=>b.onclick=()=>{const q=cobOf(b.dataset.rej); if(!q) return; q.state='rejected'; toast('Request rejected. The agent has been told.'); render();});
  $$('[data-ctr]').forEach(b=>b.onclick=()=>{const q=cobOf(b.dataset.ctr); if(!q) return; openModal(`<h3>Counter the split</h3><p class="muted small" style="margin:0">${esc(q.from)} · ${esc(q.listing)}</p>${splitControl()}<div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="sendCtr">Send counter</button></div>`,()=>{bindSplit(); document.getElementById('sendCtr').onclick=()=>{const mine=+document.getElementById('split').value; q.share=100-mine; delete q.split; q.state='countered'; closeModal(); toast('Counter sent. Waiting for their reply.'); render();};});});
  // the requester answers a counter offer
  $$('[data-cobyes]').forEach(b=>b.onclick=()=>{const q=cobOf(b.dataset.cobyes); if(!q) return; q.state='approved'; toast('Counter accepted. The split is locked.'); render();});
  $$('[data-cobno]').forEach(b=>b.onclick=()=>{const q=cobOf(b.dataset.cobno); if(!q) return; q.state='declined'; toast('Counter declined.'); render();});

  if(r==='academy'){
    const watch=()=>{const c=S.lessons[S.current]; c.prog=Math.min(100,c.prog+25); if(c.prog>=90&&!c.quiz){ const p=autoComplete(ME.name,'lesson',S.current+1); toast('Lesson complete. The next lesson is unlocked.'+(p?' +'+p+' challenge points.':'')); } render();};
    if(document.getElementById('vidBar')) mountLessonVideo(); else { clearInterval(vidTimer); window._vidPlaying=false; }
    $$('[data-sub]').forEach(b=>b.onclick=()=>{ const sid=b.dataset.sub, c=S.lessons[S.current]; acadSub=sid;
      if(!(b.dataset.resume||(c&&c.sub===sid&&!isDoneK(S.current)))) S.current=firstOpenIn(sid); render(); try{window.scrollTo(0,0);}catch(_){} });
    $$('[data-subback]').forEach(b=>b.onclick=()=>{ acadSub=null; render(); try{window.scrollTo(0,0);}catch(_){} });
    $('#watchBtn')&&($('#watchBtn').onclick=watch); $('#watchBtn2')&&($('#watchBtn2').onclick=watch);
    $('#lnkOpen')&&($('#lnkOpen').onclick=()=>{ const c=S.lessons[S.current]; if(!LINK_OPENED.has(c.id)){ LINK_OPENED.add(c.id); setTimeout(render,300); } });
    $('#lnkDone')&&($('#lnkDone').onclick=()=>{ const c=S.lessons[S.current]; if(!LINK_OPENED.has(c.id)) return; c.prog=100; lessonFinished(); render(); });
    $('#nextBtn')&&($('#nextBtn').onclick=()=>{ const ix=subIdx(S.lessons[S.current].sub), p=ix.indexOf(S.current); if(p<ix.length-1) S.current=ix[p+1]; render(); });
    $$('[data-lesson]').forEach(b=>b.onclick=()=>{ if(b.disabled) return; S.current=+b.dataset.lesson; render(); });
    const q=$('#quiz'); if(q) q.onsubmit=e=>{e.preventDefault(); const v=q.querySelector('input:checked'); const msg=$('#quizMsg');
      if(!v){msg.textContent='Pick an answer first.'; msg.style.color='var(--warn)'; return;}
      if(+v.value===(quizOf(S.current)||[0,0,0])[2]){S.quizPassed[S.current]=true; const p=autoComplete(ME.name,'lesson',S.current+1); toast('Correct, quiz passed and saved.'+(subIdx(S.lessons[S.current].sub).slice(-1)[0]!==S.current?' The next lesson is now unlocked.':'')+(p?' +'+p+' challenge points.':'')); render();}
      else {msg.textContent='Not quite. Rewatch the part on this and try again.'; msg.style.color='var(--bad)';}};
  }
  if(r==='listings'){
    $$('[data-tab]').forEach(b=>b.onclick=()=>{listTab=b.dataset.tab; listShow=12; render();});
    $('#fArea')&&($('#fArea').onchange=e=>{fArea=e.target.value; listShow=12; render();});
    $('#fType')&&($('#fType').onchange=e=>{fType=e.target.value; listShow=12; render();});
    $('#fStatus')&&($('#fStatus').onchange=e=>{fStatus=e.target.value; listShow=12; render();});
    $('#moreL')&&($('#moreL').onclick=()=>{listShow+=12; render();});
    $$('[data-lrclr]').forEach(b=>b.onclick=()=>{fRange=null; listShow=12; render();});
    $$('[data-cob]').forEach(b=>b.onclick=()=>{const l=S.listings.find(x=>x.id==b.dataset.cob);
      if(!l) return;
      openModal(`<h3>Request co-broke</h3><p class="muted small" style="margin:0">${esc(l.title)} · ${rm(l.price,l.rent)} · listed by ${esc(l.owner)}</p>${splitControl()}
      <label class="field" for="cNote">Note for ${esc(l.owner.split(' ')[0])}<textarea id="cNote" placeholder="e.g. Buyer pre-approved, wants a viewing this weekend"></textarea></label>
      <p class="small muted" style="margin:0">Once approved you get the photos and viewing notes. The owner's contact stays with the listing agent.</p>
      <div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="sendCob">Send request</button></div>`,()=>{bindSplit(); document.getElementById('sendCob').onclick=()=>{(S.cobs||(S.cobs=[])).push({id:Date.now(),from:ME.name,ren:ME.ren||'',lid:l.id,listing:l.title,owner:l.owner,share:+document.getElementById('split').value,note:document.getElementById('cNote').value.trim(),state:'requested',d:today()}); closeModal(); toast('Request sent to '+l.owner+'.'); render();};});});
    $('#newListing')&&($('#newListing').onclick=()=>listingModal(null));
    $$('[data-lstedit]').forEach(x=>x.onclick=()=>{const l=S.listings.find(l=>String(l.id)===x.dataset.lstedit); if(l&&l.owner===ME.name) listingModal(l);});
  }
  if(r==='challenges'){
    $$('[data-ch]').forEach(b=>b.onclick=()=>{chSel=+b.dataset.ch; render();});
    $$('[data-proof]').forEach(b=>b.onclick=()=>{const c=liveForMe()[chSel], t=c.tasks[+b.dataset.proof], isLink=t.type==='link';
      openModal(`<h3>${isLink?'Submit link':'Upload proof'}</h3><p class="muted small" style="margin:0">${esc(t.t)} · +${t.pts} points after HQ approves</p>
        ${isLink?`<label class="field" for="pUrl">Link to your post<input id="pUrl" type="url" inputmode="url" placeholder="https://www.tiktok.com/@you/video/..."></label>`:`<label class="field" for="pFile">Photo or file<input id="pFile" type="file" accept="image/*,application/pdf"></label>`}
        <label class="field" for="pNote">Note for HQ (optional)<input id="pNote" placeholder="e.g. Roadshow at IOI Mall, Saturday"></label>
        <p class="small" id="pErr" style="margin:0;color:var(--bad)"></p>
        <div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="pSend">Send for review</button></div>`,()=>{
        document.getElementById('pSend').onclick=async()=>{
          const err=document.getElementById('pErr'); let val, fid=null;
          if(isLink){ val=document.getElementById('pUrl').value.trim(); if(!/^https?:\/\/\S+\.\S+/.test(val)){err.textContent='Paste the full link, starting with https://'; return;} }
          else { const f=document.getElementById('pFile').files[0]; if(!f){err.textContent='Choose a photo or file first.'; return;} val=f.name;
            if(REAL){ const bt=document.getElementById('pSend'); bt.disabled=true; bt.textContent='Uploading…'; try{ fid=await saveFile(f); }catch(er){ err.textContent=er.message; bt.disabled=false; bt.textContent='Send for review'; return; } } }
          t.sub='pending'; S.subs.unshift({id:Date.now(),agent:ME.name,ch:c.name,task:t.t,kind:t.type,val,...(fid?{file:fid}:{}),note:document.getElementById('pNote').value.trim(),at:'Just now',state:'pending',pts:t.pts});
          closeModal(); toast('Sent. HQ will review it, usually within a day.'); render();};});});
    $$('[data-askv]').forEach(b=>b.onclick=()=>{const c=liveForMe()[chSel], t=c&&c.tasks[+b.dataset.askv]; if(!t) return;
      if(REAL&&!S.agents.some(a=>a[2]===ME.team&&a[3]==='Team leader'&&a[0]!==ME.name)){ toast('Your team has no team leader yet. Ask HQ to add one.'); return; }
      S.verifs.push({id:Date.now(),a:ME.name,t:t.t,c:c.id,p:t.pts,st:'pending',d:today()}); toast('Sent to your team leader. They will verify it when they see you.'); render();});
    $('#scanBtn')&&($('#scanBtn').onclick=()=>scanCheckin());
    $('#myQrBtn')&&($('#myQrBtn').onclick=()=>openModal(`<h3>My QR</h3><p class="muted small" style="margin:0">Show this to your team leader. They scan it, then tick the task you did.</p><div style="text-align:center"><div class="qrbox"><canvas id="myQr" width="220" height="220" aria-label="Your personal QR code"></canvas></div><p style="margin:10px 0 0"><b>${esc(ME.name)}</b>${ME.ren?' · '+esc(ME.ren):''}</p></div><div class="row"><button class="btn primary" data-close>Done</button></div>`,()=>drawQR(document.getElementById('myQr'),agentCode(ME.name))));
  }
  if(r==='qhomeprop'){
    $$('[data-ldclr]').forEach(b=>b.onclick=()=>{leadF=null; render();});
    $$('[data-qptab]').forEach(b=>b.onclick=()=>{qpTab=b.dataset.qptab; render();});
  }
  if(r==='qhomeprop'&&qpTab==='page'){
    $('#enquiry').onsubmit=e=>{e.preventDefault();
      if(REAL){ toast('This is a preview. Open your public page (button above) to try it as a buyer. Enquiries there become leads here.'); return; }
      toast('Enquiry sent. '+ME.first+' will reply on WhatsApp.'); S.leadLog.push({i:Date.now(),a:ME.name,d:today(),s:'Enquiry form',l:'QHomeProp page'}); e.target.reset(); render();};
    $('#waBtn').onclick=()=>{ if(!ME.phone){ toast('Add your phone number first (Edit profile).'); return; } window.open(waLink(ME.phone,'Hi '+ME.first+', I found your QHomes page. I would like to ask about a property.'),'_blank','noopener'); };
    pullEnquiries();
    $('#copyLink').onclick=async()=>{const u=REAL?pageUrl(ME.slug):'https://qhomeprop.my/'+ME.slug; if(REAL) publishPage(ME.name); try{await navigator.clipboard.writeText(u); toast('Link copied: '+u);}catch(_){toast('Your link: '+u);}};
    $('#openPub')&&($('#openPub').onclick=()=>{ publishPage(ME.name); setTimeout(()=>window.open(pageUrl(ME.slug),'_blank','noopener'),600); });
    $('#editBio').onclick=()=>openModal(`<h3>Edit bio</h3><label class="field" for="bio">Bio<textarea id="bio" maxlength="240">${esc(ME.bio||document.getElementById('bioText').textContent)}</textarea></label><p class="small muted" style="margin:0">HQ checks changes before they go live.</p><div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="saveBio">Send for approval</button></div>`,()=>{
      document.getElementById('saveBio').onclick=()=>{const bio=document.getElementById('bio').value.trim(); if(!bio){toast('Write your bio first.'); return;}
        if(!REAL) ME.bio=bio;
        S.approvals=S.approvals.filter(x=>!(x.k==='QHomeProp bio'&&x.a===ME.name));   // a newer bio replaces one still waiting
        S.approvals.unshift({id:Date.now(),k:'QHomeProp bio',t:'New bio for qhomeprop.my/'+ME.slug,by:ME.name,a:ME.name,bio,d:today()}); closeModal(); toast('Bio sent to HQ for approval.'); render();};});
  }
  if(r==='qhomeprop'){
    $$('[data-profile]').forEach(b=>b.onclick=()=>profileModal(false));
    $('#addLead')&&($('#addLead').onclick=()=>openModal(`<h3>Add lead</h3>
      <div class="grid g2"><label class="field" for="ldW">Buyer name<input id="ldW" placeholder="e.g. Encik Hafiz"></label><label class="field" for="ldP">Phone (optional)<input id="ldP" inputmode="tel" placeholder="012-345 6789"></label></div>
      <div class="grid g2"><label class="field" for="ldS">Where they came from<select id="ldS">${['WhatsApp','Phone call','Walk-in','Facebook','Instagram','TikTok','Referral','Enquiry form','Other'].map(s=>`<option>${s}</option>`).join('')}</select></label>
      <label class="field" for="ldL">About<select id="ldL"><option>General enquiry</option>${S.listings.filter(l=>l.owner===ME.name||(S.cobs||[]).some(q=>q.lid===l.id&&q.from===ME.name&&q.state==='approved')).map(l=>`<option>${esc(l.title)}</option>`).join('')}</select></label></div>
      <div class="grid g2"><label class="field" for="ldF">Follow up on (optional)<input id="ldF" type="date" min="${today()}"></label><label class="field" for="ldN">Note (optional)<input id="ldN" maxlength="300" placeholder="e.g. Budget RM500k, wants 3 rooms"></label></div>
      <div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="ldSave">Add lead</button></div>`,()=>{
      document.getElementById('ldSave').onclick=()=>{const who=document.getElementById('ldW').value.trim(); if(!who){toast('Add the buyer name first.'); return;}
        const ph=document.getElementById('ldP').value.trim(), nt=document.getElementById('ldN').value.trim();
        S.leadLog.push({i:Date.now(),a:ME.name,d:today(),s:document.getElementById('ldS').value,l:document.getElementById('ldL').value,who:ph?who+' · '+ph:who,ph,st:'New',fu:document.getElementById('ldF').value||'',notes:nt?[{d:today(),t:nt}]:[]}); closeModal(); toast('Lead added.'); render();};}));
  }
  if(r==='team'){
    $$('[data-ver]').forEach(b=>b.onclick=()=>{const v=S.verifs.find(v=>v.id==b.dataset.ver); if(verifyTask(v)) toast('Verified for '+v.a+'. +'+v.p+' points.'); render();});
    if(REAL) $('#leaderScan').onclick=()=>scanAgent();
    else $('#leaderScan').onclick=()=>openModal(`<h3>Scan agent QR</h3><div class="cam"><div class="frame"><div class="scan"></div></div></div><div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="simL">Simulate a scan (demo)</button></div>`,()=>{
      document.getElementById('simL').onclick=()=>{const team=new Set(S.agents.filter(a=>a[2]===LEADER_TEAM).map(a=>a[0])), pend=S.verifs.filter(v=>v.st==='pending'&&team.has(v.a));
        if(!pend.length){closeModal(); toast('No tasks are waiting for verification.'); return;}
        const who=pend[0].a, mine=pend.filter(v=>v.a===who);
        modal.innerHTML=`<h3>${esc(who)}</h3><p class="muted small" style="margin:0">Which task did ${esc(who.split(' ')[0])} complete?</p>${mine.map((v,i)=>`<label style="display:flex;gap:8px;align-items:center"><input type="radio" name="lt" value="${v.id}" ${i?'':'checked'}> ${esc(v.t)} · +${v.p}</label>`).join('')}<label class="field" for="ph">Photo evidence (optional)<input type="file" id="ph" accept="image/*"></label><div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="okL">Verify task</button></div>`;
        document.getElementById('okL').onclick=()=>{const id=(modal.querySelector('input[name=lt]:checked')||{}).value, v=S.verifs.find(v=>v.id==id); closeModal(); if(verifyTask(v)) toast('Verified for '+v.a+'. +'+v.p+' points'); render();};};});
  }
  if(r==='cms'){
    $$('[data-cmstab]').forEach(b=>b.onclick=()=>{cmsTab=b.dataset.cmstab; render();});
    const findSub=id=>S.subs.find(s=>s.id==id), findCh=id=>S.challenges.find(c=>c.id==id);
    $$('[data-subok]').forEach(b=>b.onclick=()=>{const s=findSub(b.dataset.subok); if(!s||s.state!=='pending') return; s.state='approved';
      const c=S.challenges.find(c=>c.name===s.ch), t=c&&c.tasks.find(t=>t.t===s.task); completeTask(s.agent,c||{id:s.ch},t||{t:s.task,pts:s.pts}); if(t&&s.agent===ME.name) t.sub='approved';
      toast(`Approved. +${s.pts} points for ${s.agent}.`); render();});
    $$('[data-subno]').forEach(b=>b.onclick=()=>{const s=findSub(b.dataset.subno);
      openModal(`<h3>Reject proof</h3><p class="muted small" style="margin:0">${esc(s.agent)} · ${esc(s.task)}</p><label class="field" for="rWhy">Reason the agent will see<input id="rWhy" value="Link doesn't show a QHomes listing. Please resubmit."></label><div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="rOk">Reject</button></div>`,()=>{
        document.getElementById('rOk').onclick=()=>{s.state='rejected'; const c=S.challenges.find(c=>c.name===s.ch), t=c&&c.tasks.find(t=>t.t===s.task); if(t&&s.agent===ME.name) t.sub='rejected'; closeModal(); toast(s.agent.split(' ')[0]+' can resubmit.'); render();};});});
    $('#newCh')&&($('#newCh').onclick=()=>openBuilder());
    $$('[data-chedit]').forEach(b=>b.onclick=()=>openBuilder(findCh(b.dataset.chedit)));
    $$('[data-chpub]').forEach(b=>b.onclick=()=>{const c=findCh(b.dataset.chpub); c.status='Live'; c.joined=S.agents.map(A).filter(a=>isActive(a)&&coversAgent(c,a)).length; toast(`${c.name} is live. ${c.joined} agents notified.`); render();});
    $$('[data-chend]').forEach(b=>b.onclick=()=>{const c=findCh(b.dataset.chend); c.status='Ended'; toast(`${c.name} ended. Final points are locked.`); render();});
    $$('[data-chdup]').forEach(b=>b.onclick=()=>{const c=findCh(b.dataset.chdup); openBuilder({...c,id:null,name:c.name.replace(/\s\d{4}$/,'')+' 2027',status:'Draft',tasks:c.tasks.map(t=>({...t,done:false,sub:null}))});});
    $$('[data-appr]').forEach(b=>b.onclick=()=>{approveItem(+b.dataset.appr); render();});
    $$('[data-decl]').forEach(b=>b.onclick=()=>{declineItem(+b.dataset.decl); render();});
    $('#agStatus')&&($('#agStatus').onchange=e=>{cmsAgF.status=e.target.value; render();});
    $('#agRole')&&($('#agRole').onchange=e=>{cmsAgF.role=e.target.value; render();});
    $('#agSort')&&($('#agSort').onchange=e=>{cmsAgF.sort=e.target.value; render();});
    $('#ldRange')&&($('#ldRange').onchange=e=>{if(RANGES.some(x=>x[0]===e.target.value)){cmsLeadR=rk(rangeOf(e.target.value)); render();}});
    $$('[data-scclr]').forEach(b=>b.onclick=()=>{cmsScope={...SCOPE0}; render();});
    $$('[data-sus]').forEach(b=>b.onclick=()=>{const a=S.agents[b.dataset.sus];
      if(REAL&&a[5]!=='Suspended') return openModal(`<h3>Suspend ${esc(a[0])}?</h3><p class="muted small" style="margin:0">They can still sign in, but only see a "suspended" page. Their QHomeProp page goes offline.</p>
        <label class="field" for="susWhy">Reason (they will see this)<input id="susWhy" placeholder="e.g. Attendance below the minimum for 3 months"></label>
        <div class="row"><button class="btn" data-close>Cancel</button><button class="btn danger" id="susOk">Suspend</button></div>`,()=>{
        document.getElementById('susOk').onclick=()=>{ a[5]='Suspended'; P(a[0]).susp={d:today(),why:document.getElementById('susWhy').value.trim()}; publishPage(a[0]); closeModal(); toast(a[0]+' suspended. Their QHomeProp page is offline.'); render(); };});
      if(REAL) delete P(a[0]).susp;
      a[5]=a[5]==='Suspended'?'Active':'Suspended'; publishPage(a[0]); toast(a[0]+(a[5]==='Suspended'?' suspended. Their QHomeProp page is offline.':' reactivated.')); render();});
    $$('[data-reset]').forEach(b=>b.onclick=()=>toast('Device session cleared. The agent can sign in on a new phone.'));
    $$('[data-up]').forEach(b=>b.onclick=()=>{const k=+b.dataset.up, ix=subIdx(S.lessons[k].sub), p=ix.indexOf(k); if(p>0){ moveLesson(ix[p-1],k); render(); showMoved(ix[p-1]); }});
    $$('[data-down]').forEach(b=>b.onclick=()=>{const k=+b.dataset.down, ix=subIdx(S.lessons[k].sub), p=ix.indexOf(k); if(p<ix.length-1){ moveLesson(k,ix[p+1]); render(); showMoved(ix[p+1]); }});
    $$('[data-addl]').forEach(b=>b.onclick=()=>{ cmsSubOpen=b.dataset.addl; lessonVideoModal(null,b.dataset.addl); });
    $$('[data-subtog]').forEach(b=>b.onclick=()=>{ cmsSubOpen=cmsSubOpen===b.dataset.subtog?null:b.dataset.subtog; render(); });
    $$('[data-subedit]').forEach(b=>b.onclick=()=>subjectModal(b.dataset.subedit));
    $('#subNew')&&($('#subNew').onclick=()=>subjectModal(null));
    $('#plImport')&&($('#plImport').onclick=()=>importPlaylistModal());
    $$('[data-ledit]').forEach(b=>b.onclick=()=>{ closeKmenus(); lessonEditModal(+b.dataset.ledit); });
    $$('[data-ldel]').forEach(b=>b.onclick=()=>{ closeKmenus(); lessonDeleteModal(+b.dataset.ldel); });
    $$('[data-kmenu]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); const pop=b.nextElementSibling, open=pop.hidden;
      closeKmenus(); if(open){ pop.hidden=false; b.setAttribute('aria-expanded','true'); pop.querySelector('button:not(:disabled)').focus(); } });
    $('#invite')&&($('#invite').onclick=()=>openModal(`<h3>Invite agent</h3><label class="field" for="iN">Full name<input id="iN"></label><label class="field" for="iP">Phone<input id="iP" inputmode="tel"></label><div class="grid g2"><label class="field" for="iB">Branch<select id="iB"><option>Bangi</option><option>Kajang</option><option>Shah Alam</option></select></label><label class="field" for="iR">Role<select id="iR"><option>New recruit</option><option>Agent</option><option>Team leader</option></select></label></div><div class="row"><button class="btn" data-close>Cancel</button><button class="btn primary" id="sendI">Send WhatsApp invite</button></div>`,()=>{document.getElementById('sendI').onclick=()=>{const n=document.getElementById('iN').value.trim()||'New agent'; const br=document.getElementById('iB').value, tm=(TEAMS.find(t=>t.branch===br)||{name:'Team Nur'}).name; S.agents.push([n,br,tm,document.getElementById('iR').value,0,'Invited',today()]); normAtt(); closeModal(); toast('Invite ready for '+n+'.'); render();};}));
    bindAccess(); if(cmsTab==='teams') bindTeams();
    if(cmsTab==='academy'&&ROLE==='hq'&&S.lessons.some(l=>l.yt&&!l.secs&&!DUR_TRIED.has(l.yt))) setTimeout(fillDurations,300);
    $$('[data-vid]').forEach(b=>b.onclick=()=>lessonVideoModal(+b.dataset.vid));
    $$('[data-vprev]').forEach(b=>b.onclick=()=>{ const k=+b.dataset.vprev, l=S.lessons[k], s=lessonSrc(l); if(!s||s.kind==='missing') return;
      if(s.kind==='url'){ window.open(s.url,'_blank','noopener'); return; }
      openModal(`<h3>Preview · Lesson ${k+1}</h3><p class="muted small" style="margin:0 0 10px">${esc(l.t)} · HQ preview, skipping allowed and nothing is counted</p>
        <div class="player vid">${s.kind==='yt'?`<iframe src="https://www.youtube-nocookie.com/embed/${s.id}?rel=0&modestbranding=1&playsinline=1" title="Lesson video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`:`<video src="${s.url}" controls playsinline></video>`}</div>
        <div class="row"><button class="btn primary" data-close>Close</button></div>`,null,true); });
    const cv=$('#venueQr'); if(cv){ const ev=REAL?todaysEvents()[qrSel]:{t:(X.next&&X.next[0]&&X.next[0].t)||'Saturday roadshow',k:'QHomes'}; if(ev) rotQR(cv,()=>venueCode(ev),'qrCount'); }
  }
}
function taskRow(t){t=t||{t:'',type:'link',pts:20,trig:TRIGS[0]};
  return `<div class="trow"><input class="tn" placeholder="e.g. Post a listing video on TikTok" value="${esc(t.t)}" aria-label="Task name">
  <select class="tt" aria-label="How agents prove it">${TYPE_OPTS.map(o=>`<option value="${o[0]}" ${o[0]===t.type?'selected':''}>${o[1]}</option>`).join('')}</select>
  <input class="tp num" type="number" min="5" step="5" value="${t.pts}" aria-label="Points">
  <button type="button" class="btn sm ghost tx" aria-label="Remove task">✕</button>
  <select class="tg" aria-label="What ticks it automatically" ${t.type==='auto'?'':'hidden'}>${TRIGS.map(x=>`<option value="${x}" ${x===t.trig?'selected':''}>Ticks when: ${x}</option>`).join('')}</select></div>`;}
function openBuilder(c){
  const isNew=!c||!c.id; c=c||{name:'',start:REAL?today():'2026-12-01',end:REAL?addD(today(),30):'2026-12-31',scope:'All branches',reward:'',status:'Draft',tasks:[{t:'Attend the kick-off meeting',type:'venue',pts:20},{t:'Post a listing video on TikTok or Instagram',type:'link',pts:30}]};
  const scopes=REAL?['All branches',...BRANCHES.map(b=>b+' branch'),...TEAMS.map(t=>t.name)]:['All branches','Bangi branch','Kajang branch','Shah Alam branch','Team Nur','Team Jaya','Team Bistari'];
  openModal(`<h3>${isNew?'New challenge':'Edit challenge'}</h3>
    <label class="field" for="cName">Challenge name<input id="cName" value="${esc(c.name)}" placeholder="e.g. December Listing Sprint"></label>
    <div class="grid g2"><label class="field" for="cStart">Starts<input id="cStart" type="date" value="${c.start}"></label><label class="field" for="cEnd">Ends<input id="cEnd" type="date" value="${c.end}"></label></div>
    <div class="grid g2"><label class="field" for="cScope">Who joins<select id="cScope">${scopes.map(s=>`<option ${s===c.scope?'selected':''}>${s}</option>`).join('')}</select></label><label class="field" for="cReward">Reward<input id="cReward" value="${esc(c.reward)}" placeholder="e.g. Top 10 win a Hatyai trip"></label></div>
    <div class="field">Tasks and how agents prove them<div id="tRows" style="display:flex;flex-direction:column;gap:10px">${c.tasks.map(taskRow).join('')}</div>
      <button type="button" class="btn sm" id="addT" style="align-self:flex-start">+ Add task</button></div>
    <p class="small muted" style="margin:0">Photo and link tasks go to "Proof to review" before points are given.</p>
    <p class="small" id="cErr" style="margin:0;color:var(--bad)"></p>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn" id="cDraft">Save draft</button><button class="btn primary" id="cPub">${c.status==='Live'?'Save changes':'Publish to agents'}</button></div>`,()=>{
    const rows=document.getElementById('tRows');
    const wire=()=>rows.querySelectorAll('.trow').forEach(r=>{r.querySelector('.tt').onchange=e=>{r.querySelector('.tg').hidden=e.target.value!=='auto';}; r.querySelector('.tx').onclick=()=>{ if(rows.children.length>1) r.remove(); };});
    wire();
    document.getElementById('addT').onclick=()=>{rows.insertAdjacentHTML('beforeend',taskRow()); wire(); rows.lastElementChild.querySelector('.tn').focus();};
    const save=status=>{
      const g=id=>document.getElementById(id).value.trim(), err=document.getElementById('cErr');
      const tasks=[...rows.querySelectorAll('.trow')].map(r=>{const name=r.querySelector('.tn').value.trim(), old=(c.tasks||[]).find(t=>t.t===name)||{};
        return {...old,t:name,type:r.querySelector('.tt').value,pts:+r.querySelector('.tp').value||10,trig:r.querySelector('.tt').value==='auto'?r.querySelector('.tg').value:undefined,done:!!old.done,sub:old.sub||null};}).filter(t=>t.t);
      if(!g('cName')){err.textContent='Give the challenge a name.'; return;}
      if(!tasks.length){err.textContent='Add at least one task.'; return;}
      if(g('cEnd')<g('cStart')){err.textContent='The end date is before the start date.'; return;}
      const data={name:g('cName'),start:g('cStart'),end:g('cEnd'),scope:g('cScope'),reward:g('cReward'),tasks};
      if(isNew){ const joined=status!=='Live'?0:REAL?S.agents.map(A).filter(a=>isActive(a)&&coversAgent(data,a)).length:(data.scope==='All branches'?126:data.scope.startsWith('Team')?9:42);
        S.challenges.unshift({id:Date.now(),status,joined,...data}); }
      else { Object.assign(c,data); if(c.status!=='Live') c.status=status; if(c===S.challenges[0]) S.tasks=c.tasks; }
      closeModal(); toast(status==='Live'?`${data.name} is live. Agents can see it now.`:`${data.name} saved as a draft.`); render();};
    document.getElementById('cDraft').onclick=()=>save(c.status==='Live'?'Live':'Draft');
    document.getElementById('cPub').onclick=()=>save('Live');
  }, true);
}
function splitControl(){return `<div class="field">Your share of the commission<div style="display:flex;align-items:center;gap:12px"><input type="range" id="split" min="30" max="70" step="5" value="50" style="flex:1"><b class="num" id="splitVal" style="min-width:90px;text-align:right">50 / 50</b></div><span class="small muted">You / listing agent. Must add up to 100%.</span></div>`;}
// Real accounts: an agent or leader adds their REN number and phone (asked once on first sign-in, editable later)
function profileModal(first){
  openModal(`<h3>${first?'Welcome, '+esc(ME.first)+'. One quick step':'Edit profile'}</h3>
    <p class="muted small" style="margin:0">${first?'Add these so they show on your QHomeProp page, business card and co-broke requests.':'These show on your QHomeProp page, business card and co-broke requests.'}</p>
    <div style="display:flex;gap:14px;align-items:center"><div class="pfpic" id="pfPic">${ME.pic?phTag(ME.pic,false,ME.name):esc(ME.initials||'')}</div><div style="display:grid;gap:4px"><label class="btn sm" style="cursor:pointer;justify-self:start">${ME.pic?'Change photo':'Add a profile photo'}<input type="file" id="pfPicF" accept="image/*" hidden></label><span class="small muted" id="pfPicMsg">A clear face photo. It shows on your public page.${REAL?'':' (Saved on real accounts only.)'}</span></div></div>
    <label class="field" for="pfRen">REN number<input id="pfRen" value="${esc(ME.ren||'')}" placeholder="e.g. REN 12345" autocomplete="off"></label>
    <label class="field" for="pfPh">Phone (WhatsApp)<input id="pfPh" value="${esc(ME.phone||'')}" inputmode="tel" placeholder="e.g. 012-345 6789"></label>
    <p class="small" id="pfErr" style="margin:0;color:var(--bad)"></p>
    <div class="row">${first?'<button class="btn" data-close>Later</button>':'<button class="btn" data-close>Cancel</button>'}<button class="btn primary" id="pfSave">Save</button></div>`,()=>{
    let pic=ME.pic||'';
    document.getElementById('pfPicF').onchange=async e=>{ const f=e.target.files[0], m=document.getElementById('pfPicMsg'); if(!f) return; m.textContent='Uploading…';
      try{ pic=await savePhoto(f,800); const box=document.getElementById('pfPic'); box.innerHTML=phTag(pic,false,ME.name); fillPhotos(box); m.textContent='Photo ready. Press Save to keep it.'; m.style.color=''; }catch(er){ m.textContent=er.message; m.style.color='var(--bad)'; } };
    document.getElementById('pfSave').onclick=()=>{
      const ren=document.getElementById('pfRen').value.trim(), ph=document.getElementById('pfPh').value.trim(), err=document.getElementById('pfErr');
      if(!ren){ err.textContent='Add your REN number.'; return; }
      if(ph.replace(/\D/g,'').length<9){ err.textContent='Add a phone number with at least 9 digits.'; return; }
      const p=myP(); p.ren=ren; p.phone=ph; ME.ren=ren; ME.phone=ph; if(pic){ p.pic=pic; ME.pic=pic; }
      if(X.card&&X.card.status==='draft'){ X.card.ren=ren; X.card.phone=ph; }
      closeModal(); toast('Profile saved.'); render(); };
  });
}
function bindSplit(){const s=document.getElementById('split'),v=document.getElementById('splitVal'); s.oninput=()=>v.textContent=s.value+' / '+(100-s.value);}
function bindLogin(){
  document.getElementById('loginForm').onsubmit=e=>{e.preventDefault(); toast('Signed in with Google as aina.rahman@gmail.com'); location.hash='#dashboard';};
}
