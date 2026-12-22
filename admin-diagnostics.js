// v8.92 - Testpagina voor beheer: één knop die inloggen, versie/cache, Firestore-regels en de Sheets-import controleert.
// Alle Firestore-tests lezen rechtstreeks van de server (niet uit de lokale cache) en wijzigen geen echte data:
// alleen het testdocument diagnostics/selftest wordt geschreven, teruggelezen en weer verwijderd.
import {getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {PACKS,unpack} from './vocabulary-pack.js?v=9.36';
import {getFirestore,doc,collection,query,where,limit,getDocFromServer,getDocsFromServer,getCountFromServer,setDoc,deleteDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

const OWNER='zandtkasteel@gmail.com',ORIGIN='https://zandtkasteel.github.io',TIMEOUT=12000;
const $=id=>document.getElementById(id);
const appVersion=()=>document.querySelector('meta[name="app-version"]')?.content||'?';
const withTimeout=(p,ms=TIMEOUT)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(Error('geen antwoord binnen '+ms/1000+' s (offline?)')),ms))]);
const denied=e=>/permission|insufficient/i.test(String(e?.code||'')+' '+String(e?.message||''));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ICON={ok:'✅',warn:'⚠️',fail:'❌',info:'ℹ️'};
const COLOR={ok:'#e3f6ea',warn:'#fff3d6',fail:'#ffe1e1',info:'#e7f0fa'};

function ctx(){const app=getApp();return {auth:getAuth(app),db:getFirestore(app)};}

function renderRow(list,r){
 const li=document.createElement('li');
 li.style.cssText='list-style:none;margin:6px 0;padding:8px 10px;border-radius:9px;color:#17304c;background:'+COLOR[r.state];
 li.innerHTML='<strong>'+ICON[r.state]+' '+esc(r.name)+'</strong><br><span>'+esc(r.detail||'')+'</span>'+(r.fix&&r.state!=='ok'?'<br><small><b>Wat te doen:</b> '+esc(r.fix)+'</small>':'');
 list.appendChild(li);
}

async function runCheck(list,results,name,fn){
 let r;
 try{r=await withTimeout(fn());}catch(e){r={state:'fail',detail:(e?.code?e.code+': ':'')+(e?.message||e),fix:'Zie de foutmelding. Bij "permission-denied": plak firestore.rules uit de repo in de Firebase-console.'};}
 r.name=name;results.push(r);renderRow(list,r);return r;
}

// Firestore-lezen per belangrijke collectie (alleen 1 document, rechtstreeks van de server).
const READS=[
 ['Woordenlijst (vocabulary)',db=>getDocsFromServer(query(collection(db,'vocabulary'),limit(1)))],
 ['Gebruikers (users)',db=>getDocsFromServer(query(collection(db,'users'),limit(1)))],
 ['Uitnodigingen (invites)',db=>getDocsFromServer(query(collection(db,'invites'),limit(1)))],
 ['Gebruikersnamen (usernames)',db=>getDocsFromServer(query(collection(db,'usernames'),limit(1)))],
 ['Instellingen uitdagingen (settings/challenges)',db=>getDocFromServer(doc(db,'settings','challenges'))],
 ['Berichten aan beheerder (adminMessages)',db=>getDocsFromServer(query(collection(db,'adminMessages'),limit(1)))],
 ['Uitdagingen (competitions)',db=>getDocsFromServer(query(collection(db,'competitions'),limit(1)))]
];

async function fetchText(path){
 const res=await fetch(path+(path.includes('?')?'&':'?')+'nocache='+Date.now(),{cache:'no-store'});
 if(!res.ok)throw Error(path+' gaf HTTP '+res.status);
 return res.text();
}

async function runAll(){
 const list=$('diagResults'),btn=$('diagRun'),sum=$('diagSummary');
 list.innerHTML='';sum.textContent='Bezig met controleren…';btn.disabled=true;
 const results=[];
 let auth,db;
 try{({auth,db}=ctx());}catch(e){sum.textContent='Firebase is nog niet geladen. Vernieuw de pagina.';btn.disabled=false;return;}
 const user=auth.currentUser;

 // 1. Basis: verbinding, adres, inloggen, beheerder
 await runCheck(list,results,'Internetverbinding',async()=>navigator.onLine?{state:'ok',detail:'Online.'}:{state:'fail',detail:'De browser meldt dat je offline bent.',fix:'Controleer wifi of mobiele data.'});
 await runCheck(list,results,'Webadres (Firebase authorized domain)',async()=>location.origin===ORIGIN?{state:'ok',detail:location.origin}:{state:'warn',detail:'App draait op '+location.origin+' in plaats van '+ORIGIN+'.',fix:'Inloggen werkt alleen op domeinen die in Firebase > Authentication > Settings > Authorized domains staan.'});
 await runCheck(list,results,'Ingelogd met Google',async()=>user?{state:'ok',detail:user.email+(user.emailVerified?' (e-mail geverifieerd)':'')}:{state:'fail',detail:'Niet ingelogd.',fix:'Log in met Google en start de test opnieuw.'});
 if(user&&!user.emailVerified)await runCheck(list,results,'E-mail geverifieerd',async()=>({state:'fail',detail:'De regels eisen een geverifieerd e-mailadres.',fix:'Log in met een Google-account (die zijn altijd geverifieerd).'}));
 const isOwner=(user?.email||'').toLowerCase()===OWNER;
 await runCheck(list,results,'Beheerder',async()=>isOwner?{state:'ok',detail:'Ingelogd als beheerder '+OWNER+'.'}:{state:'fail',detail:'Dit account is geen beheerder.',fix:'Log in met '+OWNER+'.'});

 // 2. Versie en cache
 await runCheck(list,results,'Appversie op dit apparaat',async()=>{
  const v=appVersion(),scripts=[...document.querySelectorAll('script[src*="?v="]')].map(s=>s.src.split('?v=')[1]).filter(Boolean);
  const odd=[...new Set(scripts.filter(x=>x!==v))];
  return odd.length?{state:'warn',detail:'Pagina is v'+v+' maar laadt ook scripts met ?v='+odd.join(', ')+'.',fix:'Versienummers in index.html gelijk trekken.'}:{state:'ok',detail:'v'+v+' ('+scripts.length+' scripts met dezelfde versie).'};
 });
 await runCheck(list,results,'Nieuwste versie online',async()=>{
  const html=await fetchText('./index.html'),m=html.match(/<meta content="([^"]+)" name="app-version"|<meta name="app-version" content="([^"]+)"/);
  const online=m?(m[1]||m[2]):null,v=appVersion();
  if(!online)return {state:'warn',detail:'Versie online niet gevonden in index.html.'};
  return online===v?{state:'ok',detail:'Online staat ook v'+online+'.'}:{state:'warn',detail:'Online staat v'+online+', dit apparaat draait v'+v+'.',fix:'Vernieuw de app (Ctrl+Shift+R, of app sluiten en opnieuw openen).'};
 });
 await runCheck(list,results,'Serviceworker en cache',async()=>{
  if(!('serviceWorker' in navigator))return {state:'warn',detail:'Deze browser ondersteunt geen serviceworker (geen offline gebruik).'};
  const want='spaans-v'+appVersion().replace('.','-'),keys='caches' in window?await caches.keys():[];
  const ctrl=!!navigator.serviceWorker.controller,has=keys.includes(want),old=keys.filter(k=>k.startsWith('spaans-v')&&k!==want);
  if(!ctrl)return {state:'warn',detail:'Serviceworker stuurt deze pagina (nog) niet aan. Caches: '+(keys.join(', ')||'geen')+'.',fix:'Pagina één keer vernieuwen.'};
  if(!has)return {state:'warn',detail:'Cache '+want+' ontbreekt. Aanwezig: '+(keys.join(', ')||'geen')+'.',fix:'Vernieuw de app; controleer anders de CACHE-naam in sw.js.'};
  return {state:old.length?'warn':'ok',detail:'Cache '+want+' actief.'+(old.length?' Oude cache nog aanwezig: '+old.join(', ')+'.':''),fix:'Oude caches verdwijnen na sluiten van alle tabbladen van de app.'};
 });

 if(!user||!isOwner){sum.textContent='Gestopt: log in als beheerder om de Firestore- en importtests te doen.';btn.disabled=false;return;}

 // 3. Eigen gebruikersprofiel
 await runCheck(list,results,'Eigen profiel (users/'+user.uid.slice(0,6)+'…)',async()=>{
  const s=await getDocFromServer(doc(db,'users',user.uid));
  if(!s.exists())return {state:'fail',detail:'Geen gebruikersdocument gevonden.',fix:'Registreer opnieuw via de app of maak het document aan in de console.'};
  const st=s.data().status;
  return st==='active'?{state:'ok',detail:'Status active.'}:{state:'fail',detail:'Status is '+st+'.',fix:'Zet status op active in de Firebase-console (users).'};
 });

 // 4. Lezen per collectie
 for(const [name,fn] of READS)await runCheck(list,results,'Lezen: '+name,async()=>{
  const s=await fn(db);const n=s.docs?s.size:(s.exists()?1:0);
  return {state:'ok',detail:'Toegestaan, '+(s.docs?(n?'gegevens aanwezig':'collectie leeg'):(n?'document aanwezig':'document bestaat (nog) niet'))+'.'};
 });

 // 5. Woordenlijst per categorie (tellen kost 1 leesactie per 1000 woorden)
 const cats=window.SVT_SHEET_CONFIG?.CATS||[];
 const counts={};
 await runCheck(list,results,'Woorden per categorie in de app',async()=>{
  const parts=[];let total=0,empty=[];
  for(const cat of cats){const c=(await getCountFromServer(query(collection(db,'vocabulary'),where('cat','==',cat)))).data().count;counts[cat]=c;total+=c;parts.push(cat+': '+c);if(!c)empty.push(cat);}
  return {state:empty.length?'warn':'ok',detail:total+' in totaal. '+parts.join(' · '),fix:'Lege categorie ('+empty.join(', ')+'): importeer opnieuw uit Google Sheets.'};
 });

 // 5b. v9.33: woordpakketten (snel laden) moeten gelijk lopen met de losse woorden
 await runCheck(list,results,'Woordpakketten (snel laden)',async()=>{
  const words=unpack((await getDocsFromServer(collection(db,PACKS))).docs),total=Object.values(counts).reduce((a,b)=>a+b,0);
  if(!words)return {state:'warn',detail:'Nog niet (volledig) aangemaakt; de app leest nu elk woord apart en dat kost veel leesacties.',fix:'Open de app als beheerder en wacht een halve minuut, of importeer de woorden opnieuw.'};
  return {state:words.length===total?'ok':'warn',detail:words.length+' woorden in 8 pakketten, '+total+' losse woorden.',fix:'Importeer de woorden opnieuw uit Google Sheets.'};
 });

 // 6. Schrijftest op een apart testdocument
 await runCheck(list,results,'Schrijven, teruglezen en verwijderen (diagnostics/selftest)',async()=>{
  const ref=doc(db,'diagnostics','selftest');
  await setDoc(ref,{uid:user.uid,at:serverTimestamp(),appVersion:appVersion()});
  const back=await getDocFromServer(ref);
  if(!back.exists()||back.data().uid!==user.uid)throw Error('teruglezen gaf ander resultaat');
  await deleteDoc(ref);
  return {state:'ok',detail:'Testdocument geschreven, van de server teruggelezen en verwijderd.'};
 });

 // 7. Regels weigeren ongeldige toegang (veiligheidscontrole)
 await runCheck(list,results,'Regels blokkeren ongeldige toegang',async()=>{
  try{await getDocFromServer(doc(db,'diagnostics','rules-v0.00'));}
  catch(e){if(denied(e))return {state:'ok',detail:'Een verboden leesactie werd correct geweigerd.'};throw e;}
  return {state:'fail',detail:'Een verboden leesactie werd toegestaan.',fix:'De live regels zijn te ruim. Plak firestore.rules uit de repo in de Firebase-console en publiceer.'};
 });

 // 8. Live regels gelijk aan de repo?
 await runCheck(list,results,'Live Firestore-regels gelijk aan repo',async()=>{
  const txt=await fetchText('./firestore.rules');
  const head=txt.match(/\/\/\s*Versie\s+(v\d+\.\d+)/i)?.[1],fnv=txt.match(/function\s+rulesVersion\(\)\s*\{\s*return\s+'(v\d+\.\d+)'/)?.[1];
  if(!head)return {state:'warn',detail:'Versieregel bovenaan firestore.rules niet gevonden.',fix:'Zet "// Versie v8.xx – datum" bovenaan firestore.rules.'};
  if(fnv&&fnv!==head)return {state:'warn',detail:'In de repo staat bovenaan '+head+' maar rulesVersion() geeft '+fnv+'.',fix:'Maak rulesVersion() in firestore.rules gelijk aan de versieregel bovenaan.'};
  try{await getDocFromServer(doc(db,'diagnostics','rules-'+head));return {state:'ok',detail:'Live regels zijn versie '+head+', gelijk aan de repo.'};}
  catch(e){if(denied(e))return {state:'fail',detail:'Repo heeft regels '+head+', maar de live regels zijn ouder of anders.',fix:'Open firestore.rules (downloadlink in de handleiding), plak in Firebase-console > Firestore > Regels en klik Publiceren. Test na 1 minuut opnieuw.'};throw e;}
 });

 // 9. Google Sheets-import: voorwaarden
 await runCheck(list,results,'Google-login voor import geladen',async()=>{
  const cfg=window.SVT_SHEET_CONFIG;
  if(!cfg?.GOOGLE_CLIENT||!cfg?.SHEET_ID)return {state:'fail',detail:'Importinstellingen niet gevonden in app.js.',fix:'Controleer GOOGLE_CLIENT en SHEET_ID in app.js.'};
  if(!window.google?.accounts?.oauth2)return {state:'fail',detail:'Google Identity Services (accounts.google.com/gsi/client) is niet geladen.',fix:'Controleer internet/adblocker en vernieuw de pagina.'};
  return {state:'ok',detail:'Klaar. Gebruik "Test Google Sheets-toegang" om de echte verbinding en tabbladen te testen.'};
 });

 const bad=results.filter(r=>r.state==='fail').length,warn=results.filter(r=>r.state==='warn').length;
 sum.textContent=(bad?'❌ '+bad+' fout(en)':'✅ Geen fouten')+(warn?', ⚠️ '+warn+' waarschuwing(en)':'')+' · '+results.length+' controles · '+new Date().toLocaleString('nl-NL');
 window.__svtDiagCounts=counts;
 btn.disabled=false;
}

// Aparte knop: een Google-venster mag alleen direct na een klik openen.
function testSheets(){
 const list=$('diagSheetsResults'),cfg=window.SVT_SHEET_CONFIG;list.innerHTML='';
 const add=r=>renderRow(list,r);
 if(!cfg||!window.google?.accounts?.oauth2){add({name:'Google Sheets',state:'fail',detail:'Google-login of importinstellingen niet geladen.',fix:'Vernieuw de pagina.'});return;}
 if(location.origin!==ORIGIN)add({name:'Let op',state:'warn',detail:'Dit adres staat mogelijk niet als origin bij de OAuth-client "Woordenimport" (Google Cloud-project spanish-vocabulary-trainer).'});
 google.accounts.oauth2.initTokenClient({client_id:cfg.GOOGLE_CLIENT,scope:'https://www.googleapis.com/auth/spreadsheets.readonly',
  error_callback:e=>add({name:'Google-venster',state:'fail',detail:e?.type||'Venster gesloten of geblokkeerd.',fix:'Sta pop-ups toe voor deze site en probeer opnieuw.'}),
  callback:async r=>{
   if(r.error){add({name:'Toestemming Google',state:'fail',detail:r.error,fix:'Controleer in Google Cloud (project spanish-vocabulary-trainer) dat de OAuth-client "Woordenimport" origin '+ORIGIN+' heeft.'});return;}
   add({name:'Toestemming Google',state:'ok',detail:'Leestoegang tot Google Sheets gekregen (alleen lezen).'});
   const H={headers:{Authorization:'Bearer '+r.access_token}};
   try{
    const meta=await withTimeout(fetch('https://sheets.googleapis.com/v4/spreadsheets/'+cfg.SHEET_ID+'?fields=properties.title,sheets.properties.title',H));
    if(!meta.ok)throw Error('Spreadsheet openen gaf HTTP '+meta.status+(meta.status===403?' (geen toegang met dit Google-account)':meta.status===404?' (bestand niet gevonden)':''));
    const m=await meta.json(),tabs=new Set((m.sheets||[]).map(s=>s.properties.title));
    add({name:'Spreadsheet bereikbaar',state:'ok',detail:'"'+(m.properties?.title||'?')+'" met '+tabs.size+' tabbladen.'});
    const need=cfg.CATS.map(c=>[c,cfg.SHEET_TABS[c]]),missing=need.filter(([,t])=>!tabs.has(t));
    add(missing.length?{name:'Tabbladen',state:'fail',detail:'Ontbreekt: '+missing.map(x=>x[1]).join(', '),fix:'Hernoem het tabblad in de Sheet of pas SHEET_TABS in app.js aan.'}:{name:'Tabbladen',state:'ok',detail:'Alle '+need.length+' tabbladen gevonden.'});
    const present=need.filter(([,t])=>tabs.has(t));
    const qs=present.map(([,t])=>'ranges='+encodeURIComponent("'"+t+"'!A2:B")).join('&');
    const vals=await withTimeout(fetch('https://sheets.googleapis.com/v4/spreadsheets/'+cfg.SHEET_ID+'/values:batchGet?'+qs,H));
    if(!vals.ok)throw Error('Waarden lezen gaf HTTP '+vals.status);
    const data=(await vals.json()).valueRanges||[],counts=window.__svtDiagCounts||{};
    const lines=[],diff=[];
    present.forEach(([cat],i)=>{const n=(data[i]?.values||[]).filter(row=>row[0]&&row[1]).length,a=counts[cat];lines.push(cat+': Sheet '+n+(a!=null?' / app '+a:''));if(a!=null&&a!==n)diff.push(cat);});
    add({name:'Sheet vergeleken met app',state:diff.length?'warn':'ok',detail:lines.join(' · ')+(Object.keys(counts).length?'':' (start eerst "Alles controleren" voor de vergelijking met de app)'),fix:'Verschil bij '+diff.join(', ')+': druk op "Importeer woorden uit Google Sheets" (dubbele regels in de Sheet tellen in de app maar één keer).'});
   }catch(e){add({name:'Google Sheets',state:'fail',detail:e.message,fix:'Controleer of het Google-account toegang heeft tot de Sheet "Spanish Vocabulary Trainer".'});}
  }}).requestAccessToken();
}

function init(){
 const run=$('diagRun'),sheets=$('diagSheets');
 if(run)run.addEventListener('click',runAll);
 if(sheets)sheets.addEventListener('click',testSheets);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
