// v8.87: resultaatoverzicht na de laatste vraag van een oefensessie, examen of uitdaging.
// Gebruik: window.showSessionResult({title, good, bad, total, errors:[{q, a}], note, extra, outcome})
// v9.42: outcome = optionele uitslag van een uitdaging {state:'win'|'lose'|'draw', title, lines:[]}, boven de score.
// v9.28: extra = optionele regel onder de score (bijv. tijd van een uitdaging op tijd).
(()=>{
 const T={
  nl:{eyebrow:'Resultaat',questions:'vragen',good:'Goed',bad:'Fout',score:'Score',errors:'Deze antwoorden waren fout',more:'en nog',close:'Sluiten',g:['Uitstekend gedaan!','Goed gedaan!','Netjes, blijf oefenen!','Blijf oefenen, het komt goed!']},
  en:{eyebrow:'Result',questions:'questions',good:'Correct',bad:'Wrong',score:'Score',errors:'These answers were wrong',more:'and',close:'Close',g:['Excellent work!','Well done!','Nice, keep practising!','Keep practising, you will get there!']},
  es:{eyebrow:'Resultado',questions:'preguntas',good:'Correctas',bad:'Incorrectas',score:'Puntuación',errors:'Estas respuestas eran incorrectas',more:'y',close:'Cerrar',g:['¡Excelente trabajo!','¡Bien hecho!','¡Bien, sigue practicando!','¡Sigue practicando, lo conseguirás!']}
 };
 const css=`#sessionResultDialog{width:min(92vw,440px);max-width:440px;max-height:90vh;border:1px solid #d7e2f0;border-radius:24px;padding:0;box-shadow:0 22px 70px #071e3b55;background:#fff;color:#17324d;text-align:center}
#sessionResultDialog::backdrop{background:#102a49a8;backdrop-filter:blur(3px)}
#sessionResultDialog .sr-inner{padding:26px 22px 22px;background:linear-gradient(180deg,#e9f4ff 0%,#fff 50%)}
#sessionResultDialog .sr-eyebrow{color:#1768b5;font-size:.83rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;margin:0 0 6px}
#sessionResultDialog h2{color:#11395c;font-size:clamp(1.3rem,5vw,1.7rem);margin:0 0 6px}
#sessionResultDialog .sr-msg{margin:0 0 16px;color:#294760}
#sessionResultDialog .sr-outcome{margin:0 0 14px;padding:12px;border-radius:14px;border:1px solid #f4bd47;background:#fff4d6;color:#6b4100;overflow-wrap:anywhere}
#sessionResultDialog .sr-outcome.lose,#sessionResultDialog .sr-outcome.draw{border-color:#b7d0ec;background:#e6f0fb;color:#17416b}
#sessionResultDialog .sr-outcome strong{display:block;font-size:1.25rem;line-height:1.3;margin:0 0 4px}
#sessionResultDialog .sr-outcome p{margin:2px 0;font-size:.92rem;color:inherit}
#sessionResultDialog .sr-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 14px}
#sessionResultDialog .sr-tile{border-radius:14px;padding:10px 4px;border:1px solid #d7e2f0;background:#f5f9ff}
#sessionResultDialog .sr-tile strong{display:block;font-size:1.6rem;line-height:1.2}
#sessionResultDialog .sr-tile span{font-size:.82rem;font-weight:700}
#sessionResultDialog .sr-good{background:#e4f5e9;border-color:#b4dfc1;color:#14653b}
#sessionResultDialog .sr-bad{background:#fdeaea;border-color:#f1c0c0;color:#9b1c1c}
#sessionResultDialog .sr-bar{height:10px;border-radius:6px;background:#f1c0c0;overflow:hidden;margin:0 0 4px}
#sessionResultDialog .sr-bar i{display:block;height:100%;background:#2e9a5b}
#sessionResultDialog .sr-total{font-size:.88rem;margin:0 0 14px;color:#294760}
#sessionResultDialog .sr-errors{text-align:left;margin:0 0 16px;font-size:.92rem}
#sessionResultDialog .sr-errors p{font-weight:800;margin:0 0 6px}
#sessionResultDialog .sr-errors ul{margin:0;padding-left:20px;max-height:30vh;overflow:auto}
#sessionResultDialog .sr-errors li{margin:2px 0}
#sessionResultDialog .sr-close{display:block;width:100%;min-height:48px;border-radius:12px;background:#1768b5;color:#fff;font-size:1rem;font-weight:700;border:0;cursor:pointer}
#sessionResultDialog .sr-close:focus-visible{outline:3px solid #e9b84b;outline-offset:3px}
html[data-theme=dark] #sessionResultDialog{background:#14263b;color:#e6eef8;border-color:#2c4766}
html[data-theme=dark] #sessionResultDialog .sr-inner{background:linear-gradient(180deg,#1b3554 0%,#14263b 50%)}
html[data-theme=dark] #sessionResultDialog h2{color:#e6eef8}
html[data-theme=dark] #sessionResultDialog .sr-msg,html[data-theme=dark] #sessionResultDialog .sr-total{color:#c3d3e6}
html[data-theme=dark] #sessionResultDialog .sr-eyebrow{color:#8cc4ff}
html[data-theme=dark] #sessionResultDialog .sr-tile{background:#1b3554;border-color:#2c4766}
html[data-theme=dark] #sessionResultDialog .sr-good{background:#173d29;border-color:#2e7a4d;color:#9be3b6}
html[data-theme=dark] #sessionResultDialog .sr-bad{background:#4a1d1d;border-color:#8a3a3a;color:#ffb4b4}
html[data-theme=dark] #sessionResultDialog .sr-outcome{background:#463513;border-color:#a87d24;color:#ffe2a0}
html[data-theme=dark] #sessionResultDialog .sr-outcome.lose,html[data-theme=dark] #sessionResultDialog .sr-outcome.draw{background:#1d3d61;border-color:#3f6a99;color:#d3e6fb}`;
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
 function dialog(){
  let d=document.getElementById('sessionResultDialog');if(d)return d;
  const style=el('style');style.id='session-result-v887';style.textContent=css;document.head.append(style);
  d=el('dialog');d.id='sessionResultDialog';d.dataset.noAutoTranslate='true';d.setAttribute('aria-labelledby','sessionResultTitle');
  d.addEventListener('click',e=>{if(e.target===d)d.close();});
  document.body.append(d);return d;
 }
 window.showSessionResult=function(r){
  const total=Math.max(0,r.total??((r.good||0)+(r.bad||0)));if(!total)return;
  const good=r.good||0,bad=r.bad??(total-good),pct=Math.round(good*100/total);
  let lang='nl';try{lang=localStorage.getItem('spaans-a1-ui-language')||'nl';}catch(_){}
  const t=T[lang]||T.nl,d=dialog();
  const inner=el('div','sr-inner');
  inner.append(el('p','sr-eyebrow',t.eyebrow));
  const h=el('h2',null,r.title||t.eyebrow);h.id='sessionResultTitle';inner.append(h);
  inner.append(el('p','sr-msg',r.note||t.g[pct>=90?0:pct>=70?1:pct>=50?2:3]));
  if(r.outcome){const o=el('div','sr-outcome '+r.outcome.state);o.append(el('strong',null,r.outcome.title));for(const x of r.outcome.lines||[])o.append(el('p',null,x));inner.append(o);}
  const tiles=el('div','sr-tiles');
  for(const [cls,val,label] of [['sr-good',good,t.good],['sr-bad',bad,t.bad],['',pct+'%',t.score]]){const tile=el('div','sr-tile '+cls);tile.append(el('strong',null,String(val)),el('span',null,label));tiles.append(tile);}
  inner.append(tiles);
  if(r.extra){const x=el('p','sr-extra',r.extra);x.style.cssText='font-weight:800;font-size:1.1rem;margin:0 0 12px';inner.append(x);}
  const bar=el('div','sr-bar');const fill=el('i');fill.style.width=pct+'%';bar.append(fill);inner.append(bar);
  inner.append(el('p','sr-total',total+' '+t.questions));
  const errs=(r.errors||[]).filter(x=>x&&(x.q||x.a));
  if(errs.length){const box=el('div','sr-errors');box.append(el('p',null,t.errors+':'));const ul=el('ul');for(const x of errs.slice(0,20))ul.append(el('li',null,(x.q||'')+(x.a?' \u2192 '+x.a:'')));if(errs.length>20)ul.append(el('li',null,'\u2026 '+t.more+' '+(errs.length-20)));box.append(ul);inner.append(box);}
  const close=el('button','sr-close',t.close);close.type='button';close.addEventListener('click',()=>d.close());inner.append(close);
  d.replaceChildren(inner);
  if(d.open)d.close();
  try{d.showModal();}catch(_){d.setAttribute('open','');}
  close.focus();
 };
})();
