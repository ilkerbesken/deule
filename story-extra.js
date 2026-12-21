// Runs at the end of each story page in the app.
// 2.4 "Listen and repeat": the story is read sentence by sentence, with a pause after each one to say it yourself.
// 2.5 "Short writing task": 2–3 sentences with the module's grammar, kept in this browser; Claude can correct them when online.
(function(){
const L=(()=>{try{return localStorage.getItem('lang')||'tr'}catch(e){return 'tr'}})();
const T={
 tr:{btn:'Dinle ve tekrar et',now:'Şimdi sen söyle',listen:'Dinle…',prev:'Önceki',next:'Sonraki',play:'Başlat',pause:'Duraklat',slow:'Yavaş',close:'Kapat',
   noVoice:'Bu cihazda Almanca ses bulunamadı.',done:'Hikâyenin sonuna geldin.',
   wH:'Kısa yazma görevi',wP:'Bu modülün konusunu kullanarak 2–3 cümle yaz. Hikâyedeki yapılardan en az birini dene:',wPh:'Buraya Almanca yaz…',
   saved:'Bu cihazda kaydedildi.',ask:'Claude düzeltsin',asking:'Claude okuyor…',noAsk:'Düzeltme şu an kullanılamıyor (çevrimdışı ya da izin yok).',
   prompt:'Türkçe açıkla.',fbH:'Claude\'un notları'},
 en:{btn:'Listen and repeat',now:'Now you say it',listen:'Listen…',prev:'Previous',next:'Next',play:'Start',pause:'Pause',slow:'Slow',close:'Close',
   noVoice:'No German voice was found on this device.',done:'You reached the end of the story.',
   wH:'Short writing task',wP:'Write 2–3 sentences using this module’s topic. Try at least one of the structures from the story:',wPh:'Write in German here…',
   saved:'Saved on this device.',ask:'Ask Claude to correct',asking:'Claude is reading…',noAsk:'Correction isn’t available right now (offline or not allowed).',
   prompt:'Explain in English.',fbH:'Claude’s notes'},
 es:{btn:'Escuchar y repetir',now:'Ahora dilo tú',listen:'Escucha…',prev:'Anterior',next:'Siguiente',play:'Empezar',pause:'Pausa',slow:'Lento',close:'Cerrar',
   noVoice:'No se encontró una voz alemana en este dispositivo.',done:'Has llegado al final de la historia.',
   wH:'Tarea de escritura breve',wP:'Escribe 2–3 frases con el tema de este módulo. Prueba al menos una de las estructuras de la historia:',wPh:'Escribe aquí en alemán…',
   saved:'Guardado en este dispositivo.',ask:'Que Claude lo corrija',asking:'Claude está leyendo…',noAsk:'La corrección no está disponible ahora (sin conexión o sin permiso).',
   prompt:'Explica en español.',fbH:'Notas de Claude'},
 ru:{btn:'Слушать и повторять',now:'Теперь скажите сами',listen:'Слушайте…',prev:'Назад',next:'Дальше',play:'Старт',pause:'Пауза',slow:'Медленно',close:'Закрыть',
   noVoice:'На этом устройстве не найден немецкий голос.',done:'Вы дошли до конца рассказа.',
   wH:'Короткое письменное задание',wP:'Напишите 2–3 предложения на тему этого модуля. Попробуйте хотя бы одну конструкцию из рассказа:',wPh:'Пишите здесь по-немецки…',
   saved:'Сохранено на этом устройстве.',ask:'Попросить Claude исправить',asking:'Claude читает…',noAsk:'Исправление сейчас недоступно (нет сети или разрешения).',
   prompt:'Объясни по-русски.',fbH:'Заметки Claude'}}[L]||null;
if(!T)return;
const SID=typeof STORY!=='undefined'?STORY:location.pathname;
const css=document.createElement('style');css.textContent=`
#shadow{position:fixed;inset:0;z-index:50;background:var(--bg);display:flex;flex-direction:column;padding:max(20px,env(safe-area-inset-top)) max(18px,env(safe-area-inset-right)) max(20px,env(safe-area-inset-bottom)) max(18px,env(safe-area-inset-left))}
#shadow[hidden]{display:none}
#shadow .top{display:flex;justify-content:space-between;align-items:center;font:600 14px var(--f-ui);color:var(--muted)}
#shadow .mid{flex:1;display:flex;flex-direction:column;justify-content:center;gap:18px;max-width:680px;width:100%;margin:0 auto}
#shadow .s{font:600 clamp(22px,5.5vw,32px)/1.4 var(--f-text);color:var(--ink);margin:0}
#shadow .st{font:600 15px var(--f-ui);color:var(--accent);min-height:22px;margin:0}
#shadow .pb{height:6px;border-radius:6px;background:var(--line);overflow:hidden}#shadow .pb i{display:block;height:100%;width:0;background:var(--accent)}
#shadow .ctl{display:grid;grid-template-columns:1fr 1.4fr 1fr;gap:10px;max-width:680px;width:100%;margin:0 auto}
#shadow button{font:600 16px var(--f-ui);min-height:52px;border-radius:12px;border:1px solid var(--line);background:var(--paper);color:var(--ink);cursor:pointer}
#shadow button.main{background:var(--accent);border-color:var(--accent);color:var(--paper)}
#shadow label{display:flex;align-items:center;gap:8px;font:15px var(--f-ui);color:var(--ink);justify-content:center;margin-top:12px}
#shadow .x{min-height:44px;padding:0 14px}
.wtask{background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:16px;margin-top:20px;font-family:var(--f-ui)}
.wtask h3{font:600 20px var(--f-text);margin:0 0 6px}.wtask p{margin:0 0 10px;color:var(--muted);font-size:15px;line-height:1.5}
.wtask ul{margin:0 0 12px;padding-inline-start:20px;font-size:14px;line-height:1.6}
.wtask textarea{width:100%;min-height:130px;font:17px/1.55 var(--f-text);padding:12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);box-sizing:border-box}
.wtask .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:10px}
.wtask .row button{font:600 15px var(--f-ui);min-height:44px;padding:0 16px;border-radius:10px;border:0;background:var(--accent);color:var(--paper);cursor:pointer}
.wtask .row button:disabled{opacity:.5}
.wtask .row small{color:var(--muted);font-size:13px}
.wtask .fb{white-space:pre-wrap;background:var(--bg);border-radius:10px;padding:12px;margin-top:12px;font-size:15px;line-height:1.55}
.wtask .fb b{display:block;margin-bottom:4px}`;
document.head.appendChild(css);

/* ---------- 2.4 listen and repeat ---------- */
const story=document.getElementById('story');
function sentences(){const out=[];if(!story)return out;
  story.querySelectorAll('p').forEach(p=>{const t=p.textContent.replace(/\s+/g,' ').trim();
    (t.match(/[^.!?…]+[.!?…]+["“”»)]*|[^.!?…]+$/g)||[]).forEach(s=>{s=s.trim();if(s)out.push(s)})});return out}
const S=sentences();
if(S.length&&'speechSynthesis' in window){
  const ov=document.createElement('div');ov.id='shadow';ov.hidden=true;ov.setAttribute('role','dialog');ov.setAttribute('aria-label',T.btn);
  ov.innerHTML=`<div class="top"><span id="sh-n"></span><button type="button" class="x" id="sh-x">${T.close}</button></div>
   <div class="mid"><p class="s" id="sh-s" lang="de"></p><p class="st" id="sh-st" aria-live="polite"></p><div class="pb"><i id="sh-pb"></i></div></div>
   <div class="ctl"><button type="button" id="sh-p">${T.prev}</button><button type="button" class="main" id="sh-go">${T.play}</button><button type="button" id="sh-n2">${T.next}</button></div>
   <label><input type="checkbox" id="sh-slow"> ${T.slow}</label>`;
  document.body.appendChild(ov);
  const $=id=>document.getElementById(id);
  let k=0,run=false,timer=null,anim=null,gen=0;
  try{k=Math.min(+localStorage.getItem('shadow-'+SID)||0,S.length-1)}catch(e){}
  const voice=()=>speechSynthesis.getVoices().find(v=>/^de/i.test(v.lang));
  function show(){$('sh-s').textContent=S[k];$('sh-n').textContent=(k+1)+' / '+S.length;$('sh-go').textContent=run?T.pause:T.play;try{localStorage.setItem('shadow-'+SID,k)}catch(e){}}
  function stop(){run=false;gen++;clearTimeout(timer);cancelAnimationFrame(anim);speechSynthesis.cancel();$('sh-pb').style.width='0';$('sh-st').textContent='';show()}
  function step(){
    const my=++gen;show();$('sh-st').textContent=T.listen;$('sh-pb').style.width='0';
    const u=new SpeechSynthesisUtterance(S[k]);u.lang='de-DE';const v=voice();if(v)u.voice=v;u.rate=$('sh-slow').checked?0.75:0.9;
    let t0=0;u.onstart=()=>{t0=performance.now()};
    u.onend=()=>{if(my!==gen||!run)return;const dur=Math.max(1500,(performance.now()-(t0||performance.now()))*1.15+600);
      $('sh-st').textContent=T.now;const st=performance.now();
      const tick=()=>{const f=Math.min(1,(performance.now()-st)/dur);$('sh-pb').style.width=(f*100)+'%';if(f<1&&my===gen)anim=requestAnimationFrame(tick)};tick();
      timer=setTimeout(()=>{if(my!==gen||!run)return;if(k<S.length-1){k++;step()}else{stop();$('sh-st').textContent=T.done}},dur)};
    u.onerror=()=>{if(my===gen){stop();if(!voice())$('sh-st').textContent=T.noVoice}};
    speechSynthesis.cancel();speechSynthesis.speak(u);
  }
  $('sh-go').addEventListener('click',()=>{if(run){stop()}else{run=true;step()}});
  $('sh-p').addEventListener('click',()=>{const r=run;stop();k=Math.max(0,k-1);show();if(r){run=true;step()}});
  $('sh-n2').addEventListener('click',()=>{const r=run;stop();k=Math.min(S.length-1,k+1);show();if(r){run=true;step()}});
  $('sh-x').addEventListener('click',()=>{stop();ov.hidden=true});
  document.addEventListener('keydown',e=>{if(!ov.hidden&&e.key==='Escape'){stop();ov.hidden=true}});
  const b=document.createElement('button');b.type='button';b.className='alt';b.id='shadowbtn';b.textContent=T.btn;
  b.addEventListener('click',()=>{try{if(typeof window.stopReading==='function')window.stopReading()}catch(e){}show();ov.hidden=false;$('sh-go').focus()});
  const bar=document.getElementById('reader');if(bar)bar.insertBefore(b,bar.children[1]||null);
}

/* ---------- 2.5 short writing task ---------- */
const panel=document.getElementById('p-alistirmalar');
if(panel){
  const eb=(document.querySelector('.eyebrow')||{}).textContent||'';
  const topic=eb.split('·').slice(2).map(x=>x.trim()).filter(Boolean).join(' · ');
  const titles=[];
  if(typeof RULES!=='undefined'){const RLx=(typeof RL!=='undefined'&&RL[L])||null;
    for(const k in RULES){const t=(RLx&&RLx[k]?RLx[k][0]:RULES[k][0]);if(t&&!titles.includes(t))titles.push(t)}}
  const box=document.createElement('section');box.className='wtask';
  box.innerHTML=`<h3></h3><p class="lead"></p><ul></ul><textarea lang="de" spellcheck="true"></textarea>
    <div class="row"><button type="button" class="ask" hidden></button><small class="st"></small></div><div class="fb" hidden></div>`;
  box.querySelector('h3').textContent=T.wH+(topic?' · '+topic:'');
  box.querySelector('.lead').textContent=T.wP;
  box.querySelector('ul').innerHTML=titles.slice(0,6).map(t=>'<li></li>').join('');
  box.querySelectorAll('li').forEach((li,i)=>li.textContent=titles[i]);
  const ta=box.querySelector('textarea'),st=box.querySelector('.st'),ask=box.querySelector('.ask'),fb=box.querySelector('.fb');
  ta.placeholder=T.wPh;ta.id='write-'+SID;
  const KEY='write-'+SID;
  try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v){ta.value=v.text||'';if(v.fb){fb.hidden=false;fb.innerHTML='<b></b><span></span>';fb.querySelector('b').textContent=T.fbH;fb.querySelector('span').textContent=v.fb}}}catch(e){}
  let t=null;
  const save=extra=>{try{const old=JSON.parse(localStorage.getItem(KEY)||'{}');localStorage.setItem(KEY,JSON.stringify(Object.assign(old,{text:ta.value,t:Date.now()},extra||{})))}catch(e){}};
  ta.addEventListener('input',()=>{clearTimeout(t);t=setTimeout(()=>{save();st.textContent=T.saved},400);ask.disabled=ta.value.trim().length<10});
  panel.appendChild(box);
  ask.textContent=T.ask;ask.disabled=ta.value.trim().length<10;
  (async()=>{let sample=null;try{sample=await window.claude?.use?.('sample')}catch(e){}
    if(!sample)return;ask.hidden=false;
    ask.addEventListener('click',async()=>{
      ask.disabled=true;st.textContent=T.asking;fb.hidden=false;fb.innerHTML='<b></b><span></span>';fb.querySelector('b').textContent=T.fbH;const out=fb.querySelector('span');out.textContent='';
      const prompt='Du bist eine freundliche Deutschlehrerin. Ein Lerner auf Niveau B2 hat zum Thema „'+topic+'“ diese Sätze geschrieben:\n\n"""\n'+ta.value.trim()+'\n"""\n\n'
        +'1) Schreibe zuerst die korrigierte Fassung auf Deutsch.\n2) Erkläre danach kurz jeden Fehler (höchstens 5 Punkte). '+T.prompt+'\n3) Sage in einem Satz, ob die Struktur des Themas richtig verwendet wurde. '+T.prompt+'\nKein Markdown, nur kurzer Klartext.';
      try{const r=await sample(prompt,{onText:({text})=>{out.textContent=text}});out.textContent=r.text;save({fb:r.text});st.textContent=''}
      catch(e){out.textContent='';fb.hidden=true;st.textContent=T.noAsk}
      ask.disabled=false});
  })();
}
})();
