/* v9.05/v9.07/v9.09/v9.15: welkomstscherm bij openen van de app.
   Logo-animatie, begroeting met naam, live datum en tijd, lokaal weer (Open-Meteo,
   alleen met toestemming voor locatie) en een knop Doorgaan naar het hoofdscherm (v9.09: niet meer automatisch).
   Eén keer per browsersessie (terugkomen van de uitdagingspagina toont het niet opnieuw). */
(()=>{'use strict';
// v9.09: niet meer automatisch sluiten; de gebruiker gaat verder met de knop Doorgaan.
const SEEN_KEY='spaans-welcome-seen-v909';
const NAME_KEY='spaans-welcome-name';
const WEATHER_KEY='spaans-welcome-weather';
const WEATHER_MAX_AGE=30*60*1000;
// v9.32: app.js herlaadt de pagina soms direct na het inloggen (instellingen van het nieuwe account).
// Met deze markering komt het welkomstscherm na die herlaadactie terug, zonder de openingsanimatie opnieuw.
const RESUME_KEY='spaans-welcome-resume';
let resumeSplash=false;try{resumeSplash=sessionStorage.getItem(RESUME_KEY)==='1';sessionStorage.removeItem(RESUME_KEY);}catch(e){}
let seenThisSession=false;try{seenThisSession=!!sessionStorage.getItem(SEEN_KEY);sessionStorage.setItem(SEEN_KEY,'1');}catch(e){}

let lang='nl';try{lang=localStorage.getItem('spaans-a1-ui-language')||'nl';}catch(e){}
if(!['nl','en','es'].includes(lang))lang='nl';
const locale={nl:'nl-NL',en:'en-GB',es:'es-ES'}[lang];
const T={
 nl:{morning:'Goedemorgen',afternoon:'Goedemiddag',evening:'Goedenavond',night:'Goedenacht',welcome:'Welkom bij de Spaanse woordentrainer',fun:'Veel plezier met het spelen van deze app! 🎉',weatherLoading:'Weer ophalen…',weatherNone:'',cont:'Doorgaan',wind:'wind'},
 en:{morning:'Good morning',afternoon:'Good afternoon',evening:'Good evening',night:'Good night',welcome:'Welcome to the Spanish Vocabulary Trainer',fun:'Have fun playing this app! 🎉',weatherLoading:'Fetching weather…',weatherNone:'',cont:'Continue',wind:'wind'},
 es:{morning:'Buenos días',afternoon:'Buenas tardes',evening:'Buenas noches',night:'Buenas noches',welcome:'Bienvenido al Entrenador de vocabulario español',fun:'¡Que disfrutes jugando con esta app! 🎉',weatherLoading:'Consultando el tiempo…',weatherNone:'',cont:'Continuar',wind:'viento'}
}[lang];
// WMO-weercodes (Open-Meteo) -> emoji + omschrijving
const W=[
 [[0],'☀️',{nl:'Zonnig',en:'Sunny',es:'Soleado'}],
 [[1],'🌤️',{nl:'Overwegend zonnig',en:'Mostly sunny',es:'Mayormente soleado'}],
 [[2],'⛅',{nl:'Half bewolkt',en:'Partly cloudy',es:'Parcialmente nublado'}],
 [[3],'☁️',{nl:'Bewolkt',en:'Cloudy',es:'Nublado'}],
 [[45,48],'🌫️',{nl:'Mist',en:'Fog',es:'Niebla'}],
 [[51,53,55,56,57],'🌦️',{nl:'Motregen',en:'Drizzle',es:'Llovizna'}],
 [[61,63,65,66,67,80,81,82],'🌧️',{nl:'Regen',en:'Rain',es:'Lluvia'}],
 [[71,73,75,77,85,86],'🌨️',{nl:'Sneeuw',en:'Snow',es:'Nieve'}],
 [[95,96,99],'⛈️',{nl:'Onweer',en:'Thunderstorm',es:'Tormenta'}]
];
const describe=code=>{const hit=W.find(w=>w[0].includes(Number(code)));return hit?{icon:hit[1],text:hit[2][lang]}:{icon:'🌡️',text:''};};
const nightIcon=(icon,isDay)=>isDay===0&&icon==='☀️'?'🌙':isDay===0&&(icon==='🌤️'||icon==='⛅')?'☁️':icon;

// v9.07: seizoen en feestdagen (met het Spaanse woord erbij)
function season(d){const m=d.getMonth()+1,day=d.getDate(),md=m*100+day;
 const S={
  winter:{icon:'❄️',fx:['❄️','❅','❆'],nl:'Het is winter',en:"It's winter",es:'Es invierno',word:'el invierno'},
  spring:{icon:'🌸',fx:['🌸','🌷','🌼'],nl:'Het is lente',en:"It's spring",es:'Es primavera',word:'la primavera'},
  summer:{icon:'☀️',fx:['☀️','🌼','🏖️'],nl:'Het is zomer',en:"It's summer",es:'Es verano',word:'el verano'},
  autumn:{icon:'🍂',fx:['🍂','🍁','🍃'],nl:'Het is herfst',en:"It's autumn",es:'Es otoño',word:'el otoño'}};
 const base=m===12||m<=2?S.winter:m<=5?S.spring:m<=8?S.summer:S.autumn; // meteorologische seizoenen
 let fx=base.fx,party=null;
 if(md===1205)party={icon:'🎁',nl:'Fijne Sinterklaasavond!',en:'Happy Sinterklaas!',es:'¡Feliz San Nicolás!'};
 else if(md>=1215&&md<=1226){party={icon:'🎄',nl:'Fijne kerstdagen! ¡Feliz Navidad!',en:'Merry Christmas! ¡Feliz Navidad!',es:'¡Feliz Navidad!'};fx=['❄️','🎄','⭐','❅'];}
 else if(md>=1227||md<=105){party={icon:'🎆',nl:'Gelukkig nieuwjaar! ¡Feliz Año Nuevo!',en:'Happy New Year! ¡Feliz Año Nuevo!',es:'¡Feliz Año Nuevo!'};fx=['🎉','✨','🎆','❄️'];}
 else if(md===106){party={icon:'👑',nl:'Driekoningen: ¡Feliz Día de Reyes!',en:'Epiphany: ¡Feliz Día de Reyes!',es:'¡Feliz Día de Reyes!'};fx=['👑','⭐','✨'];}
 else if(md===214){party={icon:'❤️',nl:'Fijne Valentijnsdag! ¡Feliz San Valentín!',en:"Happy Valentine's Day! ¡Feliz San Valentín!",es:'¡Feliz San Valentín!'};fx=['❤️','💕','🌹'];}
 else if(md===427){party={icon:'🧡',nl:'Fijne Koningsdag!',en:"Happy King's Day!",es:'¡Feliz Día del Rey!'};fx=['🧡','🎈','🇳🇱'];}
 return {icon:base.icon,fx,text:lang==='es'?base.es:base[lang]+' · '+base.word,party:party?party.icon+' '+party[lang]:''};}
const SEASON=season(new Date());

const css=`#welcomeSplash{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:24px;overflow-x:hidden;overflow-y:auto;align-items:safe center;color:#fff;text-align:center;
 background:radial-gradient(circle at 50% 30%,#2a7bc0 0%,#174b79 55%,#0d2f50 100%);font-family:system-ui,-apple-system,'Segoe UI',sans-serif;transition:opacity .6s ease,visibility .6s ease}
#welcomeSplash.ws-leave{opacity:0;visibility:hidden;pointer-events:none}
#welcomeSplash .ws-inner{max-width:520px;width:100%;display:flex;flex-direction:column;align-items:center;gap:6px}
#welcomeSplash .ws-logo-wrap{position:relative;width:min(46vw,190px);aspect-ratio:1;margin-bottom:14px}
#welcomeSplash .ws-ring{position:absolute;inset:-12px;border-radius:50%;background:conic-gradient(#c60b1e,#ffc400,#c60b1e,#ffc400,#c60b1e);animation:wsSpin 3s linear infinite,wsRingIn .9s ease both;filter:drop-shadow(0 0 18px #ffc40088)}
#welcomeSplash .ws-ring::after{content:'';position:absolute;inset:7px;border-radius:50%;background:#174b79}
#welcomeSplash .ws-logo{position:absolute;inset:0;border-radius:50%;display:grid;place-items:center;animation:wsDrop 1.1s cubic-bezier(.2,1.4,.4,1) both}
#welcomeSplash .ws-logo img{width:100%;height:100%;object-fit:contain;transform:scale(1.45);filter:drop-shadow(0 8px 18px #0008);animation:wsPulse 1.2s ease-in-out 1.1s infinite alternate}
@keyframes wsPulse{to{transform:scale(1.52)}}
#welcomeSplash .ws-spark{position:absolute;width:10px;height:10px;border-radius:50%;background:#ffd84d;box-shadow:0 0 12px #ffd84d;opacity:0;animation:wsSpark 1.6s ease-out .7s both}
#welcomeSplash h1{margin:6px 0 0;font-size:clamp(1.5rem,6vw,2.2rem);line-height:1.2;animation:wsUp .6s ease .55s both}
#welcomeSplash .ws-sub{margin:0;font-size:clamp(.95rem,3.6vw,1.1rem);opacity:.92;animation:wsUp .6s ease .75s both}
#welcomeSplash .ws-fun{margin:4px 0 8px;font-size:clamp(.95rem,3.6vw,1.1rem);font-weight:600;color:#ffd84d;animation:wsUp .6s ease .95s both}
#welcomeSplash .ws-info{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:6px;animation:wsUp .6s ease 1.15s both}
#welcomeSplash .ws-card{background:#ffffff1f;border:1px solid #ffffff38;border-radius:14px;padding:10px 14px;min-width:140px;backdrop-filter:blur(4px)}
#welcomeSplash .ws-date{font-size:.9rem;opacity:.9}
#welcomeSplash .ws-time{font-size:1.6rem;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:.02em}
#welcomeSplash .ws-weather-main{font-size:1.35rem;font-weight:800}
#welcomeSplash .ws-weather-sub{font-size:.85rem;opacity:.9}
#welcomeSplash .ws-weather[hidden]{display:none}
@media(max-height:720px){#welcomeSplash .ws-logo-wrap{width:min(34vw,120px);margin-bottom:8px}#welcomeSplash .ws-info{gap:6px}#welcomeSplash .ws-card{padding:6px 12px}#welcomeSplash .ws-time{font-size:1.3rem}#welcomeSplash .ws-continue{margin-top:12px}}
#welcomeSplash .ws-fxlayer{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:0}
#welcomeSplash .ws-continue{margin:22px 0 4px;min-width:220px;min-height:52px;padding:12px 32px;border:0;border-radius:14px;cursor:pointer;font:inherit;font-size:1.15rem;font-weight:800;color:#5a1a00;background:linear-gradient(135deg,#ffd84d,#ffb300);box-shadow:0 8px 22px #0006;animation:wsUp .6s ease 1.3s both}
#welcomeSplash .ws-continue:hover{filter:brightness(1.07)}
#welcomeSplash .ws-continue:focus-visible{outline:3px solid #fff;outline-offset:3px}
#welcomeSplash.ws-resume .ws-inner *{animation-delay:-5s!important}
@keyframes wsSpin{to{transform:rotate(360deg)}}
@keyframes wsRingIn{from{opacity:0;transform:scale(.4)}to{opacity:1}}
@keyframes wsDrop{0%{opacity:0;transform:translateY(-60vh) rotate(-25deg) scale(.6)}60%{opacity:1}100%{opacity:1;transform:none}}
@keyframes wsUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes wsSpark{0%{opacity:0;transform:translate(0,0) scale(.3)}25%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(1)}}
#welcomeSplash .ws-inner{position:relative;z-index:1}
#welcomeSplash .ws-season{margin:2px 0 4px;display:inline-block;background:#ffffff1f;border:1px solid #ffffff38;border-radius:999px;padding:6px 14px;font-size:.92rem;animation:wsUp .6s ease 1.05s both}
#welcomeSplash .ws-party{margin:2px 0;font-size:clamp(1.05rem,4vw,1.25rem);font-weight:800;color:#ffe9a8;animation:wsUp .6s ease 1s both,wsGlow 1.6s ease-in-out 1.6s infinite alternate}
#welcomeSplash .ws-fx{position:absolute;top:-8vh;pointer-events:none;z-index:0;opacity:.6;animation:wsFall linear infinite;will-change:transform}
@keyframes wsFall{to{transform:translate(var(--sway),112vh) rotate(var(--rot))}}
@keyframes wsGlow{to{text-shadow:0 0 14px #ffd84d}}
@media(prefers-reduced-motion:reduce){#welcomeSplash *{animation:none!important}#welcomeSplash .ws-fx{display:none}}`;

const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
let splash,timeEl,dateEl,titleEl,weatherBox,weatherMain,weatherSub,clock=0,closed=false;

function greeting(){const h=new Date().getHours();return h<6?T.night:h<12?T.morning:h<18?T.afternoon:T.evening;}
function cachedName(){try{return (localStorage.getItem(NAME_KEY)||'').trim();}catch(e){return '';}}
function setTitle(name){titleEl.textContent=(lang==='es'?'¡':'')+greeting()+(name?', '+name:'')+'!';}
function tick(){const now=new Date();
 dateEl.textContent=now.toLocaleDateString(locale,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 timeEl.textContent=now.toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit',second:'2-digit'});}

function showWeather(w){if(!w||closed)return;const d=describe(w.code);
 weatherMain.textContent=nightIcon(d.icon,w.isDay)+' '+Math.round(w.temp)+'°C';
 weatherSub.textContent=[w.place,d.text,w.wind!=null?T.wind+' '+Math.round(w.wind)+(lang==='nl'?' km/u':' km/h'):''].filter(Boolean).join(' · ');
 weatherBox.hidden=false;}
function readCache(){try{const c=JSON.parse(localStorage.getItem(WEATHER_KEY)||'null');return c&&Date.now()-c.at<WEATHER_MAX_AGE?c:null;}catch(e){return null;}}
async function fetchWeather(lat,lon){
 const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude='+lat.toFixed(3)+'&longitude='+lon.toFixed(3)+'&current=temperature_2m,weather_code,wind_speed_10m,is_day&timezone=auto');
 if(!r.ok)throw Error('weer '+r.status);const j=await r.json();const c=j.current||{};
 let place='';
 try{const g=await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude='+lat.toFixed(3)+'&longitude='+lon.toFixed(3)+'&localityLanguage='+lang);
  if(g.ok){const gj=await g.json();place=gj.city||gj.locality||'';}}catch(e){}
 const w={temp:c.temperature_2m,code:c.weather_code,wind:c.wind_speed_10m,isDay:c.is_day,place,at:Date.now()};
 if(typeof w.temp!=='number')throw Error('geen weerdata');
 try{localStorage.setItem(WEATHER_KEY,JSON.stringify(w));}catch(e){}
 return w;}
async function loadWeather(){
 const cached=readCache();if(cached){showWeather(cached);return;}
 if(!('geolocation' in navigator)||!window.fetch)return;
 try{if(navigator.permissions){const p=await navigator.permissions.query({name:'geolocation'});if(p.state==='denied')return;}}catch(e){}
 weatherMain.textContent='🌤️';weatherSub.textContent=T.weatherLoading;weatherBox.hidden=false;
 navigator.geolocation.getCurrentPosition(async pos=>{
  try{showWeather(await fetchWeather(pos.coords.latitude,pos.coords.longitude));}catch(e){console.warn('Weerbericht:',e);if(!closed)weatherBox.hidden=true;}
 },()=>{if(!closed)weatherBox.hidden=true;},{timeout:8000,maximumAge:WEATHER_MAX_AGE,enableHighAccuracy:false});}

function close(){if(closed)return;closed=true;clearInterval(clock);splash.classList.add('ws-leave');setTimeout(()=>splash.remove(),700);}

function build(){
 document.getElementById('logoStartup')?.remove();
 if(splash&&!closed&&splash.isConnected)return; // staat al open
 closed=false;
 if(!document.getElementById('welcome-splash-v909')){const style=el('style');style.id='welcome-splash-v909';style.textContent=css;document.head.appendChild(style);
  document.addEventListener('keydown',e=>{if(!closed&&e.key==='Escape')close();});}
 splash=el('div');splash.id='welcomeSplash';if(resumeSplash){splash.className='ws-resume';resumeSplash=false;}splash.setAttribute('role','dialog');splash.setAttribute('aria-live','polite');splash.setAttribute('aria-label',T.welcome);
 const inner=el('div','ws-inner');
 const wrap=el('div','ws-logo-wrap');wrap.appendChild(el('div','ws-ring'));
 const logo=el('div','ws-logo');const img=el('img');img.src='logo-app.png?v=9.09';img.alt='';logo.appendChild(img);wrap.appendChild(logo);
 for(let i=0;i<10;i++){const s=el('span','ws-spark');const a=i/10*Math.PI*2;s.style.left=s.style.top='calc(50% - 5px)';
  s.style.setProperty('--dx',Math.round(Math.cos(a)*140)+'px');s.style.setProperty('--dy',Math.round(Math.sin(a)*140)+'px');s.style.animationDelay=(0.7+i*0.03)+'s';wrap.appendChild(s);}
 titleEl=el('h1');setTitle(cachedName());
 const info=el('div','ws-info');
 const timeCard=el('div','ws-card');dateEl=el('div','ws-date');timeEl=el('div','ws-time');timeCard.append(dateEl,timeEl);
 weatherBox=el('div','ws-card ws-weather');weatherBox.hidden=true;weatherMain=el('div','ws-weather-main');weatherSub=el('div','ws-weather-sub');weatherBox.append(weatherMain,weatherSub);
 info.append(timeCard,weatherBox);
 const extra=[];if(SEASON.party)extra.push(el('p','ws-party',SEASON.party));extra.push(el('div','ws-season',SEASON.icon+' '+SEASON.text));
 const btn=el('button','ws-continue','✓ '+T.cont);btn.type='button';btn.id='welcomeContinue';btn.addEventListener('click',close);
 inner.append(wrap,titleEl,el('p','ws-sub',T.welcome),...extra,el('p','ws-fun',T.fun),info,btn);
 const fxLayer=el('div','ws-fxlayer');fxLayer.setAttribute('aria-hidden','true');
 for(let i=0;i<22;i++){const f=el('span','ws-fx',SEASON.fx[i%SEASON.fx.length]);f.setAttribute('aria-hidden','true');
  f.style.left=(Math.random()*100)+'%';f.style.fontSize=(14+Math.random()*18)+'px';
  f.style.animationDuration=(5+Math.random()*5)+'s';f.style.animationDelay=(-Math.random()*8)+'s';
  f.style.setProperty('--sway',Math.round(Math.random()*80-40)+'px');f.style.setProperty('--rot',Math.round(Math.random()*540-270)+'deg');fxLayer.appendChild(f);}
 splash.appendChild(fxLayer);
 splash.append(inner);
 splash.setAttribute('aria-modal','true');
 document.body.appendChild(splash);
 tick();clock=setInterval(tick,1000);
 setTimeout(()=>{try{btn.focus({preventScroll:true});}catch(e){}},1400);
 loadWeather();}

window.addEventListener('spanishWelcomeName',e=>{const n=String(e.detail?.name||'').trim();if(titleEl&&!closed&&n)setTitle(n);});
// v9.15: ook na elke login (Google of e-mail) tonen; app.js roept dit aan.
window.showWelcomeSplash=()=>{if(document.body)build();else document.addEventListener('DOMContentLoaded',build,{once:true});};
// v9.32: app.js roept dit aan vlak voor een herlaadactie; loginBusy = inloggen loopt, scherm moet nog openen.
window.keepWelcomeSplashAfterReload=loginBusy=>{const open=!!splash&&!closed;if(!open&&!loginBusy)return;try{sessionStorage.setItem(RESUME_KEY,'1');}catch(e){}};
if(!seenThisSession||resumeSplash)window.showWelcomeSplash();
})();
