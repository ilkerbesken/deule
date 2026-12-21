// Runs at the end of each story page in the app: turns the words you underline into review cards.
// Uses the story page's own globals: STORY, words, marks, render, toggleMark (and glossFor, DL in multilingual stories).
(function(){
if(!window.SRS||typeof words==='undefined'||typeof marks==='undefined')return;
const LANGS=['tr','en','es','ru'];
const file='geschichten/'+decodeURIComponent(location.pathname.split('/').pop()||'');
const title=(document.querySelector('main h1')||{}).textContent||document.title;

// the sentence around word element w, and where the word sits in it
function sentenceOf(w){
  const p=w.closest('p');if(!p)return {sent:w.textContent,at:0,len:w.textContent.length};
  let text='',at=-1;
  (function walk(n){for(const c of n.childNodes){if(c===w)at=text.length;if(c.nodeType===3)text+=c.nodeValue;else walk(c)}})(p);
  if(at<0)return {sent:w.textContent,at:0,len:w.textContent.length};
  const end=/[.!?…]["“”»)]*(\s|$)/g;let start=0,stop=text.length,m;
  while((m=end.exec(text))){const e=m.index+m[0].length;if(e<=at)start=e;else{stop=e;break}}
  const raw=text.slice(start,stop),lead=raw.length-raw.trimStart().length;
  return {sent:raw.trim(),at:at-start-lead,len:w.textContent.length};
}
function glosses(w,fallback){
  const g={};
  if(typeof glossFor==='function'&&typeof DL!=='undefined'){for(const l of LANGS){const v=glossFor(w,l);if(v)g[l]=v}}
  else{const v=w.dataset.gi||w.dataset.g||fallback;if(v)g.tr=v}
  if(!g.tr&&fallback)g.tr=fallback;
  return g;
}
function cardFor(m){
  const w=words[m.i];if(!w)return null;
  return Object.assign({id:STORY+'-'+m.i,story:STORY,file,title,i:m.i,word:w.textContent,g:glosses(w,m.gloss)},sentenceOf(w));
}
// add a card for every underlined word (never removes here: marks may still be loading)
function sync(extra){
  const s=SRS.load();let ch=false;
  const gone=s.gone||(s.gone={});
  for(const m of marks.values()){const c=cardFor(m);if(!c)continue;delete gone[c.id];if(SRS.upsert(s,c))ch=true}
  for(const m of extra||[]){const c=cardFor(m);if(c&&!gone[c.id]&&SRS.upsert(s,c))ch=true}
  SRS.save(s);
}
// words already in kelimeler.js (marked earlier on the computer) become cards too
function fromFile(){const st=(((window.KELIMELER||{}).stories)||{})[STORY];return st&&st.m||[]}

const r0=render;render=function(){const out=r0.apply(this,arguments);try{sync()}catch(e){}return out};
if(typeof toggleMark==='function'){
  const t0=toggleMark;toggleMark=async function(w){
    const i=+w.dataset.i,was=marks.has(i);const out=await t0.apply(this,arguments);
    try{if(was&&!marks.has(i)){const s=SRS.load();SRS.remove(s,STORY+'-'+i);SRS.save(s)}else sync()}catch(e){}
    return out};
}
// --- gap exercises (2.3): yellow passages → put the words in order (or recall them); underlined words → pick the right word
function textRange(p,el){let text='',a=-1,b=-1;(function walk(n){for(const c of n.childNodes){if(c===el)a=text.length;if(c.nodeType===3)text+=c.nodeValue;else walk(c);if(c===el)b=text.length}})(p);return {text,a,b}}
function sentenceAround(text,a,b){const end=/[.!?…]["“”»)]*(\s|$)/g;let st=0,sp=text.length,m;
  while((m=end.exec(text))){const e=m.index+m[0].length;if(e<=a)st=e;else if(e>=b){sp=e;break}}
  const raw=text.slice(st,sp),lead=raw.length-raw.trimStart().length;return {sent:raw.trim(),at:a-st-lead,len:b-a}}
function ruleTitles(k){const t={};if(typeof RULES!=='undefined'&&RULES[k])t.tr=RULES[k][0];
  if(typeof RL!=='undefined')for(const l in RL){if(RL[l]&&RL[l][k])t[l]=RL[l][k][0]}return t}
function harvest(){
  const s=SRS.load(),st=document.getElementById('story');if(!st)return;
  let n=0;
  [...st.querySelectorAll('.hl')].slice(0,12).forEach((h,k)=>{const p=h.closest('p');if(!p)return;
    const r=textRange(p,h);if(r.a<0)return;const se=sentenceAround(r.text,r.a,r.b);const ans=se.sent.substr(se.at,se.len).trim();if(!ans)return;
    const toks=ans.split(/\s+/);
    SRS.upsertGap(s,{id:'gap-'+STORY+'-h'+k,type:'gap',kind:toks.length>=3&&toks.length<=14?'order':'recall',story:STORY,file,title,sent:se.sent,at:se.at,len:se.len,ans,hint:ruleTitles(h.dataset.rule)});n++});
  const ul=[...st.querySelectorAll('.w.ul')],seen=new Set(),forms=[];
  ul.forEach(w=>{const k=w.textContent.toLowerCase();if(!seen.has(k)){seen.add(k);forms.push(w)}});
  forms.slice(0,12).forEach(w=>{const p=w.closest('p');if(!p)return;const r=textRange(p,w),se=sentenceAround(r.text,r.a,r.b);
    const others=forms.filter(x=>x!==w).map(x=>x.textContent);
    const opts=[];while(others.length&&opts.length<3){opts.push(others.splice(Math.floor(Math.random()*others.length),1)[0])}
    SRS.upsertGap(s,{id:'gap-'+STORY+'-v'+w.dataset.i,type:'gap',kind:opts.length>=2?'choice':'recall',story:STORY,file,title,sent:se.sent,at:se.at,len:se.len,ans:w.textContent,opts,hint:glosses(w,'')})});
  SRS.save(s);
}
if(window.name!=='import-sync'){try{harvest()}catch(e){}}  /* not when the home page only syncs imported words */
try{sync(fromFile())}catch(e){}
if(!window.KELIMELER){const sc=document.createElement('script');sc.src='kelimeler.js';sc.onload=()=>{try{sync(fromFile())}catch(e){}};document.head.appendChild(sc)}
})();
