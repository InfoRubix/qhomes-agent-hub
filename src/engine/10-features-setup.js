/* ===================== Additional features (Dec 2026) ===================== */
Object.assign(ICON,{
  cal:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  door:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 21h16M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17"/><circle cx="14.5" cy="12" r="1" fill="currentColor"/></svg>',
  idcard:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 16.5c.8-1.6 2-2.3 3.5-2.3s2.7.7 3.5 2.3M14 10h4M14 13h3"/></svg>',
  pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>'
});
NAV[0].items.splice(4,0,['attendance','Events & attendance','pin'],['takwim','Takwim','cal'],['rooms','Meeting rooms','door'],['requests','Card & baju','idcard']);
Object.assign(TITLES,{attendance:['Events & attendance','2026 record · '+ME.team],takwim:['Takwim','QHomes and manager programs by quarter'],rooms:['Meeting rooms','Bangi branch'],requests:['Business card & baju','Requests to your manager']});

// Titles that depend on who is signed in (real accounts); test accounts keep the fixed ones
function titleOf(r){
  const t=TITLES[r]||['','']; if(!REAL) return t;
  const br=ME.branch?ME.branch+' branch':'', tm=ROLE==='leader'?LEADER_TEAM:ME.team;
  const map={dashboard:ROLE==='hq'?'Whole company':[br,tm].filter(Boolean).join(' · '),team:'Leader view · '+(tm||'no team yet'),attendance:today().slice(0,4)+' record'+(tm?' · '+tm:''),rooms:ROLE==='hq'?'All branches':br||'Your branch',challenges:'Live challenges',cms:'QHomes HQ'};
  return r in map?[t[0],map[r]]:t;
}
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const KCHIP={QHomes:'navy',Manager:'gold',Monday:'info',Friday:'warn'};
const KNAME={QHomes:'QHomes Program',Manager:"Manager's Program",Monday:'Monday Circle',Friday:'Friday Gathering'};
const TPL={navy:'Navy Classic',gold:'Gold Premium',white:'Clean White'};
const BAJU_STEPS=['Submitted','Manager approved','Sent to Media','Printing','Ready to collect'];

const X={quarter:Math.floor(new Date().getMonth()/3)+1,day:0,checked:{},monthShown:false,awards:null,programs:[],next:[],rooms:[],bookings:[],card:null,cardOthers:[],baju:[],bajuOthers:[],nudged:{}};

