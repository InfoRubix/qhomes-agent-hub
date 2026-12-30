/* ---------- Meeting rooms ---------- */
function vRooms(){
  const day=addD(today(),X.day), hrs=[9,10,11,12,13,14,15,16,17], bk=X.bookings.filter(b=>b.date===day);
  const lbl=h=>`${h>12?h-12:h}:00 ${h>=12?'pm':'am'}`;
  const manage=ROLE==='hq'&&REAL?`<div class="card"><div class="hd"><h3>Rooms</h3><span class="small muted">Only HQ sees this</span></div>
    <ul class="list-reset">${X.rooms.map(r=>`<li class="task"><span class="tname"><b style="font-weight:600">${esc(r.n)}</b><div class="small muted">${r.cap} people</div></span><button class="btn sm dangerline" data-rmdel="${esc(r.id)}">Remove</button></li>`).join('')||'<li class="small muted">No rooms yet.</li>'}</ul>
    <div class="accform" style="grid-template-columns:minmax(0,1.4fr) minmax(0,.6fr) auto;margin-top:12px"><label class="field" for="rmN">Room name<input id="rmN" placeholder="e.g. Bilik Mesyuarat A"></label><label class="field" for="rmC">People<input id="rmC" type="number" min="1" max="100" value="6"></label><button class="btn primary" id="rmAdd">Add room</button></div></div>`:'';
  if(!X.rooms.length) return `${manage}<div class="card"><h3>No meeting rooms yet</h3><p class="muted" style="margin:6px 0 0">${ROLE==='hq'&&REAL?'Add the office rooms above. Agents can then book them here.':'HQ hasn\'t added the office meeting rooms yet.'}</p></div>`;
  let cells='<div class="rg-h" style="grid-column:1;grid-row:1"></div>'+X.rooms.map((r,ci)=>`<div class="rg-h" style="grid-column:${ci+2};grid-row:1"><b>${esc(r.n)}</b><span class="small muted">${r.cap} people</span></div>`).join('');
  hrs.forEach((h,hi)=>{
    cells+=`<div class="rg-t num" style="grid-column:1;grid-row:${hi+2}">${lbl(h)}</div>`;
    X.rooms.forEach((r,ci)=>{
      const b=bk.find(b=>b.room===r.id&&h>=b.h&&h<b.h+b.len); if(b&&b.h!==h) return;
      const pos=`grid-column:${ci+2};grid-row:${hi+2}${b?' / span '+Math.min(b.len,18-b.h):''}`;
      cells+=b?`<div class="slot taken ${b.who===ME.name&&!b.hq?'mine':''} ${b.hq?'hq':''}" style="${pos}"><b>${esc(b.who)}</b><span>${esc(b.why)}</span><span class="num">${lbl(b.h)} to ${lbl(b.h+b.len)}</span></div>`
              :`<button class="slot free" style="${pos}" data-book="${esc(r.id)}|${h}" aria-label="Book ${esc(r.n)} at ${lbl(h)}">+ Book</button>`;
    });
  });
  const mine=X.bookings.filter(b=>b.who===ME.name&&!b.hq&&b.date>=today()).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.h-b.h);
  return `${manage}<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div class="tabs" style="flex:1;min-width:0">${['Today','Tomorrow'].map((d,i)=>`<button class="tab ${X.day===i?'on':''}" data-day="${i}">${d}</button>`).join('')}</div>
    <span class="small muted">Tap a free slot to book. Bookings nobody checks in to are released after 15 minutes.</span></div>
  <div class="split"><div class="card rg-wrap"><div class="rg">${cells}</div></div>
    <div class="card"><div class="hd"><h3>My bookings</h3></div><ul class="list-reset">${mine.map(b=>{const i=X.bookings.indexOf(b), r=X.rooms.find(r=>r.id===b.room)||{n:'Room removed'};
      return `<li class="task"><span class="tname"><b style="font-weight:600">${esc(r.n)}</b><div class="small muted">${b.date===today()?'Today':b.date===addD(today(),1)?'Tomorrow':fmtD(b.date)} · ${lbl(b.h)} to ${lbl(b.h+b.len)} · ${esc(b.why)}</div></span>${b.in?'<span class="chip good">Checked in</span>':b.date===today()?`<button class="btn sm primary" data-bkin="${i}">Check in</button>`:''}<button class="btn sm ghost" data-bkx="${i}">Cancel</button></li>`;}).join('')||'<li class="small muted">No bookings yet.</li>'}</ul></div></div>`;
}

