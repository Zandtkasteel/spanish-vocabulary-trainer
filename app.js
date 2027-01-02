import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendPasswordResetEmail,sendEmailVerification,updateProfile} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,doc,getDoc,setDoc,updateDoc,collection,getDocs,writeBatch,serverTimestamp,onSnapshot,runTransaction,deleteDoc,increment,deleteField,getCountFromServer,getDocsFromServer} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {firebaseConfig} from './firebase-config.js';
import {deleteUserButton,refreshRequestHistory} from './admin-delete-user.js?v=9.47';
import {speak} from './speech.js?v=9.47';
import {watchVocabulary,unpack,packRef,packData,wordId,dbUnavailable,dbErrorText,PACKS} from './vocabulary-pack.js?v=9.47';
// v8.94: altijd Google-accountkeuze tonen, zodat wisselen van account na uitloggen kan
const googleProvider=()=>{const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});return p;};
const $=id=>document.getElementById(id),OWNER='zandtkasteel@gmail.com',CATS=['Woorden','Werkwoorden','Onregelmatige werkwoorden','Vervoegingen regelmatig','Vervoegingen onregelmatig','Getallen','Kloktijden','Jaardagen'];
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
let progressWeeks={},progressUnsub=null;// v8.91: per week aantal niveaustijgingen (users/{uid}/activity/progress)
let streakData=null,streakUnsub=null,examResult=null,practiceVariant=null;
const REAL_MODES=['multiple','reverse','typing','listening','speaking','speakingSpanish'];let baseMode='multiple';
const modeChoices=[...document.querySelectorAll('input[name="exerciseModeChoice"]')];
const levelChoices=[...document.querySelectorAll('input[name="learningLevelChoice"]')];
let me=null,allowed=false,words=[],scores=new Map(),selected=new Set(CATS),selectedSubcats=new Set(),knownSubcats=new Set(),session=null,current=null,last=null,timer=null,unsubWords=null,unsubScores=null,accessTimer=null,lastCorrectSpanish='',paused=false,answerReady=false;


// v8.70 - daily target and opt-in weekly competition.
const DAILY_GOAL=20;
let weeklyUnsub=null;
const isoDay=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
function weekKey(){const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
function todayCount(){try{return +(JSON.parse(localStorage.getItem('spaans-goal-'+me?.uid+'-'+isoDay())||'0'))||0;}catch(_){return 0;}}
function updateGoal(){const e=$('newDailyGoal');if(!e)return;const n=Math.min(DAILY_GOAL,todayCount());e.textContent='🎯 Dagdoel: '+n+'/'+DAILY_GOAL+' vragen'+(n===DAILY_GOAL?' ✅':'');const b=$('newDailyGoalBar');if(b)b.value=n;}
let lastWeeklyWrite=0;
async function recordNewProgress(ok){if(!me||!allowed)return;
 const day=isoDay(),key='spaans-goal-'+me.uid+'-'+day;
 try{localStorage.setItem(key,String(Math.min(10000,todayCount()+1)));}catch(_){}updateGoal();
 // Weekly XP is intentionally opt-in and only counts correct answers.
 if(!ok||localStorage.getItem('spaans-weekly-optin-'+me.uid)!=='yes')return;
 // v8.82: Firestore staat hooguit +10 XP per 2 seconden toe.
 if(Date.now()-lastWeeklyWrite<2500)return;lastWeeklyWrite=Date.now();
 const ref=doc(db,'weeklyRankings',weekKey(),'players',me.uid);
 try{await runTransaction(db,async tx=>{const [snap,profile]=await Promise.all([tx.get(ref),tx.get(doc(db,'users',me.uid))]),old=snap.exists()?snap.data():{},xp=Number(old.xp||0)+10,name=String(profile.data()?.username||'');if(xp>10000||!name)return;tx.set(ref,{uid:me.uid,name,xp,week:weekKey(),updatedAt:serverTimestamp()});});}catch(e){console.warn('Weekranglijst niet bijgewerkt',e);const msg=$('weeklyStatus');if(msg)msg.textContent='Ranglijst niet beschikbaar: controleer Firestore-regels.';}
}
async function refreshWeekly(){const el=$('weeklyBoard');if(!el||!me||!allowed)return;el.replaceChildren();if(localStorage.getItem('spaans-weekly-optin-'+me.uid)!=='yes'){el.textContent='Deelname staat uit.';return;}
 try{const snap=await getDocs(collection(db,'weeklyRankings',weekKey(),'players'));const rows=snap.docs.map(x=>x.data()).filter(x=>Number.isFinite(x.xp)&&x.xp>=0).sort((a,b)=>b.xp-a.xp).slice(0,10);if(!rows.length){el.textContent='Nog geen punten deze week.';return;}
 rows.forEach((x,i)=>{const li=document.createElement('li');li.textContent=(i+1)+'. '+String(x.name||'Leerling').slice(0,40)+' — '+x.xp+' XP';el.append(li);});}catch(e){el.textContent='Ranglijst niet beschikbaar. Controleer Firestore-regels.';}
}
// v8.96/v8.99: deelnamestatus (Deelname: Aan/Uit) tussen haakjes in de kop; i18n.js vertaalt.
function updateWeeklyState(){const s=$('weeklyCompetitionState'),opt=$('weeklyOptin');if(s&&opt)s.textContent=opt.checked?'(Deelname: Aan)':'(Deelname: Uit)';}
function initNewFeatures(){const opt=$('weeklyOptin');if(!opt)return;opt.checked=!!me&&localStorage.getItem('spaans-weekly-optin-'+me.uid)==='yes';updateWeeklyState();opt.onchange=async()=>{if(!me)return;localStorage.setItem('spaans-weekly-optin-'+me.uid,opt.checked?'yes':'no');updateWeeklyState();if(!opt.checked){try{await deleteDoc(doc(db,'weeklyRankings',weekKey(),'players',me.uid));}catch(e){$('weeklyStatus').textContent='Verwijderen uit ranglijst mislukt: controleer Firestore-regels.';}}refreshWeekly();};$('weeklyRefresh').onclick=refreshWeekly;updateGoal();refreshWeekly();}
// Curated A1 sentence builder, deliberately independent from the word list.
const BUILD_SENTENCES=[['Ik spreek Spaans','Yo hablo español'],['Ik woon in Nederland','Vivo en los Países Bajos'],['Waar is het station?','¿Dónde está la estación?'],['Ik wil water','Quiero agua'],['Wij leren Spaans','Aprendemos español'],['Vandaag is het maandag','Hoy es lunes'],['Ik heb een boek','Tengo un libro'],['Hoe laat is het?','¿Qué hora es?']];
let buildTarget=[],buildChosen=[],buildIndex=0,buildCounted=false;
function showBuilder(){const panel=$('sentenceBuilder');if(!panel)return;panel.hidden=false;buildIndex=Math.floor(Math.random()*BUILD_SENTENCES.length);buildChosen=[];buildCounted=false;const [nl,es]=BUILD_SENTENCES[buildIndex];buildTarget=es.split(' ');$('buildPrompt').textContent='Vertaal: '+nl;$('buildFeedback').textContent='';renderBuilder();panel.scrollIntoView({behavior:'smooth',block:'nearest'});}
function renderBuilder(){const selected=$('buildSelected'),options=$('buildOptions');selected.replaceChildren();options.replaceChildren();buildChosen.forEach((x,i)=>{const b=document.createElement('button');b.type='button';b.textContent=x.word;b.onclick=()=>{buildChosen.splice(i,1);renderBuilder();};selected.append(b);});const used=new Set(buildChosen.map(x=>x.index));buildTarget.map((word,index)=>({word,index})).sort((a,b)=>(a.word.length*13+a.index*7)%17-(b.word.length*13+b.index*7)%17).forEach(x=>{if(used.has(x.index))return;const b=document.createElement('button');b.type='button';b.textContent=x.word;b.onclick=()=>{buildChosen.push(x);renderBuilder();};options.append(b);});}
function checkBuilder(){const actual=buildChosen.map(x=>x.word).join(' '),correct=buildTarget.join(' ');if(actual===correct&&!buildCounted){buildCounted=true;window.dispatchEvent(new CustomEvent('spaans-usage',{detail:{questions:1}}));}$('buildFeedback').textContent=actual===correct?'✅ Goed!':'❌ Probeer opnieuw. Je kunt woorden terugzetten door erop te klikken.';}
function initBuilder(){$('openSentenceBuilder')?.addEventListener('click',showBuilder);$('checkSentenceBuilder')?.addEventListener('click',checkBuilder);$('nextSentenceBuilder')?.addEventListener('click',showBuilder);$('closeSentenceBuilder')?.addEventListener('click',()=>{$('sentenceBuilder').hidden=true;});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initBuilder,{once:true});else initBuilder();

function integrateSentenceBuilder(){
 const startButton=document.getElementById('start'),panel=document.getElementById('sentenceBuilder'),practice=document.getElementById('practice');
 if(!startButton||!panel||!practice)return;
 // Keep the activity inside the same practice section, not below the weekly competition.
 const active=document.getElementById('activeExercise');if(active)active.insertAdjacentElement('afterend',panel);
 const chosen=()=>document.querySelector('input[name="exerciseModeChoice"]:checked')?.value==='sentenceBuilder';
 const update=()=>{if(!chosen()&&!panel.hidden)panel.hidden=true;};
 document.querySelectorAll('input[name="exerciseModeChoice"]').forEach(x=>x.addEventListener('change',update));
 startButton.addEventListener('click',event=>{if(!chosen())return;event.preventDefault();event.stopImmediatePropagation();
  if(typeof session!=='undefined'&&session){session=null;}
  if(active)active.hidden=true;
  showBuilder();
 },true);
 const oldClose=document.getElementById('closeSentenceBuilder');oldClose?.addEventListener('click',()=>{panel.hidden=true;});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',integrateSentenceBuilder,{once:true});else integrateSentenceBuilder();


const statusTranslations={"Je hebt nog geen toegang tot de app.": {"en": "You do not have access to the app yet.", "es": "Todavía no tienes acceso a la app."}, "Dit account is geblokkeerd of verwijderd.": {"en": "This account has been blocked or removed.", "es": "Esta cuenta ha sido bloqueada o eliminada."}, "Log in om te oefenen.": {"en": "Sign in to practice.", "es": "Inicia sesión para practicar."}, "Bevestig eerst je e-mailadres via de link in je mailbox.": {"en": "First confirm your email address using the link in your mailbox.", "es": "Confirma primero tu correo con el enlace de tu buzón."}, "Welkom!": {"en": "Welcome!", "es": "¡Bienvenido!"}, "Niet ingelogd": {"en": "Not signed in", "es": "Sin iniciar sesión"}, "Log in met Google.": {"en": "Sign in with Google.", "es": "Inicia sesión con Google."}, "Goed!": {"en": "Correct!", "es": "¡Correcto!"}, "Correct: ": {"en": "Correct answer: ", "es": "Respuesta correcta: "}, "Gepauzeerd": {"en": "Paused", "es": "En pausa"}, "Pauze": {"en": "Pause", "es": "Pausa"}, "Hervatten": {"en": "Resume", "es": "Reanudar"}, "Leerreeks: nog geen oefendagen": {"en": "Learning streak: no practice days yet", "es": "Racha de aprendizaje: todavía no hay días de práctica"}, "Leerreeks: ": {"en": "Learning streak: ", "es": "Racha de aprendizaje: "}, " dagen · record ": {"en": " days · best ", "es": " días · récord "}, "Leerreeks ophalen mislukt: ": {"en": "Could not load learning streak: ", "es": "No se pudo cargar la racha: "}, "Leerreeks opslaan mislukt: ": {"en": "Could not save learning streak: ", "es": "No se pudo guardar la racha: "}, "Woorden ophalen mislukt: ": {"en": "Could not load words: ", "es": "No se pudieron cargar las palabras: "}, "Scores ophalen mislukt: ": {"en": "Could not load scores: ", "es": "No se pudieron cargar las puntuaciones: "}, "Opslaan mislukt: ": {"en": "Could not save: ", "es": "No se pudo guardar: "}, "Statistieken gereset.": {"en": "Statistics reset.", "es": "Estadísticas restablecidas."}, "Reset mislukt: ": {"en": "Reset failed: ", "es": "Error al restablecer: "}, "Gebruikers bijgewerkt.": {"en": "Users updated.", "es": "Usuarios actualizados."}, "Fout: ": {"en": "Error: ", "es": "Error: "}, "Uitnodiging gekopieerd.": {"en": "Invitation copied.", "es": "Invitación copiada."}, "Het mailscript is nog niet actief, daarom wordt je mail-app geopend. Kies bij Van zandtkasteel@gmail.com en tik op Verzenden.": {"en": "The mail script is not active yet, so your mail app is opening. Choose zandtkasteel@gmail.com as the sender and tap Send.", "es": "El script de correo aún no está activo, por eso se abre tu aplicación de correo. Elige zandtkasteel@gmail.com como remitente y toca Enviar."}, "Het mailscript is nog niet actief, daarom wordt Gmail geopend. Klik daar zelf op Verzenden.": {"en": "The mail script is not active yet, so Gmail is opening. Click Send there yourself.", "es": "El script de correo aún no está activo, por eso se abre Gmail. Haz clic allí en Enviar."}, "De uitnodiging staat al klaar en vertrekt binnen ongeveer 5 minuten.": {"en": "The invitation is already queued and will be sent within about 5 minutes.", "es": "La invitación ya está en cola y se enviará en unos 5 minutos."}, "De uitnodiging vertrekt binnen ongeveer 5 minuten vanuit zandtkasteel@gmail.com naar ": {"en": "The invitation will be sent within about 5 minutes from zandtkasteel@gmail.com to ", "es": "La invitación se enviará en unos 5 minutos desde zandtkasteel@gmail.com a "}, "Uitnodiging verstuurd naar ": {"en": "Invitation sent to ", "es": "Invitación enviada a "}, "Uitnodiging niet verstuurd naar ": {"en": "Invitation not sent to ", "es": "Invitación no enviada a "}, "Niet verstuurd: deze gebruiker heeft al een account: ": {"en": "Not sent: this user already has an account: ", "es": "No enviada: este usuario ya tiene una cuenta: "}, "Deze uitnodiging is al verstuurd. Opnieuw versturen?": {"en": "This invitation has already been sent. Send it again?", "es": "Esta invitación ya se ha enviado. ¿Enviarla de nuevo?"}, "📧 verstuurd": {"en": "📧 sent", "es": "📧 enviada"}, "❌ mail mislukt": {"en": "❌ email failed", "es": "❌ correo fallido"}, "⏳ mail wordt verstuurd": {"en": "⏳ email being sent", "es": "⏳ correo en envío"}, "⚠ mail wacht nog, mailscript niet actief?": {"en": "⚠ email still waiting, mail script not active?", "es": "⚠ el correo sigue en espera, ¿script de correo inactivo?"}, "⚠ onbekend of de mail is verstuurd": {"en": "⚠ unknown whether the email was sent", "es": "⚠ no se sabe si el correo se envió"}, "Je e-mailprogramma wordt geopend. Controleer het bericht en klik daar op Verzenden.": {"en": "Your email app will open. Review the message and send it there.", "es": "Se abrirá tu correo. Revisa el mensaje y envíalo desde allí."}, "Spraakherkenning is niet beschikbaar in deze browser. Gebruik eventueel Chrome op Android of desktop.": {"en": "Speech recognition is unavailable in this browser. Try Chrome on Android or desktop.", "es": "El reconocimiento de voz no está disponible en este navegador. Prueba Chrome en Android o en un ordenador."}, "Microfoon vereist HTTPS. Open de app via de beveiligde website.": {"en": "Microphone requires HTTPS. Open the secure website.", "es": "El micrófono requiere HTTPS. Abre el sitio web seguro."}, "🎙️ Luisteren...": {"en": "🎙️ Listening...", "es": "🎙️ Escuchando..."}, "Geen spraak herkend. Probeer opnieuw.": {"en": "No speech detected. Try again.", "es": "No se ha detectado voz. Inténtalo de nuevo."}, "Microfoonfout: ": {"en": "Microphone error: ", "es": "Error del micrófono: "}, ". Probeer opnieuw of kies Toon antwoord.": {"en": ". Try again or select Show answer.", "es": ". Inténtalo de nuevo o selecciona Mostrar respuesta."}, "Kan microfoon niet starten: ": {"en": "Cannot start microphone: ", "es": "No se puede iniciar el micrófono: "}, "Antwoord getoond, als fout geregistreerd.": {"en": "Answer shown, recorded as incorrect.", "es": "Respuesta mostrada, registrada como incorrecta."}, "A1-examen afgerond": {"en": "A1 exam completed", "es": "Examen A1 finalizado"}, "Sessie afgerond": {"en": "Session completed", "es": "Sesión finalizada"}, " vragen • ": {"en": " questions • ", "es": " preguntas • "}, " goed • ": {"en": " correct • ", "es": " correctas • "}, " fout": {"en": " incorrect", "es": " incorrectas"}, "Herhaal deze antwoorden: ": {"en": "Review these answers: ", "es": "Repasa estas respuestas: "}, "Woordenlijst bijgewerkt: ": {"en": "Vocabulary updated: ", "es": "Vocabulario actualizado: "}};
const statusLang=()=>{const v=localStorage.getItem('spaans-a1-ui-language');return ['nl','en','es'].includes(v)?v:'nl';};
const translateStatus=(text,lang=statusLang())=>{if(lang==='nl'||!text)return String(text??'');let out=String(text);for(const key of Object.keys(statusTranslations).sort((a,b)=>b.length-a.length)){out=out.split(key).join(statusTranslations[key][lang]||key);}return out;};
const dynamicStatusIds=['status','adminStatus','feedback','speakingStatus','account','dailyStreak'];
const setStatusText=(id,text)=>{const el=$(id);if(!el)return;el.dataset.statusSource=String(text??'');el.textContent=translateStatus(text);};
function refreshDynamicStatuses(){for(const id of dynamicStatusIds){const el=$(id);if(el&&el.dataset.statusSource!==undefined)el.textContent=translateStatus(el.dataset.statusSource);}if(session){const p=$('pauseQuestion');p.textContent=translateStatus(paused?'▶ Hervatten':'⏸ Pauze');}else $('pauseQuestion').textContent=translateStatus('⏸ Pauze');}
window.addEventListener('spanishLanguageChanged',refreshDynamicStatuses);
window.addEventListener('storage',e=>{if(e.key==='spaans-a1-ui-language')refreshDynamicStatuses();});
const status=t=>{const el=$('status');setStatusText('status',t);el.hidden=(!t||t==='Welkom!'||t.startsWith('Woordenlijst bijgewerkt:'));},adminStatus=t=>setStatusText('adminStatus',t);
const safeId=wordId;
// v8.85: leerniveau volgt het aantal opeenvolgende goede antwoorden (streak): 0 = Oefenen, 1-4 = tussenniveaus, 5+ = Beheerst.
const level=s=>{if(!s||s.good+s.bad===0)return 'new';const k=Number(s.streak)||0;return k>=5?'mastered':k>=1?'l'+Math.min(4,k):'practice';};
const LEVELS=[['mastered','Beheerst','5 of meer goed op rij','#17a673'],['l4','Bijna beheerst','4 goed op rij','#4fbf7f'],['l3','Gevorderd','3 goed op rij','#93cf5c'],['l2','Op weg','2 goed op rij','#d6c94a'],['l1','Beginner','1 goed op rij','#f2b43c'],['practice','Oefenen','laatste antwoord fout','#ec8a3c'],['new','Nieuw','nog niet geoefend','#6794e8']];
const datePlus=n=>{let d=new Date();d.setDate(d.getDate()+n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
function rememberAnswer(text){lastCorrectSpanish=String(text||'').trim();$('repeat').disabled=!lastCorrectSpanish;}
$('repeat').onclick=()=>speak(lastCorrectSpanish);
function updateSessionButtons(){const running=!!session;$('pauseQuestion').hidden=!running;$('nextQuestion').hidden=!running;$('activeExercise').hidden=!running;$('start').hidden=running;$('stop').hidden=!running;$('repeat').hidden=!running;$('translatorPanel').hidden=running;$('specialPracticeActions').hidden=running;document.querySelectorAll('#practice .session-setting').forEach(el=>{el.hidden=running;});}
function stop(){practiceVariant=null;if(timer&&timer!=='saving')clearTimeout(timer);timer=null;paused=false;answerReady=false;$('pauseQuestion').textContent=translateStatus('⏸ Pauze');$('nextQuestion').disabled=true;window.dispatchEvent(new Event('spanishQuestionStopped'));session=null;current=null;$('choices').replaceChildren();$('typedForm').hidden=true;$('listenQuestion').hidden=true;$('question').textContent='';$('speakingControls').hidden=true;$('activeExercise').classList.remove('spanish-pronunciation-only');updateSessionButtons();}
function resetUI(){allowed=false;me=null;prefsReady=false;clearTimeout(prefsTimer);words=[];scores.clear();stop();rememberAnswer('');$('practice').hidden=true;$('adminSection').hidden=true;$('adminBtn').hidden=true;$('adminCompetitionReset').hidden=true;setStatusText('account','Niet ingelogd');if(streakUnsub)streakUnsub();streakUnsub=null;streakData=null;if(progressUnsub)progressUnsub();progressUnsub=null;progressWeeks={};setStatusText('dailyStreak','🔥 Leerreeks: nog geen oefendagen');if(unsubWords)unsubWords();if(unsubScores)unsubScores();unsubWords=unsubScores=null;if(accessTimer)clearInterval(accessTimer);accessEvent('reset',null);}
/* v9.22: toegangsstatus voor access-requests.js (toegang aanvragen / goedkeuren door beheerder). */
function accessEvent(state,u){window.spaansAccessState={state,uid:u?.uid||'',email:(u?.email||'').toLowerCase(),name:u?.displayName||''};document.dispatchEvent(new CustomEvent('spaans-access',{detail:{state,uid:u?.uid||'',email:(u?.email||'').toLowerCase(),name:u?.displayName||''}}));}
async function verifyAccess(u){let ref=doc(db,'users',u.uid),user=await getDoc(ref);if(!user.exists()){if(u.email.toLowerCase()!==OWNER){let inv=await getDoc(doc(db,'invites',u.email.toLowerCase()));if(!inv.exists()||inv.data().status!=='invited'){accessEvent('not-invited',u);throw Error('Je hebt nog geen toegang tot de app.');}}const reg=writeBatch(db);reg.set(ref,{email:u.email.toLowerCase(),status:'active',createdAt:serverTimestamp()});if(u.email.toLowerCase()!==OWNER)reg.update(doc(db,'invites',u.email.toLowerCase()),{status:'accepted',uid:u.uid});await reg.commit();if(u.email.toLowerCase()!==OWNER){try{localStorage.setItem('spaans-install-after-approval','1');}catch(e){}}user=await getDoc(ref);}if(user.data().status!=='active'){accessEvent('blocked',u);throw Error('Dit account is geblokkeerd of verwijderd.');}allowed=true;accessEvent('ok',u);}
function listen(){streakUnsub=onSnapshot(doc(db,'users',me.uid,'activity','daily'),d=>{streakData=d.exists()?d.data():null;renderStreak();},e=>status('Leerreeks ophalen mislukt: '+e.message));progressUnsub=onSnapshot(doc(db,'users',me.uid,'activity','progress'),d=>{progressWeeks=d.exists()&&d.data().weeks&&typeof d.data().weeks==='object'?d.data().weeks:{};pruneProgressWeeks();refreshVisibleDashboard();},e=>console.warn('Weekvoortgang ophalen mislukt',e));unsubWords=watchVocabulary(db,{onWords:list=>{words=list;window.dispatchEvent(new CustomEvent('spanishVocabularyUpdated',{detail:words}));renderSubcategories();$('vocabCountNumber').textContent=String(words.length);$('vocabCountHeader').hidden=false;refreshVisibleDashboard();},onMissing:list=>{if(adminOnly())void savePacks(list).catch(e=>console.warn('Woordpakketten aanmaken mislukt:',e.message));},onError:e=>status('Woorden ophalen mislukt: '+dbErrorText(e))});unsubScores=onSnapshot(collection(db,'users',me.uid,'scores'),s=>{scores=new Map(s.docs.map(d=>[d.id,d.data()]));refreshVisibleDashboard();},e=>status('Scores ophalen mislukt: '+e.message));}
const displayUsername=name=>String(name||'');
/* v9.25: na klikken op de bevestigingslink blijft de open app 'onbevestigd' tot opnieuw inloggen.
   Daarom de gebruiker periodiek (en bij terugkeer naar de app) herladen; zodra bevestigd: token vernieuwen
   en de inlogafhandeling opnieuw doorlopen, zodat de toegangsaanvraag direct verstuurd wordt. */
let verifyPollTimer=null,verifyPollUntil=0;
function stopVerifyPoll(){if(verifyPollTimer)clearInterval(verifyPollTimer);verifyPollTimer=null;document.removeEventListener('visibilitychange',checkVerifiedNow);window.removeEventListener('focus',checkVerifiedNow);}
async function checkVerifiedNow(){const u=auth.currentUser;if(!u||!verifyPollTimer){stopVerifyPoll();return;}if(Date.now()>verifyPollUntil){stopVerifyPoll();return;}try{/* v9.38: de bevestigingspagina in een ander tabblad kan dit account al bijgewerkt hebben */if(!u.emailVerified)await u.reload();const fresh=auth.currentUser;if(verifyPollTimer&&fresh&&fresh.emailVerified){stopVerifyPoll();await fresh.getIdToken(true);await handleAuthState(fresh);}}catch(e){console.warn('Controle e-mailbevestiging mislukt:',e.message);}}
function startVerifyPoll(){stopVerifyPoll();verifyPollUntil=Date.now()+30*60*1000;verifyPollTimer=setInterval(checkVerifiedNow,5000);setTimeout(checkVerifiedNow,0);document.addEventListener('visibilitychange',checkVerifiedNow);window.addEventListener('focus',checkVerifiedNow);}
const handleAuthState=async u=>{stopVerifyPoll();resetUI();$('quickLogin').hidden=!!(u&&u.emailVerified);window.spaansAuthState=u?(u.emailVerified?'in':'pending'):'out';document.dispatchEvent(new CustomEvent('spaans-auth',{detail:window.spaansAuthState}));void loadSettingsUsername(u);if(!u){$('welcomeGreeting').hidden=true;try{localStorage.removeItem('spaans-welcome-name');}catch(e){}if($('usernameFirstDialog').open)$('usernameFirstDialog').close();}if(!u){status('Log in om te oefenen.');return;}if(!u.emailVerified){setStatusText('account','E-mail: '+u.email);status('Bevestig eerst je e-mailadres via de link in je mailbox.');startVerifyPoll();return;}me=u;setStatusText('account',(u.providerData.some(p=>p.providerId==='google.com')?'Google: ':'E-mail: ')+u.email);try{await verifyAccess(u);void recordLogin(u);if(await loadUserPrefs(u)==='reload')return;restoreUserMode();restoreUserLevel();restoreUserGroups();$('practice').hidden=false;try{localStorage.setItem('spaans-has-account','1');}catch(e){}let owner=u.email.toLowerCase()===OWNER;$('adminBtn').hidden=!owner;$('adminCompetitionReset').hidden=!owner;$('adminSection').hidden=!owner;if(owner)void setDoc(doc(db,'settings','admin'),{uid:u.uid}).catch(e=>console.warn('settings/admin niet opgeslagen:',e.message));listen();initNewFeatures();status('Welkom!');void promptUsernameIfMissing(u);accessTimer=setInterval(async()=>{if(document.hidden)return;/* v9.33: niet op de achtergrond, en een onbereikbare database logt niemand uit */try{await verifyAccess(u);}catch(e){if(e?.code&&e.code!=='permission-denied')return;resetUI();status(e.message);}},60000);}catch(e){allowed=false;status(dbErrorText(e));}};
onAuthStateChanged(auth,handleAuthState);
$('quickLogin').onclick=()=>$('login').click();$('login').onclick=()=>openLoginDialog();$('logout').onclick=async()=>{if(!window.confirm('Weet je zeker dat je wilt uitloggen?'))return;try{await signOut(auth);$('settingsDialog').close();}catch(e){status('Uitloggen mislukt: '+e.message);}};
for(let c of CATS){
 const label=document.createElement('label'),x=document.createElement('input');
 x.type='checkbox';x.className='main-group-checkbox';x.checked=true;
 x.dataset.cat=c;x.onchange=()=>{if(x.checked)selected.add(c);else selected.delete(c);saveUserGroups();stop();renderSubcategories();};
 label.append(x,document.createTextNode(' '+c));
 $('tabs').append(label);
}
  // Subcategorieen zijn een extra filter, niet onderdeel van het Firestore document-ID.
  function subcatOf(w){return String(w.subcat||'Overig').trim()||'Overig';}
    function renderSubcategories(){
      // Alle woorden worden automatisch gebruikt; categorie-keuze is verwijderd.
      $('wordCategories').hidden=true;
    }
  function updateSubcatStatus(names){const count=names.filter(n=>selectedSubcats.has(n)).length;$('subcategoryStatus').textContent=count+' van '+names.length+' onderwerpen geselecteerd.';$('subcategorySummary').textContent='('+count+' van '+names.length+' geselecteerd)';}
  $('selectAllSubcats').onclick=()=>{for(const w of words.filter(w=>w.cat==='Woorden'))selectedSubcats.add(subcatOf(w));stop();renderSubcategories();};
  $('clearSubcats').onclick=()=>{for(const w of words.filter(w=>w.cat==='Woorden'))selectedSubcats.delete(subcatOf(w));stop();renderSubcategories();};
  function eligible(w){return selected.has(w.cat);}
function pool(){let f=practiceVariant?'all':$('filter').value;return words.filter(w=>eligible(w)&&w.nl&&w.es).filter(w=>practiceVariant!=='mistakes'||((scores.get(w.id)?.bad||0)>0&&(scores.get(w.id)?.streak||0)<3)).filter(w=>f==='all'||f==='due'&&(!scores.get(w.id)?.due||scores.get(w.id).due<=datePlus(0))||level(scores.get(w.id))===f);}
function normalizeAnswer(t){return String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').replace(/[¡!¿?.,;:]/g,'').replace(/\s+/g,' ').trim();}

// Visual answer choices for clock times and calendar dates (v8.59).
const CLOCK_NUMBERS={nul:0,een:1,twee:2,drie:3,vier:4,vijf:5,zes:6,zeven:7,acht:8,negen:9,tien:10,elf:11,twaalf:12,dertien:13,veertien:14,vijftien:15,zestien:16,zeventien:17,achttien:18,negentien:19,twintig:20,eenentwintig:21,tweeentwintig:22,drieentwintig:23};
const MONTHS_NL=['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];
const MONTHS_ES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function formatDigitalClock(t){return String(t.h).padStart(2,'0')+':'+String(t.min).padStart(2,'0');}
function parseClockTime(input){
 const s=String(input||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[.,]/g,' ').replace(/\s+/g,' ').trim();
 let m=s.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);if(m)return {h:+m[1],min:+m[2]};
 const hour=x=> /^\d{1,2}$/.test(x)?+x:CLOCK_NUMBERS[x];
 m=s.match(/\b(kwart|half|vijf|tien|twintig) (over|voor) (\w+)\b/);
 if(m){let h=hour(m[3]);if(h===undefined||h>23)return null;const n={kwart:15,half:30,vijf:5,tien:10,twintig:20}[m[1]];return m[2]==='over'?{h,min:n}:{h:(h+23)%24,min:60-n};}
 m=s.match(/\bhalf (\w+)\b/);if(m){let h=hour(m[1]);return h===undefined?null:{h:(h+23)%24,min:30};}
 m=s.match(/\b(\w+) uur(?: (\d{1,2}) minuten?)?\b/);if(m){let h=hour(m[1]),min=+(m[2]||0);return h===undefined||h>23||min>59?null:{h,min};}
 m=s.match(/^([a-z]+)$/);if(m){let h=hour(m[1]);if(h!==undefined)return {h,min:0};}
 return null;
}
function parseCalendarDate(input){
 const s=String(input||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
 let m=s.match(/\b(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{4}))?\b/);
 if(m){const day=+m[1],month=+m[2],year=+(m[3]||2024);return validCalendarDate(day,month,year);}
 m=s.match(/\b(\d{1,2})(?:e|ste|de|º)?\s+(?:de\s+)?([a-z]+)(?:\s+(?:de\s+)?(\d{4}))?\b/);
 if(!m)return null;
 let month=MONTHS_NL.indexOf(m[2])+1;if(!month)month=MONTHS_ES.indexOf(m[2])+1;
 return validCalendarDate(+m[1],month,+(m[3]||2024));
}
function validCalendarDate(day,month,year){if(month<1||month>12||year<1900||year>2100)return null;const d=new Date(year,month-1,day);return d.getFullYear()===year&&d.getMonth()===month-1&&d.getDate()===day?{day,month,year}:null;}
function drawClockChoice(button,time){
 const face=document.createElement('span');face.className='visual-clock';face.setAttribute('aria-hidden','true');
 const hour=document.createElement('span');hour.className='visual-clock-hour';hour.style.transform=`rotate(${(time.h%12)*30+time.min*.5}deg)`;
 const minute=document.createElement('span');minute.className='visual-clock-minute';minute.style.transform=`rotate(${time.min*6}deg)`;
 const dot=document.createElement('span');dot.className='visual-clock-dot';face.append(hour,minute,dot);button.append(face);button.classList.add('visual-answer-choice');
}
function drawCalendarChoice(button,date){
 const cal=document.createElement('span');cal.className='visual-calendar';cal.setAttribute('aria-hidden','true');
 const title=document.createElement('span');title.className='visual-calendar-title';title.textContent=MONTHS_NL[date.month-1]+' '+date.year;cal.append(title);
 const days=document.createElement('span');days.className='visual-calendar-grid';
 for(const label of ['M','D','W','D','V','Z','Z']){const cell=document.createElement('span');cell.className='visual-calendar-weekday';cell.textContent=label;days.append(cell);}
 const first=(new Date(date.year,date.month-1,1).getDay()+6)%7;
 for(let i=0;i<first;i++)days.append(document.createElement('span'));
 const count=new Date(date.year,date.month,0).getDate();
 for(let d=1;d<=count;d++){const cell=document.createElement('span');cell.textContent=d;if(d===date.day)cell.className='visual-calendar-highlight';days.append(cell);}
 cal.append(days);button.append(cal);button.classList.add('visual-answer-choice','visual-calendar-choice');
}
function renderVisualChoice(button,w,label){
 // Only visualise Dutch answers in Spanish-to-Dutch multiple choice.
 if(session?.mode!=='reverse') {button.textContent=label;return;}
 if(w.cat==='Kloktijden'){const time=parseClockTime(w.nl);if(time){drawClockChoice(button,time);button.setAttribute('aria-label',label);return;}}
 if(w.cat==='Jaardagen'){const date=parseCalendarDate(w.nl);if(date){drawCalendarChoice(button,date);button.setAttribute('aria-label',label);return;}}
 button.textContent=label;
}

function choicesFor(w,reverse){const value=x=>reverse?x.nl:x.es;const all=words.filter(x=>x.cat===w.cat&&eligible(x)&&x.nl&&x.es&&normalizeAnswer(value(x))!==normalizeAnswer(value(w)));const seen=new Set([normalizeAnswer(value(w))]);const out=[w];for(const x of all.sort(()=>Math.random()-.5)){let k=normalizeAnswer(value(x));if(!seen.has(k)){seen.add(k);out.push(x);}if(out.length===4)break;}return out.sort(()=>Math.random()-.5);}
// v8.91: voortgang over tijd. Per week (maandag, lokale datum) tellen we hoeveel keer een woord een leerniveau omhoog ging
// en hoeveel woorden die week Beheerst werden. Opslag: users/{uid}/activity/progress {weeks:{'jjjj-mm-dd':{up,mastered}}}.
const PROGRESS_MAX_WEEKS=52;
async function recordLevelProgress(mastered){if(!me||!allowed)return;const wk=weekKey(),entry={up:increment(1)};if(mastered)entry.mastered=increment(1);const cur=progressWeeks[wk]||{};progressWeeks={...progressWeeks,[wk]:{up:(Number(cur.up)||0)+1,mastered:(Number(cur.mastered)||0)+(mastered?1:0)}};await setDoc(doc(db,'users',me.uid,'activity','progress'),{weeks:{[wk]:entry}},{merge:true});}
function pruneProgressWeeks(){const keys=Object.keys(progressWeeks).sort();if(!me||keys.length<=PROGRESS_MAX_WEEKS)return;const del={};for(const k of keys.slice(0,keys.length-PROGRESS_MAX_WEEKS))del['weeks.'+k]=deleteField();updateDoc(doc(db,'users',me.uid,'activity','progress'),del).catch(e=>console.warn('Oude weken opruimen mislukt',e));}
function recentWeekKeys(n){const out=[];const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);for(let i=0;i<n;i++){out.unshift([d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'));d.setDate(d.getDate()-7);}return out;}
function renderStreak(){const d=streakData||{};const today=datePlus(0),yesterday=datePlus(-1);let days=(d.lastDay===today||d.lastDay===yesterday)?(d.current||0):0;setStatusText('dailyStreak','🔥 Leerreeks: '+days+' dagen · record '+(d.best||0));}
async function recordDailyActivity(){if(!me||!allowed)return;const today=datePlus(0),yesterday=datePlus(-1),ref=doc(db,'users',me.uid,'activity','daily');try{const snap=await getDoc(ref),old=snap.exists()?snap.data():{};if(old.lastDay===today)return;const count=old.lastDay===yesterday?(old.current||0)+1:1;const nextData={current:count,best:Math.max(count,old.best||0),lastDay:today};await setDoc(ref,nextData);streakData=nextData;renderStreak();}catch(e){status('Leerreeks opslaan mislukt: '+e.message);}}
function start(exam=false){paused=false;answerReady=false;if(!allowed)return;const mode=practiceVariant==='daily'?'multiple':exam?'multiple':(REAL_MODES.includes($('exerciseMode').value)?$('exerciseMode').value:baseMode);const list=exam?words.filter(w=>['Woorden','Werkwoorden','Onregelmatige werkwoorden','Vervoegingen regelmatig','Vervoegingen onregelmatig','Getallen','Kloktijden','Jaardagen'].includes(w.cat)):pool();if(!list.length){status('Geen vragen beschikbaar.');return;}if(['multiple','reverse','listening'].includes(mode)&&new Set(words.map(w=>normalizeAnswer(mode==='multiple'?w.es:w.nl))).size<4){status('Minimaal vier verschillende antwoorden nodig.');return;}const variant=practiceVariant;stop();practiceVariant=variant;rememberAnswer('');session={done:0,good:0,bad:0,limit:practiceVariant==='daily'?10:exam?50:Math.max(1,Math.min(100,Math.round(Number($('limit').value)||10))),mode,exam,examPool:exam?[...list].sort(()=>Math.random()-.5).slice(0,50):null,questionQueue:exam?null:[...list].sort(()=>Math.random()-.5),errors:[],variant:practiceVariant};if(exam&&session.examPool.length<50){status('Voor het examen zijn minimaal 50 woorden nodig.');session=null;return;}updateSessionButtons();try{next();$('activeExercise').scrollIntoView({behavior:'smooth',block:'start'});}catch(e){console.error('Oefening starten mislukt',e);stop();status('Oefening kon niet starten: '+e.message);setStatusText('feedback','Startfout: '+e.message);}}
// v8.95: maximaal 1 kloktijd, 1 jaardag en 1 getal per blok van 10 vragen (niet bij 'Oefen mijn fouten' en examen).
const CAPPED_CATS=['Kloktijden','Jaardagen','Getallen'];
function takeCappedQuestion(){const q=session.questionQueue;if(session.variant==='mistakes')return q.shift();const block=Math.floor(session.done/10);if(session.capBlock!==block){session.capBlock=block;session.capUsed={};}let i=q.findIndex(w=>!CAPPED_CATS.includes(w.cat)||!session.capUsed[w.cat]);if(i<0)i=0;const w=q.splice(i,1)[0];if(w&&CAPPED_CATS.includes(w.cat))session.capUsed[w.cat]=true;return w;}
function next(){if(!session)return;answerReady=false;$('nextQuestion').disabled=true;if(session.limit&&session.done>=session.limit){finish();return;}let p;if(session.exam){p=session.examPool.slice(session.done,session.done+1);}else{if(!session.questionQueue.length){session.questionQueue=pool().sort(()=>Math.random()-.5);if(session.questionQueue.length>1&&session.questionQueue[0].id===last)session.questionQueue.push(session.questionQueue.shift());}p=session.questionQueue.length?[takeCappedQuestion()]:[];}if(!p.length){finish();return;}let weights=p.map(w=>{let s=scores.get(w.id);return 1+(level(s)==='new'?3:0)+Math.min(5,s?.bad||0)+(!s?.due||s.due<=datePlus(0)?2:0);});let r=Math.random()*weights.reduce((a,b)=>a+b,0),i=0;while(i<weights.length-1&&r>=weights[i])r-=weights[i++];current=p[i];last=current.id;window.dispatchEvent(new CustomEvent('spanishQuestionChanged',{detail:{category:current.cat}}));resetSpeech();showSentence(null);if(session.variant==='daily')session.mode=['multiple','reverse','listening'][Math.floor(Math.random()*3)];const mode=session.mode;const reverse=mode==='reverse';const clockSpanishChoice=current.cat==='Kloktijden'&&['multiple','reverse'].includes(mode)&&!!parseClockTime(current.nl);const calendarSpanishChoice=current.cat==='Jaardagen'&&['multiple','reverse'].includes(mode)&&!!parseCalendarDate(current.nl);session.clockSpanishChoice=clockSpanishChoice;session.calendarSpanishChoice=calendarSpanishChoice;const visualSpanishChoice=clockSpanishChoice||calendarSpanishChoice;$('question').classList.toggle('digital-clock-question',clockSpanishChoice);$('question').classList.toggle('calendar-question',calendarSpanishChoice);$('question').textContent=clockSpanishChoice?formatDigitalClock(parseClockTime(current.nl)):calendarSpanishChoice?'':mode==='speakingSpanish'?current.es:mode==='listening'?'🔊 Luister naar het Spaanse woord':reverse?current.es:current.nl;if(calendarSpanishChoice){drawCalendarChoice($('question'),parseCalendarDate(current.nl));$('question').setAttribute('aria-label',current.nl);}else $('question').removeAttribute('aria-label');$('activeExercise').classList.toggle('spanish-pronunciation-only',mode==='speakingSpanish');{const lang=localStorage.getItem('spaans-a1-ui-language')||'nl';const n=session.done+1;const total=session.limit;const label=lang==='es'?'Pregunta ':lang==='en'?'Question ':'Vraag ';const connector=lang==='es'?' de ':lang==='en'?' of ':' van ';$('progress').textContent=(session.exam?(lang==='es'?'Examen A1 · ':lang==='en'?'A1 exam · ':'A1-examen · '):'')+label+n+(total?connector+total:'');}setStatusText('feedback','');$('choices').replaceChildren();$('speakingControls').hidden=mode!=='speaking'&&mode!=='speakingSpanish';$('speakSkip').hidden=mode==='speakingSpanish';setStatusText('speakingStatus','');$('speakNow').disabled=false;$('speakSkip').disabled=false;$('typedForm').hidden=mode!=='typing';$('listenQuestion').hidden=mode!=='listening';if(mode==='speaking'||mode==='speakingSpanish'){const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Rec){setStatusText('speakingStatus','Spraakherkenning is niet beschikbaar in deze browser. Gebruik eventueel Chrome op Android of desktop.');$('speakNow').disabled=true;}return;}if(mode==='typing'){$('typedAnswer').value='';$('typedAnswer').disabled=false;$('submitTyped').disabled=false;$('typedAnswer').focus();return;}if(mode==='listening')speak(current.es);for(const w of choicesFor(current,visualSpanishChoice?false:reverse||mode==='listening')){let b=document.createElement('button');const label=visualSpanishChoice?w.es:reverse||mode==='listening'?w.nl:w.es;b.dataset.answerValue=label;if(visualSpanishChoice)b.textContent=label;else renderVisualChoice(b,w,label);b.onclick=()=>answer(normalizeAnswer(label)===normalizeAnswer(visualSpanishChoice?current.es:reverse||mode==='listening'?current.nl:current.es),b);$('choices').append(b);}}
async function answer(ok,button){if(!session||!current||timer)return;timer='saving';const activeSession=session;const w=current,mode=session.mode;rememberAnswer(w.es);showSentence(w);if(mode==='speaking'){$('speakNow').disabled=true;$('speakSkip').disabled=true;}const prior=scores.get(w.id)||{good:0,bad:0,streak:0,due:''};const updated={good:prior.good+(ok?1:0),bad:prior.bad+(ok?0:1),streak:ok?prior.streak+1:0,due:datePlus(ok?[0,1,1,2,4,7,14,30][Math.min(prior.streak+1,7)]:0)};const priorStreak=Number(prior.streak)||0,levelUp=ok&&priorStreak<5,newlyMastered=ok&&priorStreak===4;scores.set(w.id,updated);session.done++;session[ok?'good':'bad']++;window.dispatchEvent(new CustomEvent('spaans-usage',{detail:{questions:1}}));if(!ok)session.errors.push({nl:w.nl,es:w.es});setStatusText('feedback',ok?'✅ Goed!':'❌ Correct: '+((session.clockSpanishChoice||session.calendarSpanishChoice)?w.es:mode==='reverse'||mode==='listening'?w.nl:w.es));for(const b of $('choices').children){b.disabled=true;if(normalizeAnswer(b.dataset.answerValue||b.textContent)===normalizeAnswer((session.clockSpanishChoice||session.calendarSpanishChoice)?w.es:mode==='reverse'||mode==='listening'?w.nl:w.es))b.classList.add('correct');}if(!ok&&button)button.classList.add('wrong');$('typedAnswer').disabled=true;$('submitTyped').disabled=true;if($('speak').checked&&mode!=='listening')speak(w.es);// Start the timer immediately after feedback; Firestore must never block the countdown.
if(session!==activeSession)return;
timer=null;answerReady=true;$('nextQuestion').disabled=false;
if(!paused)scheduleNext();
void (async()=>{try{await setDoc(doc(db,'users',me.uid,'scores',w.id),updated);refreshVisibleDashboard();}catch(e){console.warn('Opslaan mislukt',e);}if(levelUp)try{await recordLevelProgress(newlyMastered);}catch(e){console.warn('Weekvoortgang opslaan mislukt',e);}try{await recordNewProgress(ok);if(activeSession.done===1)await recordDailyActivity();}catch(e){console.warn('Voortgang opslaan mislukt',e);}})();}


// Oefeninstellingen: dezelfde opmaak als Leerniveau, lokaal onthouden.
(function setupPracticeSettings(){
  const count=$('limit'),delay=$('autoAdvanceSeconds'),disable=$('disableAutoAdvance');
  const effectiveDelay=()=>disable.checked?0:Number(delay.value);
  // De handmatige keuze heeft altijd voorrang op een opgeslagen wachttijd.
  function syncAdvanceControls(){
    delay.disabled=disable.checked;
    delay.setAttribute('aria-disabled',String(disable.checked));
    delay.title=disable.checked?'Niet van toepassing: nooit automatisch doorgaan':'';
    const label=delay.closest('.subcategory-content');
    if(label)label.classList.toggle('auto-advance-manual',disable.checked);
  }

  // v9.31: alleen vaste keuzes. Een eerder bewaarde andere waarde (bijv. 2 s of 15 vragen) wordt de dichtstbijzijnde keuze; bij gelijke afstand de hoogste. 0 seconden = niet automatisch doorgaan.
  const COUNT_CHOICES=[5,10,20,30,50],DELAY_CHOICES=[0,1,3,5,10,20];
  function snapInput(el,choices,fallback){const n=Number(el.value);const wanted=el.value.trim()===''||!Number.isFinite(n)?fallback:n;const v=choices.reduce((best,c)=>Math.abs(c-wanted)<=Math.abs(best-wanted)?c:best);el.value=String(v);return v;}
  try{const v=localStorage.getItem('spaans-v63-question-count')??localStorage.getItem('spaans-v62-question-count');if(v!==null&&v!=='0')count.value=v;}catch(_){}
  try{const v=localStorage.getItem('spaans-v63-auto-advance')??localStorage.getItem('spaans-v62-auto-advance');if(v!==null)delay.value=v;}catch(_){}
  snapInput(count,COUNT_CHOICES,10);snapInput(delay,DELAY_CHOICES,3);
  try{disable.checked=localStorage.getItem('spaans-v813-disable-auto-advance')==='true';}catch(_){}
  const countSummary=$('questionCountSummary'),delaySummary=$('autoAdvanceSummary');
  function updateSummaries(){const countLang=localStorage.getItem('spaans-a1-ui-language')||'nl';countSummary.textContent='('+count.value+' '+({nl:'vragen',en:'questions',es:'preguntas'}[countLang]||'vragen')+')';const lang=['nl','en','es'].includes(localStorage.getItem('spaans-a1-ui-language'))?localStorage.getItem('spaans-a1-ui-language'):'nl';const labels={nl:{never:'Nooit automatisch doorgaan',off:'Uit',second:'seconde',seconds:'seconden'},en:{never:'Never advance automatically',off:'Off',second:'second',seconds:'seconds'},es:{never:'No avanzar nunca automáticamente',off:'Desactivado',second:'segundo',seconds:'segundos'}}[lang];delaySummary.textContent='('+(disable.checked?labels.never:delay.value==='0'?labels.off:delay.value+' '+(delay.value==='1'?labels.second:labels.seconds))+')';}
  syncAdvanceControls();updateSummaries();
  window.addEventListener('storage',e=>{if(e.key==='spaans-a1-ui-language')updateSummaries();});window.addEventListener('spanishLanguageChanged',updateSummaries);
  $('uiLanguageChoice')?.addEventListener('change',()=>setTimeout(updateSummaries,0));
  count.addEventListener('confirmed-setting',()=>{const v=snapInput(count,COUNT_CHOICES,10);try{localStorage.setItem('spaans-v63-question-count',String(v));}catch(_){}updateSummaries();});
  const applyAutoAdvanceSetting=()=>{
  try{localStorage.setItem('spaans-v813-disable-auto-advance',String(disable.checked));}catch(_){}
  syncAdvanceControls();updateSummaries();
  if(timer&&timer!=='saving'){clearTimeout(timer);timer=null;}
  if(session&&answerReady&&!paused&&!disable.checked)scheduleNext();
};
disable.addEventListener('change',applyAutoAdvanceSetting);

const timedChoice=$('enableTimedAdvance');
const saveTimedChoice=()=>{
  if(!timedChoice.checked)return;
  disable.checked=false;
  try{localStorage.setItem('spaans-v813-disable-auto-advance','false');}catch(_){}
  const v=snapInput(delay,DELAY_CHOICES,3);
  try{localStorage.setItem('spaans-v63-auto-advance',String(v));}catch(_){}
  syncAdvanceControls();updateSummaries();
  if(timer&&timer!=='saving'){clearTimeout(timer);timer=null;}
  if(session&&answerReady&&!paused)scheduleNext();
};
timedChoice.addEventListener('change',saveTimedChoice);
delay.addEventListener('focus',()=>{if(!timedChoice.checked){timedChoice.checked=true;saveTimedChoice();}});
delay.addEventListener('input',()=>{if(!timedChoice.checked)timedChoice.checked=true;saveTimedChoice();});
// A radio choice must always be selected, including after restoring stored settings.
const syncAdvanceRadios=()=>{timedChoice.checked=!disable.checked;};
disable.addEventListener('change',syncAdvanceRadios);
queueMicrotask(syncAdvanceRadios);

// Keep the checkbox authoritative, including when settings are reopened or restored.
const authoritativeSummary=()=>{
  const lang=['nl','en','es'].includes(localStorage.getItem('spaans-a1-ui-language'))?localStorage.getItem('spaans-a1-ui-language'):'nl';
  const names={nl:['Nooit automatisch doorgaan','Uit','seconde','seconden'],en:['Never advance automatically','Off','second','seconds'],es:['No avanzar nunca automáticamente','Desactivado','segundo','segundos']}[lang];
  const seconds=Math.max(0,Math.min(20,Number(delay.value)||0));
  delaySummary.textContent='('+(disable.checked?names[0]:seconds===0?names[1]:seconds+' '+(seconds===1?names[2]:names[3]))+')';
  delay.disabled=disable.checked;
};
disable.addEventListener('change',authoritativeSummary);
delay.addEventListener('change',authoritativeSummary);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)authoritativeSummary();});
queueMicrotask(authoritativeSummary);
  delay.addEventListener('confirmed-setting',()=>{const v=snapInput(delay,DELAY_CHOICES,3);try{localStorage.setItem('spaans-v63-auto-advance',String(v));}catch(_){}syncAdvanceControls();updateSummaries();authoritativeSummary();if(session&&answerReady&&!paused){if(timer&&timer!=='saving')clearTimeout(timer);timer=null;if(!disable.checked)scheduleNext();}});
})();
function scheduleNext(){if(timer&&timer!=='saving'){clearTimeout(timer);timer=null;}if(!session||paused||!answerReady||$('disableAutoAdvance').checked||!Number.isFinite(Number($('autoAdvanceSeconds').value))||Number($('autoAdvanceSeconds').value)<=0)return;if(timer&&timer!=='saving')clearTimeout(timer);timer=setTimeout(()=>{timer=null;if(session&&!paused&&answerReady&&!$('disableAutoAdvance').checked&&Number($('autoAdvanceSeconds').value)>0){try{next();}catch(e){console.error(e);stop();status('Volgende vraag mislukt: '+e.message);}}},Math.max(0,Math.min(20,Math.round(Number($('autoAdvanceSeconds').value)||0)))*1000);}
$('pauseQuestion').addEventListener('click',()=>{if(!session)return;paused=!paused;$('pauseQuestion').textContent=translateStatus(paused?'▶ Hervatten':'⏸ Pauze');$('nextQuestion').disabled=!answerReady;if(paused){if(timer&&timer!=='saving'){clearTimeout(timer);timer=null;}setStatusText('feedback',($('feedback').dataset.statusSource||'')+' · Gepauzeerd');}else{if(answerReady)scheduleNext();else setStatusText('feedback','');}});

let dailyStartTimer=null;
const dailyCountdownTexts=['De uitdaging begint over 1 seconde…','De uitdaging begint over 1 seconde…','Challenge starts in 1 second…','El desafío empieza en 1 segundo…'];
function clearDailyCountdown(){const el=$('status');if(el&&dailyCountdownTexts.includes(el.dataset.statusSource||el.textContent)){status('');}}
function cancelDailyStart(){if(dailyStartTimer!==null){clearTimeout(dailyStartTimer);dailyStartTimer=null;practiceVariant=null;clearDailyCountdown();}}
function startSpecial(variant){
 cancelDailyStart();
 if(!allowed){status('Log eerst in om te oefenen.');return;}
 if(session)stop();practiceVariant=variant;
 try{
  if(variant==='mistakes'&&!pool().length){status('Geen eerder fout beantwoorde woorden om te oefenen.');practiceVariant=null;return;}
  if(variant==='daily'&&pool().length<1){status('Geen woorden beschikbaar voor de daguitdaging.');practiceVariant=null;return;}
  if(variant==='daily'){
   const lang=localStorage.getItem('spaans-a1-ui-language')||'nl';
   status(lang==='es'?'El desafío empieza en 1 segundo…':lang==='en'?'Challenge starts in 1 second…':'De uitdaging begint over 1 seconde…');
   dailyStartTimer=setTimeout(()=>{dailyStartTimer=null;clearDailyCountdown();if(!allowed||practiceVariant!=='daily')return;try{start(false);}catch(e){practiceVariant=null;status('Oefening starten mislukt: '+e.message);}},1000);
  }else start(false);
 }catch(e){practiceVariant=null;status('Oefening starten mislukt: '+e.message);}
}
document.getElementById('dailyHeaderBack')?.addEventListener('click',cancelDailyStart,{capture:true});

$('dailyChallenge').addEventListener('click',()=>startSpecial('daily'));
$('practiceMistakes').addEventListener('click',()=>startSpecial('mistakes'));
$('start').addEventListener('click',cancelDailyStart,{capture:true});
$('nextQuestion').addEventListener('click',()=>{if(!session||!answerReady)return;if(timer&&timer!=='saving')clearTimeout(timer);timer=null;next();});
function showPerfectScore(s){
 if(!s||s.done<1||s.bad!==0||s.good!==s.done)return;
 const dialog=$('perfectScoreDialog');if(!dialog||dialog.open)return;
 const lang=localStorage.getItem('spaans-a1-ui-language')||'nl';
 const raw=$('settingsUsername')?.value?.trim()||'';
 const name=raw||({nl:'kanjer',en:'champion',es:'campeón'}[lang]);
 const t={
 nl:{eyebrow:'Foutloos afgerond',title:'Geweldig gedaan, '+name+'!',message:'Je hebt alle vragen goed beantwoord. Wat een mooie prestatie! Blijf zo oefenen, je maakt echt vooruitgang.',count:s.good+' van '+s.done+' goed',close:'Verder'},
 en:{eyebrow:'Perfect score',title:'Brilliant work, '+name+'!',message:'You answered every question correctly. That is a fantastic achievement! Keep practising, your progress is showing.',count:s.good+' out of '+s.done+' correct',close:'Continue'},
 es:{eyebrow:'Sin errores',title:'¡Excelente trabajo, '+name+'!',message:'Has respondido correctamente a todas las preguntas. ¡Un logro fantástico! Sigue practicando, tu progreso se nota.',count:s.good+' de '+s.done+' correctas',close:'Continuar'}
 }[lang]||null;
 if(!t)return;
 $('perfectScoreEyebrow').textContent=t.eyebrow;
 $('perfectScoreTitle').textContent=t.title;
 $('perfectScoreMessage').textContent=t.message;
 $('perfectScoreCount').textContent=t.count;
 $('perfectScoreClose').textContent=t.close;
 dialog.showModal();
}
$('perfectScoreClose').addEventListener('click',()=>{$('perfectScoreDialog').close();});

function finish(){const s=session;if(s?.done>0)window.dispatchEvent(new CustomEvent('spaans-usage',{detail:{exercises:1}}));if(s?.variant==='daily'&&me){try{localStorage.setItem('spaans-daily-'+me.uid+'-'+datePlus(0),JSON.stringify({done:s.done,good:s.good,bad:s.bad,percent:Math.round(s.good*100/Math.max(1,s.done))}));}catch(_){}}resetSpeech();showSentence(null);stop();$('activeExercise').hidden=true;$('question').textContent=s.exam?'🏆 A1-examen afgerond':'Sessie afgerond';$('progress').textContent=s.done+' vragen • '+s.good+' goed • '+s.bad+' fout'+(s.exam?' • Score: '+Math.round(100*s.good/Math.max(1,s.done))+'%':'');if(s.exam){const lines=s.errors.slice(0,15).map(x=>x.nl+' → '+x.es);setStatusText('feedback',lines.length?'Herhaal deze antwoorden: '+lines.join(' · '):'Uitstekend, alles goed!');}if(s.done>0&&s.bad===0)showPerfectScore(s);else if(s.done>0)window.showSessionResult?.({title:(()=>{const l=localStorage.getItem('spaans-a1-ui-language')||'nl';const T={nl:['A1-examen afgerond','Dagelijkse uitdaging afgerond','Sessie afgerond'],en:['A1 exam completed','Daily challenge completed','Session completed'],es:['Examen A1 terminado','Reto diario terminado','Sesión terminada']}[l]||['A1-examen afgerond','Dagelijkse uitdaging afgerond','Sessie afgerond'];return s.exam?T[0]:s.variant==='daily'?T[1]:T[2];})(),good:s.good,bad:s.bad,total:s.done,errors:(s.errors||[]).map(x=>({q:x.nl,a:x.es}))});}
$('typedForm').addEventListener('submit',e=>{e.preventDefault();if(session?.mode!=='typing'||!current)return;answer(normalizeAnswer($('typedAnswer').value)===normalizeAnswer(current.es),null);});
$('listenQuestion').onclick=()=>{if(session?.mode==='listening'&&current)speak(current.es);};

$('exerciseMode').onchange=()=>{stop();syncModeChoices();};
$('start').onclick=()=>{const mode=$('exerciseMode').value;
 // Oefenmodi die een eigen scherm of start hebben: niveautoetsen, dagelijkse uitdaging, fouten oefenen.
 if(mode==='levelTests'){if(session)stop();location.href='./tests.html?v=9.47';return;}
 if(mode==='daily'){$('dailyChallenge').click();return;}
 if(mode==='mistakes'){$('practiceMistakes').click();return;}
 if(mode==='conversation'){if(session)stop();window.dispatchEvent(new Event('startSpanishConversation'));return;}start(mode==='exam');};$('stop').onclick=stop;$('filter').onchange=stop;

// Extra A1 voorbeeldzinnen, uitsluitend gecontroleerde handmatige voorbeelden.
const SENTENCES={
'hola':['Hola, ¿cómo estás?','Hallo, hoe gaat het?'],
'gracias':['Muchas gracias por tu ayuda.','Hartelijk dank voor je hulp.'],
'casa':['Mi casa es pequeña.','Mijn huis is klein.'],
'perro':['El perro es muy simpático.','De hond is erg aardig.'],
'gato':['El gato duerme en casa.','De kat slaapt thuis.'],
'agua':['Quiero un vaso de agua.','Ik wil een glas water.'],
'pan':['Como pan por la mañana.','Ik eet brood in de ochtend.'],
'leche':['Bebo leche en el desayuno.','Ik drink melk bij het ontbijt.'],
'libro':['Leo un libro en español.','Ik lees een boek in het Spaans.'],
'escuela':['Voy a la escuela.','Ik ga naar school.'],
'familia':['Mi familia vive en España.','Mijn familie woont in Spanje.'],
'amigo':['Mi amigo habla español.','Mijn vriend spreekt Spaans.'],
'comer':['Me gusta comer fruta.','Ik eet graag fruit.'],
'beber':['Quiero beber agua.','Ik wil water drinken.'],
'hablar':['Quiero hablar español.','Ik wil Spaans spreken.'],
'estudiar':['Estudio español todos los días.','Ik studeer elke dag Spaans.'],
'vivir':['Quiero vivir en España.','Ik wil in Spanje wonen.'],
'caminar':['Me gusta caminar en el parque.','Ik wandel graag in het park.'],
'viajar':['Quiero viajar a Madrid.','Ik wil naar Madrid reizen.'],
'comprar':['Quiero comprar pan.','Ik wil brood kopen.'],
'rojo':['El coche es rojo.','De auto is rood.'],
'azul':['El cielo es azul.','De lucht is blauw.'],
'hoy':['Hoy hace buen tiempo.','Vandaag is het mooi weer.'],
'mañana':['Mañana voy al mercado.','Morgen ga ik naar de markt.'],
'grande':['La casa es grande.','Het huis is groot.'],
'pequeño':['El perro es pequeño.','De hond is klein.'],
'café':['Quiero un café, por favor.','Ik wil graag koffie.'],
'manzana':['Como una manzana.','Ik eet een appel.'],
'mesa':['El libro está en la mesa.','Het boek ligt op tafel.'],
'ciudad':['La ciudad es bonita.','De stad is mooi.']};
let speechRecognition=null;
function resetSpeech(){if(speechRecognition){try{speechRecognition.abort();}catch(_){}}speechRecognition=null;}
$('speakNow').onclick=async()=>{
 if(!session||!['speaking','speakingSpanish'].includes(session.mode)||!current||timer)return;
 // Ask for microphone access only after the user starts a speaking exercise.
 if(!window.isSecureContext){setStatusText('speakingStatus','Microfoon vereist HTTPS. Open de app via de beveiligde website.');return;}
 if(!navigator.mediaDevices?.getUserMedia){setStatusText('speakingStatus','Microfoontoegang wordt niet ondersteund door deze browser.');return;}
 $('speakNow').disabled=true;
 setStatusText('speakingStatus','Microfoontoestemming controleren…');
 try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:true});
   stream.getTracks().forEach(track=>track.stop());
 }catch(e){
   $('speakNow').disabled=false;
   $('speakingStatus').textContent=(e.name==='NotAllowedError'||e.name==='PermissionDeniedError')
     ?'Microfoon geweigerd. Sta de microfoon toe via de site-instellingen van je browser en probeer opnieuw.'
     :e.name==='NotFoundError'?'Geen microfoon gevonden. Controleer of een microfoon is aangesloten.'
     :'Microfoon niet beschikbaar: '+(e.message||e.name);
   return;
 }
 if(!session||!['speaking','speakingSpanish'].includes(session.mode)||!current||timer){$('speakNow').disabled=false;return;}

 const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Rec){setStatusText('speakingStatus','Spraakherkenning wordt niet ondersteund.');return;}
 const word=current,rec=new Rec();speechRecognition=rec;rec.lang='es-ES';rec.interimResults=false;rec.maxAlternatives=5;
 $('speakNow').disabled=true;setStatusText('speakingStatus','🎙️ Luisteren...');
 rec.onresult=e=>{if(speechRecognition!==rec||!session||current!==word)return;const heard=Array.from(e.results[0]).map(a=>a.transcript);const correct=heard.some(x=>normalizeAnswer(x)===normalizeAnswer(word.es));setStatusText('speakingStatus','Herkend: '+heard[0]);speechRecognition=null;answer(correct,null);};
 rec.onerror=e=>{if(speechRecognition!==rec)return;setStatusText('speakingStatus','Microfoonfout: '+e.error+'. Probeer opnieuw of kies Toon antwoord.');$('speakNow').disabled=false;};
 rec.onend=()=>{if(speechRecognition===rec){speechRecognition=null;$('speakNow').disabled=false;if($('speakingStatus').dataset.statusSource==='🎙️ Luisteren...')setStatusText('speakingStatus','Geen spraak herkend. Probeer opnieuw.');}};
 try{rec.start();}catch(e){speechRecognition=null;$('speakNow').disabled=false;setStatusText('speakingStatus','Kan microfoon niet starten: '+e.message);}
};
$('speakSkip').onclick=()=>{if(!session||session.mode!=='speaking'||!current||timer)return;resetSpeech();setStatusText('speakingStatus','Antwoord getoond, als fout geregistreerd.');answer(false,null);};
function exampleFor(w){
 if(!w)return null;
 const spanish=String(w.es||'').trim(),dutch=String(w.nl||'').trim();
 if(!spanish||!dutch)return null;
 const fixed=SENTENCES[normalizeAnswer(spanish)];
 if(fixed&&w.cat!=='Getallen'&&!w.cat.startsWith('Vervoegingen'))return fixed;
 // Neutrale grammaticaal correcte voorbeeldzinnen voor elk woord, ook getallen en vervoegingen.
 // Deze vragen tonen het woord in een echte Spaanse zin zonder onjuiste woordsoort-aannames.
 const quoted=spanish.replace(/[«»]/g,'');
 if(w.cat==='Kloktijden')return ['¿Cómo se dice la hora «'+dutch+'» en español?','Hoe zeg je de tijd '+dutch+' in het Spaans?'];
 if(w.cat==='Jaardagen')return ['¿Cómo se dice la fecha «'+dutch+'» en español?','Hoe zeg je de datum '+dutch+' in het Spaans?'];
 if(w.cat==='Getallen')return ['El número es «'+quoted+'».','Het getal is '+dutch+'.'];
 if(w.cat==='Werkwoorden'||w.cat==='Onregelmatige werkwoorden')return ['Quiero aprender el verbo «'+quoted+'».','Ik wil het werkwoord '+dutch+' leren.'];
 if(w.cat.startsWith('Vervoegingen'))return ['¿Cómo se usa «'+quoted+'» en una frase?','Hoe gebruik je '+dutch+' in een zin?'];
 return ['¿Qué significa «'+quoted+'»?','Wat betekent '+dutch+'?'];
}
function showSentence(w){const example=exampleFor(w);$('sentencePanel').hidden=!example;if(example){$('sentenceSpanish').textContent=example[0];$('sentenceDutch').textContent=example[1];$('speakSentence').onclick=()=>speak(example[0]);}}

function refreshVisibleDashboard(){const dialog=$('statsDialog');if(dialog?.open)dashboard();}
function dashboard(){const summary=$('dashboardSummary');summary.replaceChildren();let totalGood=0,totalBad=0,due=0;const counts=Object.fromEntries(LEVELS.map(l=>[l[0],0]));for(const w of words){const sc=scores.get(w.id),lv=level(sc);totalGood+=sc?.good||0;totalBad+=sc?.bad||0;counts[lv]++;if(sc&&(!sc.due||sc.due<=datePlus(0)))due++;}const mastered=counts.mastered,underway=counts.l1+counts.l2+counts.l3+counts.l4;const tiles=[['Woorden',words.length],['Vandaag herhalen',due],['Onderweg (1-4 goed op rij)',underway],['Beheerst',mastered]];for(const [label,value] of tiles){const tile=document.createElement('div');tile.className='dashboard-tile';const strong=document.createElement('strong');strong.textContent=value;const name=document.createElement('span');name.textContent=label;tile.append(strong,name);summary.append(tile);}// Visualisaties worden uitsluitend uit de bestaande persoonlijke Firebase-scores berekend.
const charts=$('statsCharts');if(charts){charts.replaceChildren();
 const chartCard=(title,explanation)=>{const card=document.createElement('section');card.className='stat-chart-card';const heading=document.createElement('h3');heading.textContent=title;card.append(heading);const info=document.createElement('p');info.className='stat-chart-explanation';info.textContent=explanation;card.append(info);charts.append(card);return card;};
 const pct=(n,total)=>total?Math.round(100*n/total):0;
 const answered=totalGood+totalBad;
 const accuracy=chartCard('Goed en fout','Toont het aandeel goede antwoorden van alle antwoorden die je hebt gegeven.');
 const donut=document.createElement('div');donut.className='stat-donut';donut.style.setProperty('--pct',pct(totalGood,answered)+'%');donut.setAttribute('role','img');donut.setAttribute('aria-label',answered?`${totalGood} goed en ${totalBad} fout, ${pct(totalGood,answered)} procent correct`:'Nog geen antwoorden');
 const center=document.createElement('span');center.className='stat-donut-center';center.textContent=answered?pct(totalGood,answered)+'%':'0%';donut.append(center);accuracy.append(donut);
 const legend=document.createElement('p');legend.className='stat-chart-legend';legend.textContent=totalGood+' goed  ·  '+totalBad+' fout';accuracy.append(legend);
 const levels=chartCard('Leerniveaus','Toont per niveau hoeveel woorden je hebt, van Nieuw via Beginner (1 goed op rij) tot Beheerst (5 goed op rij). Een fout antwoord zet een woord terug naar Oefenen.');const distribution=document.createElement('div');distribution.className='stat-distribution';
 for(const [key,label,hint,color] of LEVELS){const count=counts[key];const row=document.createElement('div');row.className='stat-dist-row';const line=document.createElement('div');line.className='stat-dist-label';const name=document.createElement('span');name.textContent=label+' · '+hint;const val=document.createElement('strong');val.textContent=count+' ('+pct(count,words.length)+'%)';line.append(name,val);const track=document.createElement('div');track.className='stat-dist-track';const fill=document.createElement('div');fill.className='stat-dist-fill';fill.style.width=pct(count,words.length)+'%';fill.style.background=color;track.append(fill);row.append(line,track);distribution.append(row);}levels.append(distribution);
 const categories=chartCard('Voortgang per hoofdgroep','Toont per woordgroep hoe de woorden over de leerniveaus verdeeld zijn (groen = beheerst, geel/oranje = onderweg, blauw = nieuw). De cijfers geven beheerst / totaal aan.');const bars=document.createElement('div');bars.className='stat-category-bars';
 for(const cat of CATS){const list=words.filter(w=>w.cat===cat);const per=Object.fromEntries(LEVELS.map(l=>[l[0],0]));for(const w of list)per[level(scores.get(w.id))]++;const done=per.mastered;const row=document.createElement('div');row.className='stat-category-row';const title=document.createElement('div');title.className='stat-dist-label';const name=document.createElement('span');name.textContent=cat;const value=document.createElement('strong');value.textContent=done+' / '+list.length;title.append(name,value);const track=document.createElement('div');track.className='stat-dist-track';track.style.display='flex';track.title=LEVELS.filter(l=>per[l[0]]).map(l=>l[1]+': '+per[l[0]]).join(' · ');for(const [key,,,color] of LEVELS){if(!per[key])continue;const fill=document.createElement('div');fill.className='stat-dist-fill';fill.style.width=(list.length?100*per[key]/list.length:0)+'%';fill.style.background=color;fill.style.borderRadius='0';track.append(fill);}row.append(title,track);bars.append(row);}categories.append(bars);
 const weeksCard=chartCard('Voortgang over tijd','Toont per week hoe vaak een woord een leerniveau omhoog ging (lichtgroen) en hoeveel woorden die week Beheerst werden (donkergroen). Wordt bijgehouden vanaf versie 8.91.');
 const keys=recentWeekKeys(8),rows=keys.map(k=>({k,up:Number(progressWeeks[k]?.up)||0,m:Number(progressWeeks[k]?.mastered)||0})),max=Math.max(1,...rows.map(r=>r.up));
 const months=['jan','feb','mrt','apr','mei','jun','jul','aug','sep','okt','nov','dec'],lbl=k=>{const [,mm,dd]=k.split('-');return Number(dd)+' '+months[Number(mm)-1];};
 const plot=document.createElement('div');plot.className='stat-weeks';plot.setAttribute('role','img');plot.setAttribute('aria-label','Niveaus omhoog per week: '+rows.map(r=>lbl(r.k)+' '+r.up+' (beheerst '+r.m+')').join(', '));
 for(const r of rows){const col=document.createElement('div');col.className='stat-week';col.title='Week van '+lbl(r.k)+': '+r.up+' niveaus omhoog, '+r.m+' beheerst';const num=document.createElement('span');num.className='stat-week-num';num.textContent=r.up||'';const bar=document.createElement('div');bar.className='stat-week-bar';bar.style.height=(r.up?Math.max(4,100*r.up/max):0)+'%';const m=document.createElement('div');m.className='stat-week-mastered';m.style.height=(r.up?100*r.m/r.up:0)+'%';bar.append(m);const area=document.createElement('div');area.className='stat-week-area';area.append(num,bar);const name=document.createElement('span');name.className='stat-week-label';name.textContent=lbl(r.k);col.append(area,name);plot.append(col);}
 weeksCard.append(plot);const thisWeek=rows[rows.length-1],total=rows.reduce((a,r)=>a+r.up,0);const wl=document.createElement('p');wl.className='stat-chart-legend';wl.textContent=total?'Deze week '+thisWeek.up+' niveaus omhoog, '+thisWeek.m+' beheerst  ·  8 weken: '+total:'Nog geen voortgang opgeslagen. Oefen en kom terug: elke stap omhoog telt mee.';weeksCard.append(wl);
}
}
$('dailyStreak').onclick=()=>{if($('settingsDialog').open)$('settingsDialog').close();dashboard();$('statsDialog').showModal();};
$('resetBtn').onclick=async()=>{if(!allowed||!confirm('Jouw persoonlijke statistieken wissen?'))return;try{let s=await getDocs(collection(db,'users',me.uid,'scores'));for(let i=0;i<s.docs.length;i+=400){let b=writeBatch(db);for(let x of s.docs.slice(i,i+400))b.delete(x.ref);await b.commit();}status('Statistieken gereset.');}catch(e){status('Reset mislukt: '+e.message);}};
$('aboutBtn').onclick=()=>$('about').showModal();$('aboutClose').onclick=()=>$('about').close();$('statsClose').onclick=()=>$('statsDialog').close();
const adminOnly=()=>me&&allowed&&me.email.toLowerCase()===OWNER;
$('adminBtn').onclick=()=>{if(!adminOnly())return;$('adminDialog').showModal();refreshAdmin();void loadMaxChallenges();void loadLastImport();};
// v9.21: datum van de laatste woordenimport voor de tegel in Beheer (settings/import, alleen beheerder schrijft).
async function loadLastImport(){if(!adminOnly())return;try{const snap=await getDoc(doc(db,'settings','import'));const d=snap.exists()?snap.data():null;document.dispatchEvent(new CustomEvent('spaans-last-import',{detail:d?{at:d.at?.toDate?.()||null,total:d.total??null,removed:d.removed??null}:null}));}catch(e){console.warn('settings/import niet gelezen:',e.message);}}
// Instelling: maximaal aantal openstaande (niet-afgesloten) uitdagingen per gebruiker, 0 t/m 100. Opslag: settings/challenges.
const MAX_CHALLENGES_DEFAULT=10;
async function loadMaxChallenges(){if(!adminOnly())return;const input=$('maxChallengesInput'),out=$('maxChallengesStatus');if(!input)return;
 try{const snap=await getDoc(doc(db,'settings','challenges'));const v=snap.exists()?snap.data().maxChallenges:null;input.value=Number.isInteger(v)&&v>=0&&v<=100?v:MAX_CHALLENGES_DEFAULT;out.textContent=snap.exists()?'':'Nog niet ingesteld: standaardwaarde '+MAX_CHALLENGES_DEFAULT+' is actief.';}
 catch(e){input.value=MAX_CHALLENGES_DEFAULT;out.textContent='Instelling lezen mislukt: '+e.message;}}
$('maxChallengesSave')?.addEventListener('click',async()=>{if(!adminOnly())return;const input=$('maxChallengesInput'),out=$('maxChallengesStatus');
 const raw=String(input.value).trim(),n=Number(raw);
 if(raw===''||!Number.isInteger(n)||n<0||n>100){out.textContent='Vul een geheel getal in van 0 tot en met 100.';return;}
 try{await setDoc(doc(db,'settings','challenges'),{maxChallenges:n});out.textContent='Opgeslagen: maximaal '+n+' openstaande '+(n===1?'uitdaging':'uitdagingen')+' per gebruiker.';}
 catch(e){out.textContent='Opslaan mislukt: '+e.message;}});
$('adminClose').onclick=()=>$('adminDialog').close();$('refreshAdmin').onclick=refreshAdmin;
async function refreshAdmin(){if(!adminOnly())return;try{let us=await getDocs(collection(db,'users')),inv=await getDocs(collection(db,'invites'));$('userList').replaceChildren();$('inviteList').replaceChildren();for(let d of us.docs){let u=d.data(),row=document.createElement('div');row.className='user';let text=document.createElement('div');text.className='user-details';let em=document.createElement('strong');em.textContent=u.email;let info=document.createElement('small');info.textContent=adminUserInfo(u);text.append(em,document.createElement('br'),info);row.append(text);if(d.id!==me.uid)for(let [label,value] of [['Ban','banned'],['Deblokkeer','active'],['Verwijder toegang','removed']]){let b=document.createElement('button');b.textContent=label;b.onclick=async()=>{if(!confirm(label+' voor '+u.email+'?'))return;try{await updateDoc(d.ref,{status:value});if(value==='removed')await setDoc(doc(db,'invites',u.email),{status:'removed'});await refreshAdmin();}catch(e){adminStatus(e.message);}};row.append(b);}const del=d.id!==me.uid&&deleteUserButton({uid:d.id,email:u.email});if(del)row.append(del);$('userList').append(row);}const userEmails=new Set(us.docs.map(d=>String(d.data().email||'').toLowerCase()));for(let d of inv.docs){let p=document.createElement('p');p.textContent=[d.id,d.data().status,inviteMailLabel(d.data())].filter(Boolean).join(' | ');/* v9.36: uitgenodigd maar (nog) geen profiel: ook te verwijderen */const del=!userEmails.has(d.id)&&deleteUserButton({uid:d.data().uid,email:d.id});if(del){const row=document.createElement('div');row.className='invite-row';row.append(p,del);$('inviteList').append(row);}else $('inviteList').append(p);}void refreshRequestHistory(new Set([...userEmails,...inv.docs.map(d=>d.id)]));adminStatus('Gebruikers bijgewerkt.');}catch(e){adminStatus('Fout: '+e.message);}}
document.addEventListener('spaans-user-deleted',()=>{void refreshAdmin();window.spaansPresenceRefresh?.();});
// v9.47: uitnodiging vastleggen; met mail=true zet het mailscript (apps-script/Code.gs) hem binnen ca. 5 minuten op de post.
async function saveInvite(email,mail=false){
 const box=$('inviteText'),invitation=window.spaansInvitation(email);
 box.value=invitation.text;box.dataset.subject=invitation.subject;
 await setDoc(doc(db,'invites',email),{status:'invited',invitedAt:serverTimestamp(),...(mail?{mailStatus:'queued',mailQueuedAt:serverTimestamp(),mailSubject:invitation.subject,mailText:invitation.text}:{})});
}
$('inviteForm').onsubmit=async e=>{e.preventDefault();if(!adminOnly())return;const email=$('inviteEmail').value.trim().toLowerCase();try{await saveInvite(email);await refreshAdmin();}catch(err){adminStatus(err.message);}};
// Het mailscript schrijft regelmatig settings/mailer. Ontbreekt dat of is het oud, dan verstuurt het script (nog) geen uitnodigingen.
async function inviteMailerActive(){try{const at=(await getDoc(doc(db,'settings','mailer'))).data()?.invitesAt?.toMillis?.()||0;return Date.now()-at<60*60*1000;}catch(e){console.warn('settings/mailer niet gelezen:',e.message);return false;}}
const inviteMailDate=t=>t?.toDate?t.toDate().toLocaleString({nl:'nl-NL',en:'en-GB',es:'es-ES'}[statusLang()],{day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'}):'';
function inviteMailLabel(d){
 const since=ms=>Date.now()-(d.mailQueuedAt?.toMillis?.()??Date.now())>ms;
 if(d.mailStatus==='sent')return translateStatus('📧 verstuurd')+' '+inviteMailDate(d.mailSentAt);
 if(d.mailStatus==='failed')return translateStatus('❌ mail mislukt')+(d.mailError?': '+d.mailError:'');
 if(d.mailStatus==='queued')return translateStatus(since(30*60*1000)?'⚠ mail wacht nog, mailscript niet actief?':'⏳ mail wordt verstuurd');
 if(d.mailStatus==='sending')return translateStatus(since(30*60*1000)?'⚠ onbekend of de mail is verstuurd':'⏳ mail wordt verstuurd');
 return '';
}
let inviteMailWatch=null;
function watchInviteMail(email){
 inviteMailWatch?.();
 const stop=inviteMailWatch=onSnapshot(doc(db,'invites',email),async snap=>{
  const d=snap.data();if(d&&d.mailStatus!=='sent'&&d.mailStatus!=='failed')return;
  stop();if(inviteMailWatch===stop)inviteMailWatch=null;
  if(!d||!adminOnly())return;
  await refreshAdmin();
  adminStatus(d.mailStatus==='sent'?'Uitnodiging verstuurd naar '+email+'.':'Uitnodiging niet verstuurd naar '+email+': '+(d.mailError||''));
 },e=>console.warn('Status uitnodiging niet gelezen:',e.message));
}
// Terugval zolang het mailscript geen uitnodigingen verstuurt (v9.45): op de computer Gmail van de beheerder, via de
// accountkeuze van Google; op telefoon/tablet werkt zo'n Gmail-link niet, daar de mail-app.
const gmailComposeUrl=(to,subject,body)=>{const e=encodeURIComponent,compose='https://mail.google.com/mail/u/?authuser='+e(OWNER)+'&view=cm&fs=1&tf=cm&to='+e(to)+'&su='+e(subject)+'&body='+e(body);return 'https://accounts.google.com/AccountChooser?Email='+e(OWNER)+'&continue='+e(compose);};
function openInviteMail(recipient){
 const body=$('inviteText').value.trim(),subject=$('inviteText').dataset.subject;
 const touch=/Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent||'')||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 if(touch){
  window.location.href='mailto:'+encodeURIComponent(recipient)+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
  adminStatus('Het mailscript is nog niet actief, daarom wordt je mail-app geopend. Kies bij Van zandtkasteel@gmail.com en tik op Verzenden.');
  return;
 }
 const a=document.createElement('a');
 a.href=gmailComposeUrl(recipient,subject,body);a.target='_blank';a.rel='noopener noreferrer';
 document.body.append(a);a.click();a.remove();
 adminStatus('Het mailscript is nog niet actief, daarom wordt Gmail geopend. Klik daar zelf op Verzenden.');
}
$('mailInvite').addEventListener('click',async()=>{
 if(!adminOnly()||!$('inviteForm').reportValidity())return;
 const email=$('inviteEmail').value.trim().toLowerCase(),button=$('mailInvite');
 button.disabled=true;
 try{
  const [snap,active]=await Promise.all([getDoc(doc(db,'invites',email)),inviteMailerActive()]),d=snap.exists()?snap.data():{};
  if(d.status==='accepted'){adminStatus('Niet verstuurd: deze gebruiker heeft al een account: '+email);return;}
  if(active&&(d.mailStatus==='queued'||d.mailStatus==='sending')&&Date.now()-(d.mailQueuedAt?.toMillis?.()??Date.now())<30*60*1000){watchInviteMail(email);adminStatus('De uitnodiging staat al klaar en vertrekt binnen ongeveer 5 minuten.');return;}
  if(d.mailStatus==='sent'&&!confirm(translateStatus('Deze uitnodiging is al verstuurd. Opnieuw versturen?')+'\n'+email+' · '+inviteMailDate(d.mailSentAt)))return;
  await saveInvite(email,active);
  if(!active){openInviteMail(email);return;}
  await refreshAdmin();
  adminStatus('De uitnodiging vertrekt binnen ongeveer 5 minuten vanuit zandtkasteel@gmail.com naar '+email);
  watchInviteMail(email);
 }catch(e){adminStatus('Uitnodiging niet verstuurd naar '+email+': '+e.message);}
 finally{button.disabled=false;}
});
 $('copyInvite').onclick=async()=>{try{await navigator.clipboard.writeText($('inviteText').value);adminStatus('Uitnodiging gekopieerd.');}catch(_){$('inviteText').select();}};
const SHEET_TABS={'Woorden':'Woorden','Werkwoorden':'Regelmatige_Werkwoorden','Onregelmatige werkwoorden':'Onregelmatige_werkwoorden','Vervoegingen regelmatig':'Vervoegingen regelmatig','Vervoegingen onregelmatig':'Vervoegingen onregelmatig','Getallen':'Getallen 0-1000','Kloktijden':'Kloktijden','Jaardagen':'Jaardagen'};
const SHEET_ID='10X0Gpykod4E8mGQT6sm5VWOETZ1ByA-1Tum0iMX80lE',GOOGLE_CLIENT='279078447095-bfoloeo6hh5ahrd44mkbl8cagng5h3br.apps.googleusercontent.com';
window.SVT_SHEET_CONFIG=Object.freeze({SHEET_ID,GOOGLE_CLIENT,SHEET_TABS,CATS}); // v8.92: voor de testpagina beheer
// v9.33: woordpakketten (vocabulary-pack.js). Alleen de beheerder schrijft ze.
async function savePacks(list,cats=CATS){const b=writeBatch(db);for(const cat of cats)b.set(packRef(db,cat),packData(cat,list.filter(w=>w.cat===cat)));await b.commit();}
// Huidige woorden voor de import: uit de pakketten als die gelijk lopen met vocabulary, anders de hele collectie.
async function currentWords(){const list=unpack((await getDocsFromServer(collection(db,PACKS))).docs);if(list){const n=(await getCountFromServer(collection(db,'vocabulary'))).data().count;if(n===list.length)return {list,packed:true};}return {list:(await getDocsFromServer(collection(db,'vocabulary'))).docs.map(d=>({id:d.id,...d.data()})),packed:false};}
// v9.33: schrijft alleen nieuwe, gewijzigde en verwijderde woorden (was: elke keer alle woorden opnieuw).
async function importSheets(token){let total=0,removed=0;const {list,packed}=await currentWords(),byId=new Map(list.map(w=>[w.id,w])),touched=new Set();
 for(const cat of CATS){const range=encodeURIComponent("'"+SHEET_TABS[cat]+"'!A2:H"),response=await fetch('https://sheets.googleapis.com/v4/spreadsheets/'+SHEET_ID+'/values/'+range,{headers:{Authorization:'Bearer '+token}});if(!response.ok)throw Error(cat+': '+response.status);const rows=(await response.json()).values||[];
  const next=new Map();for(const row of rows){if(!row[0]||!row[1])continue;const id=safeId(cat,row[0],row[1]);next.set(id,{id,cat,nl:row[0],es:row[1],subcat:String(row[7]||'Overig').trim()||'Overig'});total++;}
  if(!next.size)continue;// leeg tabblad: bestaande woorden laten staan
  const changed=[...next.values()].filter(w=>{const o=byId.get(w.id);return !o||o.cat!==w.cat||o.nl!==w.nl||o.es!==w.es||o.subcat!==w.subcat;}),stale=list.filter(w=>w.cat===cat&&!next.has(w.id));
  for(let i=0;i<changed.length;i+=350){const b=writeBatch(db);for(const {id,...data} of changed.slice(i,i+350))b.set(doc(db,'vocabulary',id),data);await b.commit();}
  for(let i=0;i<stale.length;i+=350){const b=writeBatch(db);for(const w of stale.slice(i,i+350))b.delete(doc(db,'vocabulary',w.id));await b.commit();}
  for(const w of stale)byId.delete(w.id);for(const w of changed)byId.set(w.id,w);removed+=stale.length;if(changed.length||stale.length)touched.add(cat);
 }
 // Pas na de woorden zelf: gaat er onderweg iets mis, dan herstelt een nieuwe import het verschil.
 const cats=packed?[...touched]:CATS;if(cats.length)await savePacks([...byId.values()],cats);
 return {total,removed};}
$('import').onclick=()=>{if(!adminOnly())return;if(!window.google?.accounts?.oauth2){$('importStatus').textContent='Google-login nog niet geladen.';return;}if(!confirm('Woorden uit Google Sheets importeren? Woorden die niet meer in het Google-bestand staan, worden uit de app verwijderd.'))return;google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT,scope:'https://www.googleapis.com/auth/spreadsheets.readonly',callback:async r=>{if(r.error){$('importStatus').textContent=r.error;return;}try{const {total,removed}=await importSheets(r.access_token);try{await setDoc(doc(db,'settings','import'),{at:serverTimestamp(),total,removed});}catch(e){console.warn('settings/import niet opgeslagen:',e.message);}void loadLastImport();$('importStatus').textContent=total+' woorden/vervoegingen geïmporteerd, inclusief onderwerpen uit kolom H'+(removed?'; '+removed+' verouderde woorden verwijderd.':'.');}catch(e){$('importStatus').textContent='Importfout: '+e.message;}}}).requestAccessToken();};
// Serviceworker-registratie en updates worden beheerd door update.js.

// Save the pronunciation preference locally per browser.
const pronunciationToggle=document.getElementById('speak');
try{const preference=localStorage.getItem('spaans-auto-speak');if(preference!==null)pronunciationToggle.checked=preference==='true';}catch(_){}
pronunciationToggle.addEventListener('change',()=>{try{localStorage.setItem('spaans-auto-speak',String(pronunciationToggle.checked));}catch(_){}});

// Bijgewerkt overzicht van de geselecteerde hoofdgroepen, ook bij het uitklappen.
const groupSummary=document.getElementById('practiceGroupsSummary');
function updatePracticeGroupSummary(){groupSummary.textContent='('+selected.size+' van '+CATS.length+' geselecteerd)';$('wordCategories').hidden=true;}
document.getElementById('tabs').addEventListener('change',updatePracticeGroupSummary);
updatePracticeGroupSummary();

// Selecteer of wis alle hoofdgroepen met dezelfde change-handler als handmatig klikken.
function setAllPracticeGroups(checked){
  for(const input of document.querySelectorAll('#tabs input.main-group-checkbox')){
    if(input.checked!==checked){input.checked=checked;input.dispatchEvent(new Event('change',{bubbles:true}));}
  }
  updatePracticeGroupSummary();
}
document.getElementById('selectAllGroups').addEventListener('click',()=>setAllPracticeGroups(true));
document.getElementById('clearAllGroups').addEventListener('click',()=>setAllPracticeGroups(false));


// Single-choice oefenmodus; de bestaande select blijft de bron voor de oefenlogica.

function syncModeChoices(){
 const select=$('exerciseMode');
 if(REAL_MODES.includes(select.value))baseMode=select.value;
 for(const radio of modeChoices)radio.checked=radio.value===select.value;
 const summary=$('exerciseModeSummary');
 const chosen=modeChoices.find(r=>r.checked);
 // Groene knop: 'Start Oefenen: <gekozen oefenmodus>' (inclusief vlaggen).
 const startBtn=$('start');
 if(startBtn){
  const frag=document.createDocumentFragment();
  const title=document.createElement('span');title.className='practice-start-title';
  title.appendChild(document.createTextNode('Start Oefenen: '));
  if(chosen){const label=chosen.closest('label');for(const node of label.childNodes){if(node===chosen)continue;title.appendChild(node.cloneNode(true));}}
  frag.appendChild(title);
  const hint=document.createElement('span');hint.className='practice-start-hint';hint.textContent='Kies hieronder je woorden en oefenmodus';frag.appendChild(hint);
  startBtn.replaceChildren(frag);
 }
 if(!summary)return;
 // Clone the actual visible option, including flag images, instead of a stale text label.
 if(chosen){
  const label=chosen.closest('label');
  const fragment=document.createDocumentFragment();
  for(const node of label.childNodes){if(node===chosen)continue;fragment.appendChild(node.cloneNode(true));}
  summary.replaceChildren(fragment);
 }else summary.textContent=select.selectedOptions[0]?.textContent.trim()||'';
}

function modeStorageKey(){return me&&me.uid?'spanish-trainer-mode-v6:'+me.uid:null;}
function restoreUserMode(){
  const key=modeStorageKey();let saved=null;
  try{if(key)saved=localStorage.getItem(key);}catch(e){console.warn('Oefenmodus kon niet worden gelezen',e);}
  const select=$('exerciseMode');select.value=[...select.options].some(o=>o.value===saved)?saved:'multiple';
  syncModeChoices();
}
$('exerciseMode').addEventListener('change',syncModeChoices);
modeChoices.forEach(radio=>radio.addEventListener('change',()=>{
  if(!radio.checked)return;
  const select=$('exerciseMode');select.value=radio.value;
  select.dispatchEvent(new Event('change',{bubbles:true}));
  syncModeChoices();
  const key=modeStorageKey();try{if(key)localStorage.setItem(key,radio.value);}catch(e){console.warn('Oefenmodus kon niet worden bewaard',e);}
}));
syncModeChoices();

// Leerniveau: een radiokeuze, met behoud van de bestaande filter-logica.

function syncLevelChoices(){
 const select=$('filter');
 for(const radio of levelChoices)radio.checked=radio.value===select.value;
 const option=select.selectedOptions[0];
 $('learningLevelSummary').textContent=option?'('+option.textContent.trim()+')':'';
}
function levelStorageKey(){return me&&me.uid?'spanish-trainer-level-v6:'+me.uid:null;}
function restoreUserLevel(){
 let saved=null;const key=levelStorageKey();
 try{if(key)saved=localStorage.getItem(key);}catch(e){console.warn('Leerniveau niet gelezen',e);}
 const select=$('filter');select.value=[...select.options].some(o=>o.value===saved)?saved:'all';
 syncLevelChoices();
}
// v8.97: hoofdgroepen per gebruiker onthouden
function groupsStorageKey(){return me&&me.uid?'spaans-groups-v897:'+me.uid:null;}
function saveUserGroups(){const key=groupsStorageKey();if(!key)return;try{localStorage.setItem(key,JSON.stringify(CATS.filter(c=>selected.has(c))));}catch(_){}}
function restoreUserGroups(){const key=groupsStorageKey();let list=null;try{list=key?JSON.parse(localStorage.getItem(key)||'null'):null;}catch(_){list=null;}if(!Array.isArray(list))list=CATS;selected.clear();for(const c of list)if(CATS.includes(c))selected.add(c);for(const x of document.querySelectorAll('.main-group-checkbox'))if(x.dataset.cat)x.checked=selected.has(x.dataset.cat);renderSubcategories();}

// v8.97: laatste instellingen per gebruiker bewaren in Firestore (users/{uid}/prefs/app),
// zodat ze na een update, herinstallatie of op een ander apparaat terugkomen.
const PREF_KEYS={lang:'spaans-a1-ui-language',theme:'spanish-vocabulary-theme',speak:'spaans-auto-speak',count:'spaans-v63-question-count',delay:'spaans-v63-auto-advance',never:'spaans-v813-disable-auto-advance',mode:'spanish-trainer-mode-v6:{uid}',level:'spanish-trainer-level-v6:{uid}',weekly:'spaans-weekly-optin-{uid}',groups:'spaans-groups-v897:{uid}'};
const PREF_PENDING='spaans-prefs-pending';
// v9.32: true vanaf het starten van een login tot het welkomstscherm opent (zie keepWelcomeSplashAfterReload).
let loginBusy=false;
let prefsReady=false,prefsApplying=false,prefsTimer=null;
const rawSetItem=Storage.prototype.setItem;
function prefKey(name,uid){return PREF_KEYS[name].replace('{uid}',uid||'');}
function prefNameOf(key){for(const n in PREF_KEYS){const k=PREF_KEYS[n];if(!k.includes('{uid}')){if(k===key)return n;}else if(me&&me.uid&&prefKey(n,me.uid)===key)return n;}return null;}
Storage.prototype.setItem=function(k,v){let prev=null;try{prev=this.getItem(k);}catch(_){}rawSetItem.call(this,k,v);try{if(this!==window.localStorage||prefsApplying||prev===String(v))return;if(!prefNameOf(k))return;if(!me||!prefsReady){if(prev!==null)rawSetItem.call(this,PREF_PENDING,'1');return;}clearTimeout(prefsTimer);prefsTimer=setTimeout(saveUserPrefs,1500);}catch(_){}};
async function saveUserPrefs(){if(!me||!allowed||!prefsReady)return;const s={};for(const n in PREF_KEYS){let v=null;try{v=localStorage.getItem(prefKey(n,me.uid));}catch(_){}if(typeof v==='string'&&v.length<=600)s[n]=v;}try{await setDoc(doc(db,'users',me.uid,'prefs','app'),{s,updatedAt:serverTimestamp()});try{localStorage.removeItem(PREF_PENDING);}catch(_){}}catch(e){console.warn('Instellingen bewaren in Firestore mislukt',e);}}
async function loadUserPrefs(u){prefsReady=false;let pending=false;try{pending=localStorage.getItem(PREF_PENDING)==='1';}catch(_){}try{const snap=await getDoc(doc(db,'users',u.uid,'prefs','app'));if(snap.exists()&&!pending){const s=snap.data().s||{};let reload=false;prefsApplying=true;try{for(const n in PREF_KEYS){const v=s[n];if(typeof v!=='string')continue;const key=prefKey(n,u.uid);if(localStorage.getItem(key)!==v){localStorage.setItem(key,v);if(!PREF_KEYS[n].includes('{uid}'))reload=true;}}}finally{prefsApplying=false;}
  // Algemene instellingen (taal, thema, aantal vragen...) worden bij het laden van de pagina gelezen: eenmalig herladen.
  if(reload){let done=null;try{done=sessionStorage.getItem('spaans-prefs-reloaded');}catch(_){}if(done!==u.uid){try{sessionStorage.setItem('spaans-prefs-reloaded',u.uid);}catch(_){}window.keepWelcomeSplashAfterReload?.(loginBusy);location.reload();return 'reload';}}
  prefsReady=true;}else{prefsReady=true;await saveUserPrefs();}}catch(e){prefsReady=true;console.warn('Instellingen ophalen uit Firestore mislukt',e);}return 'ok';}

levelChoices.forEach(radio=>radio.addEventListener('confirmed-setting',()=>{
 if(!radio.checked)return;
 const select=$('filter');select.value=radio.value;
 select.dispatchEvent(new Event('change',{bubbles:true}));
 syncLevelChoices();
 const key=levelStorageKey();try{if(key)localStorage.setItem(key,radio.value);}catch(e){console.warn('Leerniveau niet bewaard',e);}
}));
syncLevelChoices();


window.addEventListener('spanishUsernameUpdated',event=>{const name=event.detail?.name;if(name)showWelcome(name);});
function showWelcome(name){
 const clean=String(name||'').trim();
 if(!clean){$('welcomeGreeting').hidden=true;return;}
 const hour=new Date().getHours();
 const greeting=hour<12?'Goedemorgen':hour<18?'Goedemiddag':'Goedenavond';
 $('welcomeGreeting').textContent=greeting+', '+displayUsername(clean)+'! Welkom terug.';
 $('welcomeGreeting').hidden=false;
 try{localStorage.setItem('spaans-welcome-name',displayUsername(clean));}catch(e){}
 window.dispatchEvent(new CustomEvent('spanishWelcomeName',{detail:{name:displayUsername(clean)}}));
}
let usernamePromptUid=null;
async function promptUsernameIfMissing(u){
 try{
  const profile=await getDoc(doc(db,'users',u.uid));
  if(auth.currentUser?.uid!==u.uid)return;
  const existingName=String(profile.data()?.username||'').trim();
  if(existingName){showWelcome(existingName);return;}
  $('welcomeGreeting').hidden=true;
  usernamePromptUid=u.uid;
  $('firstUsername').value='';$('firstUsernameError').textContent='';
  if(!$('usernameFirstDialog').open)$('usernameFirstDialog').showModal();
 }catch(e){console.warn('Gebruikersnaamcontrole:',e);$('welcomeGreeting').hidden=true;}
}
$('firstUsernameSave').onclick=async()=>{
 const u=auth.currentUser;
 if(!u||u.uid!==usernamePromptUid)return;
 const name=$('firstUsername').value.trim();
 if(!/^[A-Za-z0-9_]{3,20}$/.test(name)){$('firstUsernameError').textContent='Gebruik 3 tot 20 tekens: letters, cijfers of _.';return;}
 $('firstUsernameSave').disabled=true;
 try{
  await runTransaction(db,async tx=>{
   const profile=doc(db,'users',u.uid),claim=doc(db,'usernames',name.toLowerCase());
   const [userSnap,claimSnap]=await Promise.all([tx.get(profile),tx.get(claim)]);
   if(!userSnap.exists())throw Error('Gebruikersprofiel ontbreekt.');
   if(claimSnap.exists()&&claimSnap.data().uid!==u.uid)throw Error('Deze gebruikersnaam is al bezet.');
   if(!claimSnap.exists())tx.set(claim,{uid:u.uid});tx.update(profile,{username:name});
  });
  $('usernameFirstDialog').close();showWelcome(name);$('settingsUsername').value=displayUsername(name);
 }catch(e){ $('firstUsernameError').textContent='Opslaan mislukt: '+e.message; }
 finally{$('firstUsernameSave').disabled=false;}
};

$('usernameFirstDialog').addEventListener('cancel',e=>{e.preventDefault();$('firstUsernameError').textContent='Kies eerst een gebruikersnaam om verder te gaan.';});

// Beheerfunctie: verwijder alleen wedstrijdresultaten, nooit wedstrijd of gebruikersdata.
$('resetCompetitionResults').addEventListener('click',async()=>{
 const u=auth.currentUser,code=$('resetCompetitionCode').value.trim();
 const output=$('resetCompetitionStatus');
 if(!u||u.email?.toLowerCase()!==OWNER){output.textContent='Alleen de beheerder mag dit doen.';return;}
 if(!/^[A-Za-z0-9_-]{6,100}$/.test(code)){output.textContent='Vul een geldige wedstrijdcode in.';return;}
 const button=$('resetCompetitionResults');button.disabled=true;
 try{
  const gameRef=doc(db,'competitions',code),gameSnap=await getDoc(gameRef);
  if(!gameSnap.exists())throw Error('Uitdaging niet gevonden.');
  const title=gameSnap.data().title||code;
  const results=await getDocs(collection(db,'competitions',code,'results'));
  if(!results.size){output.textContent='Deze uitdaging heeft geen resultaten.';return;}
  if(!confirm('Alle '+results.size+' resultaten van "'+title+'" definitief verwijderen?'))return;
  if(prompt('Typ RESET om het verwijderen te bevestigen:')!=='RESET'){output.textContent='Reset geannuleerd.';return;}
  let count=0;
  for(const item of results.docs){await deleteDoc(item.ref);count++;}
  output.textContent=count+' wedstrijdresultaten verwijderd. De uitdaging blijft bestaan.';
 }catch(e){output.textContent='Reset mislukt: '+e.message;}
 finally{button.disabled=false;}
});


// Gebruikersnaam in Settings; gekoppeld aan hetzelfde Firebase-profiel als uitdagingen.
async function loadSettingsUsername(u){
 const section=$('usernameSettings');section.hidden=!u;
 if(!u)return;
 try{const profile=await getDoc(doc(db,'users',u.uid));
  if(auth.currentUser?.uid!==u.uid)return;
  $('settingsUsername').value=displayUsername(profile.data()?.username||'');
  $('settingsUsernameInfo').textContent='Je kunt je gebruikersnaam later wijzigen.';
 }catch(e){$('settingsUsernameInfo').textContent='Ophalen mislukt: '+e.message;}
}
// v9.12: inloggen met e-mail + wachtwoord (naast Google), wachtwoord vergeten, inlogmethode voor beheer.
const LOGIN_METHOD_LABEL={'google.com':'Google','password':'E-mail + wachtwoord'};
function adminUserInfo(u){const fmt=t=>t?.toDate?t.toDate().toLocaleString('nl-NL',{dateStyle:'short',timeStyle:'short'}):'–';const methods=(Array.isArray(u.providers)&&u.providers.length?u.providers:(u.loginMethod?[u.loginMethod]:[])).map(m=>LOGIN_METHOD_LABEL[m]||m);return 'Status: '+(u.status||'–')+' · Gebruikersnaam: '+(u.username||'–')+' · Inloggen: '+(methods.length?methods.join(' en '):'onbekend (nog niet ingelogd sinds v9.12)')+(u.loginMethod?' (laatst via '+(LOGIN_METHOD_LABEL[u.loginMethod]||u.loginMethod)+')':'')+' · Laatst ingelogd: '+fmt(u.lastLoginAt)+' · Account sinds: '+fmt(u.createdAt);}
async function recordLogin(u){try{const key='spaans-login-recorded-'+u.uid;if(sessionStorage.getItem(key))return;const tok=await u.getIdTokenResult();const method=tok.signInProvider;if(!LOGIN_METHOD_LABEL[method])return;const providers=[...new Set(u.providerData.map(p=>p.providerId).filter(id=>LOGIN_METHOD_LABEL[id]))];if(!providers.includes(method))providers.push(method);await updateDoc(doc(db,'users',u.uid),{loginMethod:method,providers,lastLoginAt:serverTimestamp()});sessionStorage.setItem(key,'1');}catch(e){console.warn('Inlogmethode niet opgeslagen',e);}}
let loginMode='login';
const loginActionUrl=()=>location.origin+location.pathname;
/* v9.39: de knop Doorgaan op de standaardpagina van Firebase gaat naar account.html, dat de toegangsaanvraag verstuurt of toont.
   u = het account waarvoor de mail is (geen e-mailadres in de link). */
const verifyActionUrl=u=>new URL('account.html?mode=confirmed&lang='+encodeURIComponent(auth.languageCode||'nl')+'&u='+encodeURIComponent(u.uid),loginActionUrl()).href;
function setAuthLanguage(){try{auth.languageCode=localStorage.getItem('spaans-a1-ui-language')||'nl';}catch(e){auth.languageCode='nl';}}
function loginMsg(text,isError){const m=$('loginMsg');m.textContent=text;m.classList.toggle('login-error',!!isError);}
function loginErrorText(e){const c=e?.code||'';if(['auth/invalid-credential','auth/wrong-password','auth/user-not-found','auth/invalid-login-credentials'].includes(c))return 'E-mailadres of wachtwoord klopt niet.';if(c==='auth/email-already-in-use')return 'Dit e-mailadres heeft al een account. Log in, gebruik Inloggen met Google, of kies Wachtwoord vergeten.';if(c==='auth/weak-password'||c==='auth/password-does-not-meet-requirements')return 'Kies een wachtwoord van minstens 6 tekens.';if(c==='auth/invalid-email'||c==='auth/missing-email')return 'Vul een geldig e-mailadres in.';if(c==='auth/missing-password')return 'Vul je wachtwoord in.';if(c==='auth/too-many-requests')return 'Te veel pogingen. Wacht even en probeer het later opnieuw.';if(c==='auth/network-request-failed')return 'Geen internetverbinding.';if(c==='auth/operation-not-allowed')return 'Inloggen met e-mail en wachtwoord staat nog niet aan. Vraag de beheerder om dit aan te zetten.';if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request')return '';return 'Inloggen mislukt: '+(e?.message||e);}
/* v9.37: naam bij een nieuw account; komt als weergavenaam in Firebase, zodat de bevestigingsmail begint met "Hallo <naam>,".
   Dezelfde naam gaat mee met de toegangsaanvraag (access-requests.js). */
const cleanLoginName=v=>String(v||'').replace(/\s+/g,' ').trim().slice(0,40);
const validLoginName=n=>/\p{L}/u.test(n)&&/^[\p{L}\p{M}\p{N} .'’-]+$/u.test(n);
function setLoginMode(mode){loginMode=mode;const reg=mode==='register';$('loginTitle').textContent=reg?'Account aanmaken':'Inloggen';$('loginSubmit').textContent=reg?'Account aanmaken':'Inloggen';$('loginTabLogin').setAttribute('aria-selected',String(!reg));$('loginTabRegister').setAttribute('aria-selected',String(reg));$('loginHint').textContent=reg?'Maak een nieuw account: vul je naam en e-mailadres in, kies een wachtwoord (minstens 6 tekens) en herhaal het.':'Log in met het e-mailadres en wachtwoord van je account.';if(!reg)$('loginPassword2').value='';$('loginPassword2Wrap').hidden=!reg;$('loginNameWrap').hidden=!reg;$('loginForgot').hidden=reg;$('loginPassword').autocomplete=reg?'new-password':'current-password';$('loginResend').hidden=true;loginMsg('');}
function openLoginDialog(){const d=$('loginDialog');if(!d)return;setLoginMode('login');if(auth.currentUser&&!auth.currentUser.emailVerified){$('loginEmail').value=auth.currentUser.email||'';$('loginResend').hidden=false;loginMsg('Je e-mailadres is nog niet bevestigd. Klik op de link in de bevestigingsmail en log daarna opnieuw in.',true);}if(!d.open)d.showModal();}
function initLoginDialog(){const d=$('loginDialog');if(!d)return;
$('loginGoogle').onclick=async()=>{loginMsg('');loginBusy=true;try{await signInWithPopup(auth,googleProvider());d.close();window.showWelcomeSplash?.();}catch(e){const t=loginErrorText(e);if(t)loginMsg(t,true);}finally{loginBusy=false;}};
$('loginTabLogin').onclick=()=>setLoginMode('login');$('loginTabRegister').onclick=()=>setLoginMode('register');
$('loginShowPw').onchange=e=>{const t=e.target.checked?'text':'password';$('loginPassword').type=t;$('loginPassword2').type=t;};
$('loginClose').onclick=()=>d.close();
$('loginForgot').onclick=async()=>{const email=$('loginEmail').value.trim();if(!email){loginMsg('Vul eerst je e-mailadres in en klik dan opnieuw op Wachtwoord vergeten.',true);$('loginEmail').focus();return;}setAuthLanguage();try{await sendPasswordResetEmail(auth,email,{url:loginActionUrl()});loginMsg('Als er een account bij '+email+' hoort, is er nu een mail gestuurd om een nieuw wachtwoord in te stellen. Kijk ook in je spam.');}catch(e){loginMsg(loginErrorText(e),true);}};
$('loginResend').onclick=async()=>{const u=auth.currentUser;if(!u){loginMsg('Log eerst in met je e-mailadres en wachtwoord.',true);return;}setAuthLanguage();try{await sendEmailVerification(u,{url:verifyActionUrl(u)});loginMsg('Bevestigingsmail opnieuw gestuurd naar '+u.email+'. Kijk ook in je spam.');}catch(e){loginMsg(loginErrorText(e),true);}};
$('loginForm').onsubmit=async ev=>{ev.preventDefault();const email=$('loginEmail').value.trim(),pw=$('loginPassword').value,name=cleanLoginName($('loginName').value);if(loginMode==='register'&&!name){loginMsg('Vul je naam in.',true);$('loginName').focus();return;}if(loginMode==='register'&&!validLoginName(name)){loginMsg('Gebruik in je naam alleen letters, cijfers, spaties, punten, streepjes en apostrofs.',true);$('loginName').focus();return;}if(!email){loginMsg('Vul een geldig e-mailadres in.',true);return;}if(!pw){loginMsg('Vul je wachtwoord in.',true);return;}const btn=$('loginSubmit');btn.disabled=true;setAuthLanguage();try{if(loginMode==='register'){if(pw.length<6){loginMsg('Kies een wachtwoord van minstens 6 tekens.',true);return;}if(pw!==$('loginPassword2').value){loginMsg('De twee wachtwoorden zijn niet gelijk.',true);return;}const cred=await createUserWithEmailAndPassword(auth,email,pw);try{await updateProfile(cred.user,{displayName:name});}catch(e){console.warn('Naam niet opgeslagen; de bevestigingsmail gaat zonder naam:',e?.message||e);}await sendEmailVerification(cred.user,{url:verifyActionUrl(cred.user)});setLoginMode('login');$('loginEmail').value=email;$('loginResend').hidden=false;loginMsg('Account aangemaakt. We hebben een bevestigingsmail gestuurd naar '+email+'. Zie je hem niet? Kijk dan ook in je map Spam of Ongewenst. Klik op de link in die mail en daarna op Doorgaan: je aanmelding gaat daarna automatisch naar de beheerder. Open je de link op een ander apparaat, log dan hier één keer in. Je kunt de app gebruiken zodra de beheerder je toegang heeft gegeven.');return;}
if(auth.currentUser&&!auth.currentUser.emailVerified)await signOut(auth);loginBusy=true;const cred=await signInWithEmailAndPassword(auth,email,pw);if(!cred.user.emailVerified){$('loginResend').hidden=false;loginMsg('Je e-mailadres is nog niet bevestigd. Klik op de link in de bevestigingsmail en log daarna opnieuw in.',true);return;}$('loginPassword').value='';$('loginPassword2').value='';d.close();window.showWelcomeSplash?.();}catch(e){loginMsg(loginErrorText(e),true);}finally{loginBusy=false;btn.disabled=false;}};}
initLoginDialog();
