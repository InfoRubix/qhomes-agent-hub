/* ---------- App data: filled from Firestore (app/live) after sign-in ---------- */
const ME = {name:'', first:'', ren:'', phone:'', branch:'', team:'', slug:'', initials:'', bio:'', pic:''};

const S = {v:3,real:true,seedDate:'',lessons:[],current:0,quizPassed:{},listings:[],tasks:[],agents:[],approvals:[],challenges:[],subs:[],
  leadLog:[],events:[],att:{},checkHow:{},verifs:[],pointLog:[],people:{},cobs:[],deals:[],org:{branches:[],teams:[]},rules:{turn:15,min:3,mon:60},awards:null};

const rm = (n,rent) => 'RM' + n.toLocaleString('en-MY') + (rent?'/mo':'');
const esc = s => String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const doneCount = () => S.lessons.filter(l=>l.prog>=90 && (!l.quiz || S.quizPassed[S.lessons.indexOf(l)])).length;
const MY_SCOPES=[];
const TODAY='2026-11-19';
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmtD = d => `${+d.slice(8)} ${MON[+d.slice(5,7)-1]} ${d.slice(0,4)}`;
const dayN = (a,b) => Math.round((Date.parse(b)-Date.parse(a))/864e5)+1;
const liveForMe = () => S.challenges.filter(c=>c.status==='Live' && MY_SCOPES.includes(c.scope));
const myPts = () => livePts(ME.name);

