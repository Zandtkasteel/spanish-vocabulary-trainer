// v8.02: knop toont aantal uitdagingen; kleur rood (te beantwoorden), oranje (wacht op acceptatie), groen (alles geaccepteerd).
// v8.01: telling gelijk aan Mijn uitdagingen (gespeeld, geweigerd en verlopen tellen niet mee) en periodiek verversen.
// v7.88: home-overzicht van ontvangen en verstuurde openstaande uitdagingen.
import {initializeApp,getApps,getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,collection,query,where,onSnapshot,doc,getDoc} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {firebaseConfig} from './firebase-config.js';
const app=getApps().length?getApp():initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
const badge=document.getElementById('newChallengeBadge'),link=document.getElementById('homeCompetitionLink');
const activeCount=document.getElementById('activeChallengeCount');
const panel=document.getElementById('challengeHomeSummary'),incoming=document.getElementById('incomingChallengeSummary'),outgoing=document.getElementById('outgoingChallengeSummary'),errorBox=document.getElementById('challengeSummaryError');
// v9.33: een eigen resultaat en een gegeven antwoord veranderen nooit meer; onthouden scheelt elke minuut leesacties per uitdaging.
const playedIds=new Set(),answers=new Map();
let unsubscribe=null,generation=0,sequence=0,lastSnapshot=null,lastUid=null;
function label(names){return names.length?names.join(', '):'geen';}
function render(received,sent,active){
 if(activeCount)activeCount.textContent=`${active} actieve uitdaging${active===1?'':'en'}`;
 if(panel)panel.hidden=false;
 if(incoming)incoming.textContent=`📩 ${received.length} nieuwe uitdaging${received.length===1?'':'en'} van: ${label(received)}`;
 if(outgoing)outgoing.textContent=`⏳ ${sent.length} verstuurde uitdaging${sent.length===1?'':'en'} nog niet geaccepteerd door: ${label(sent)}`;
 // Kleur van de knop: rood = nog een uitnodiging die jij moet beantwoorden, oranje = verstuurd en nog niet
 // geaccepteerd, groen = alles geaccepteerd en verder niets open. Zonder actieve uitdagingen blijft de knop blauw.
 const state=received.length?'red':sent.length?'orange':active>0?'green':'none';
 const phrase={red:'nog te beantwoorden',orange:'wacht op acceptatie',green:'alles geaccepteerd',none:'geen uitdagingen'}[state];
 if(badge){if(state==='none')badge.removeAttribute('data-challenge-state');else badge.setAttribute('data-challenge-state',state);}if(link)link.removeAttribute('data-challenge-state');
 if(badge){badge.hidden=!active;badge.textContent=active?`${active} uitdaging${active===1?'':'en'}`:'';badge.classList.toggle('has-open-challenges',active>0);}
 if(link)link.setAttribute('aria-label',active?`Uitdaging met medegebruikers: ${active} uitdaging${active===1?'':'en'}, ${phrase}`:'Uitdaging met medegebruikers');
 if(errorBox)errorBox.textContent='';
}
function reset(){if(activeCount)activeCount.textContent='Uitdagingen laden…';if(panel)panel.hidden=true;if(badge){badge.hidden=true;badge.textContent='';badge.removeAttribute('data-challenge-state');}if(link){link.removeAttribute('data-challenge-state');link.setAttribute('aria-label','Uitdaging met medegebruikers');}}
// timed = de minutencontrole: dan alleen kijken of de tegenstander op een verstuurde uitdaging heeft gereageerd.
async function update(snapshot,uid,timed=false){
 const seq=++sequence,token=generation,now=Date.now(),received=[],sent=[];let active=0;
 try{
  await Promise.all(snapshot.docs.map(async item=>{
   const d=item.data();if(d.schemaVersion!==2||!Array.isArray(d.participantUids)||d.participantUids.length!==2||!d.participantUids.includes(uid))return;
   // Zelfde indeling als Mijn uitdagingen: al door jou gespeeld = niet meer openstaand.
   if(Number(d.expires)<=now||playedIds.has(item.id))return;
   if(!timed&&(await getDoc(doc(db,'competitions',item.id,'results',uid))).exists()){playedIds.add(item.id);return;}
   const owner=d.ownerUid===uid,otherIndex=d.participantUids.findIndex(id=>id!==uid);
   const name=String(d.participantNames?.[owner?otherIndex:0]||'Onbekende speler');
   const invitedUid=d.participantUids.find(id=>id!==d.ownerUid);
   if(!invitedUid)return;
   let status=answers.get(item.id)||'pending';
   if(status==='pending'&&(owner||!timed)){
    const response=await getDoc(doc(db,'competitions',item.id,'responses',invitedUid));
    if(response.exists()){status=response.data()?.status||'pending';if(status!=='pending')answers.set(item.id,status);}
   }
   if(status==='declined')return;
   // Actief = nieuw, verstuurd of geaccepteerd; niet verlopen, niet geweigerd en niet door jou gespeeld.
   active++;
   if(status==='pending'){if(owner)sent.push(name);else received.push(name);}
  }));
  if(token===generation&&seq===sequence)render(received,sent,active);
 }catch(e){if(token===generation&&seq===sequence){if(panel)panel.hidden=false;if(activeCount)activeCount.textContent='Status niet beschikbaar';if(errorBox)errorBox.textContent='Uitdagingstatus tijdelijk niet beschikbaar.';console.warn('Uitdagingstatus:',e);}}
}
onAuthStateChanged(auth,user=>{
 generation++;sequence++;playedIds.clear();answers.clear();if(unsubscribe){unsubscribe();unsubscribe=null;}reset();lastSnapshot=null;lastUid=user?.uid||null;if(!user)return;
 const token=generation;
 unsubscribe=onSnapshot(query(collection(db,'competitions'),where('participantUids','array-contains',user.uid)),snapshot=>{if(token!==generation)return;lastSnapshot=snapshot;void update(snapshot,user.uid);},e=>{if(token===generation){if(panel)panel.hidden=false;if(errorBox)errorBox.textContent='Uitdagingstatus tijdelijk niet beschikbaar.';console.warn(e);}});
});
// Verversen wanneer de pagina weer zichtbaar wordt (ook via Terug/bfcache), bij focus en elke 60 seconden,
// zodat een acceptatie door de tegenstander ook zonder nieuwe uitdaging doorkomt.
// Terugkeren geeft vaak drie events tegelijk (visibilitychange, pageshow, focus): binnen 5 seconden telt er één.
let lastRefresh=0;
const refresh=()=>{if(document.hidden||!lastSnapshot||!lastUid||Date.now()-lastRefresh<5000)return;lastRefresh=Date.now();void update(lastSnapshot,lastUid);};
document.addEventListener('visibilitychange',refresh);
window.addEventListener('pageshow',refresh);
window.addEventListener('focus',refresh);
setInterval(()=>{if(!document.hidden&&lastSnapshot&&lastUid)void update(lastSnapshot,lastUid,true);},60000);
