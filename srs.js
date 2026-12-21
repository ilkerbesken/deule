// Spaced repetition for "Benim kelimelerim" (shared by the home page and the story pages).
// Stored in this browser only: localStorage key "srs-v1".
// A card climbs boxes 0→1→2→3→4; the wait before its next review is INTERVALS[box] days.
// "Biliyordum" moves it up one box, "Zorlandım" sends it back to box 0.
(function(){
const KEY='srs-v1';
const INTERVALS=[1,3,7,14,30];
const pad=n=>String(n).padStart(2,'0');
function day(d){d=d||new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function addDays(n){const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+n);return day(d)}
function load(){try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&v.cards)return v}catch(e){}return {cards:{}}}
function save(s){try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){}}

// card: {id, story, file, title, i, word, sent, at, len, g:{tr,en,…}, box, due, added, seen}
function upsert(s,c){
  const old=s.cards[c.id];
  if(old){Object.assign(old,{word:c.word,sent:c.sent,at:c.at,len:c.len,title:c.title,file:c.file,g:Object.assign({},old.g,c.g)});return false}
  s.cards[c.id]=Object.assign({box:0,due:addDays(INTERVALS[0]),added:day(),seen:0},c);return true;
}
function remove(s,id){delete s.cards[id];(s.gone=s.gone||{})[id]=1}
// days with at least one reviewed card: s.days = {"2026-12-19": 7, …}
function logDay(s){const t=day();(s.days=s.days||{})[t]=(s.days[t]||0)+1}
function practice(){const s=load();logDay(s);save(s)}
function streak(){
  const d=load().days||{},has=k=>(d[k]||0)>0,today=has(day());
  let cur=0;for(let i=today?0:1;has(addDays(-i));i++)cur++;
  const keys=Object.keys(d).filter(has).sort();let best=0,run=0,prev=null;
  for(const k of keys){const [y,m,dd]=k.split('-').map(Number),t=Date.UTC(y,m-1,dd)/864e5;run=prev!==null&&t-prev===1?run+1:1;prev=t;if(run>best)best=run}
  const week=[];for(let i=6;i>=0;i--){const k=addDays(-i);week.push({d:k,n:d[k]||0})}
  return {cur,best:Math.max(best,cur),today,week,todayN:d[day()]||0};
}
// gap exercises from stories you opened (s.gaps), scheduled like cards; first due 2 days after the story was opened
function upsertGap(s,g){
  const gs=s.gaps||(s.gaps={}),old=gs[g.id];
  if(old){const keep={box:old.box,due:old.due,added:old.added,seen:old.seen,last:old.last};gs[g.id]=Object.assign({},g,keep);return false}
  gs[g.id]=Object.assign({box:0,due:addDays(2),added:day(),seen:0},g);return true;
}
function gaps(){return Object.values(load().gaps||{})}
// fromBox: the answer of this review is being changed; count again from that box, without counting the day twice
function answer(id,knew,fromBox){
  const s=load(),c=s.cards[id]||(s.gaps||{})[id];if(!c)return;
  if(fromBox===undefined)logDay(s);else c.box=fromBox;
  c.box=knew?Math.min(c.box+1,INTERVALS.length-1):0;
  c.due=addDays(INTERVALS[c.box]);c.seen=(c.seen||0)+1;c.last=day();
  save(s);
}
function all(){return Object.values(load().cards)}
function items(){return all().concat(gaps())}
function due(){const t=day();return items().filter(c=>c.due<=t).sort((a,b)=>a.due<b.due?-1:a.due>b.due?1:a.box-b.box)}
function nextDue(){const t=day();const f=items().filter(c=>c.due>t).map(c=>c.due).sort();return f[0]||null}

window.SRS={KEY,INTERVALS,day,addDays,load,save,upsert,remove,answer,practice,streak,all,gaps,items,upsertGap,due,nextDue};
})();
