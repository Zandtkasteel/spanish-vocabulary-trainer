/* v9.29: houdt per gebruiker en per dag bij: online tijd (s, seconden), afgeronde oefeningen (e) en beantwoorde vragen (q).
   Opslag: users/{uid}/usage/{jaar} {day, updatedAt, days:{'jjjj-mm-dd':{s,e,q}}}. Alleen de beheerder kan dit lezen (firestore.rules).
   Online = app zichtbaar in beeld en in de laatste 5 minuten gebruikt. Nog niet verstuurde tellingen staan in localStorage.
   Oefenonderdelen melden zich met: window.dispatchEvent(new CustomEvent('spaans-usage',{detail:{exercises:1,questions:10}})). */
import {initializeApp,getApps,getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,doc,setDoc,increment,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {firebaseConfig} from './firebase-config.js';
const app=getApps().length?getApp():initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
const TICK_MS=15000,IDLE_MS=300000,FLUSH_MS=120000,KEEP_DAYS=7;
const CAP={s:3600,e:20,q:500};// per keer versturen; de regels staan iets meer toe
let user=null,lastTick=Date.now(),lastInput=Date.now(),lastFlush=0,busy=false,denied=false;

const dayKey=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const storeKey=uid=>'spaans-usage-pending-'+uid;
function readPending(uid){try{const v=JSON.parse(localStorage.getItem(storeKey(uid))||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch(_){return {};}}
function writePending(uid,p){try{localStorage.setItem(storeKey(uid),JSON.stringify(p));}catch(_){}}
function add(part){if(!user)return;const p=readPending(user.uid),k=dayKey(),cur=p[k]||{};p[k]={s:(cur.s||0)+(part.s||0),e:(cur.e||0)+(part.e||0),q:(cur.q||0)+(part.q||0)};writePending(user.uid,p);}

function tick(){
 const now=Date.now(),gap=now-lastTick;lastTick=now;
 // Een veel langere tussenpoos betekent dat het apparaat sliep: niet meetellen.
 if(!user||document.visibilityState!=='visible'||gap<=0||gap>TICK_MS*3||now-lastInput>IDLE_MS)return;
 add({s:gap/1000});
}
async function flush(){
 if(!user||busy||denied||!navigator.onLine)return;
 busy=true;lastFlush=Date.now();const uid=user.uid;
 try{
  const oldest=dayKey(new Date(Date.now()-KEEP_DAYS*86400000)),start=readPending(uid);
  for(const day of Object.keys(start).sort()){
   if(day<oldest){const p=readPending(uid);delete p[day];writePending(uid,p);continue;}
   const sent={};for(const k of ['s','e','q'])sent[k]=Math.min(CAP[k],Math.floor(Number(start[day]?.[k])||0));
   if(!sent.s&&!sent.e&&!sent.q)continue;
   await setDoc(doc(db,'users',uid,'usage',day.slice(0,4)),{day,updatedAt:serverTimestamp(),days:{[day]:{s:increment(sent.s),e:increment(sent.e),q:increment(sent.q)}}},{merge:true});
   // Pas na bevestiging aftrekken: zo gaat er bij afsluiten of een storing niets verloren.
   const p=readPending(uid),cur=p[day]||{};p[day]={s:Math.max(0,(cur.s||0)-sent.s),e:Math.max(0,(cur.e||0)-sent.e),q:Math.max(0,(cur.q||0)-sent.q)};
   if(day!==dayKey()&&p[day].s<1&&!p[day].e&&!p[day].q)delete p[day];
   writePending(uid,p);
  }
 }catch(e){if(e?.code==='permission-denied')denied=true;console.warn('Gebruik bijhouden mislukt:',e.message);}finally{busy=false;}
}

for(const type of ['pointerdown','keydown','wheel','touchmove'])window.addEventListener(type,()=>{lastInput=Date.now();},{passive:true,capture:true});
window.addEventListener('spaans-usage',ev=>{
 const e=Math.max(0,Math.round(Number(ev.detail?.exercises)||0)),q=Math.max(0,Math.round(Number(ev.detail?.questions)||0));
 lastInput=Date.now();add({e,q});if(e)void flush();
});
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='visible'){lastTick=lastInput=Date.now();return;}
 // Laatste stukje tijd meenemen; de pagina is nu net verborgen.
 const gap=Date.now()-lastTick;lastTick=Date.now();
 if(user&&gap>0&&gap<=TICK_MS*3&&Date.now()-lastInput<=IDLE_MS)add({s:gap/1000});
 void flush();
});
setInterval(()=>{tick();if(Date.now()-lastFlush>=FLUSH_MS)void flush();},TICK_MS);
onAuthStateChanged(auth,u=>{user=u;denied=false;lastTick=lastInput=Date.now();if(u)setTimeout(flush,8000);});
