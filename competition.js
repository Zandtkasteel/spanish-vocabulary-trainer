import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithPopup,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,doc,getDoc,setDoc,writeBatch,serverTimestamp,collection,getDocs,getDocsFromServer,getDocFromServer,runTransaction,query,where,onSnapshot} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {firebaseConfig} from './firebase-config.js';
import {fetchVocabulary,dbErrorText} from './vocabulary-pack.js?v=9.42';
import {speak} from './speech.js?v=9.42';
// v8.94: altijd Google-accountkeuze tonen, zodat wisselen van account na uitloggen kan
const googleProvider=()=>{const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});return p;};
const $=id=>document.getElementById(id),app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);let user=null,game=null,gameId='',index=0,good=0,mistakes=[],answered=false,username='',directory=new Map(),challengeUnsub=null;
const msg=t=>$('status').textContent=t;
// Maximaal aantal openstaande uitdagingen per gebruiker (instelling van de beheerder: settings/challenges, 0-100).
const MAX_CHALLENGES_DEFAULT=10;let limitMax=MAX_CHALLENGES_DEFAULT,openOwned=0,limitBusy=false;
async function readLimit(){try{const snap=await getDocFromServer(doc(db,'settings','challenges'));const v=snap.exists()?snap.data().maxChallenges:null;return Number.isInteger(v)&&v>=0&&v<=100?v:MAX_CHALLENGES_DEFAULT;}catch(e){console.warn('Limiet uitdagingen niet leesbaar, standaard gebruikt:',e.message);return MAX_CHALLENGES_DEFAULT;}}
// Telt door jou gemaakte uitdagingen die nog open zijn. Afgesloten = verlopen, geweigerd of door beide spelers gespeeld.
async function countOpenOwned(){
 const uid=user?.uid;if(!uid)return 0;const now=Date.now();
 const snap=await getDocsFromServer(query(collection(db,'competitions'),where('participantUids','array-contains',uid)));
 let open=0;
 await Promise.all(snap.docs.map(async item=>{const d=item.data();
  if(d.schemaVersion!==2||d.ownerUid!==uid||!Array.isArray(d.participantUids))return;
  if(Number(d.expires)<=now)return;
  const other=d.participantUids.find(x=>x!==uid);if(!other)return;
  const [results,reply]=await Promise.all([getDocsFromServer(collection(db,'competitions',item.id,'results')),getDocFromServer(doc(db,'competitions',item.id,'responses',other)).catch(()=>null)]);
  if(reply?.exists()&&reply.data()?.status==='declined')return;
  if(results.size>=2)return;
  open++;}));
 return open;}
function applyLimit(){
 const btn=$('create'),note=$('challengeLimitNotice');if(!btn)return;
 const reached=openOwned>=limitMax;
 btn.disabled=limitBusy||reached;
 if(note){note.hidden=!reached;
  if(reached)note.textContent=limitMax===0?'Het versturen van uitdagingen is momenteel uitgeschakeld door de beheerder.':'Je hebt het maximale aantal openstaande uitdagingen bereikt ('+openOwned+' van '+limitMax+'). Een nieuwe uitdaging kan pas worden verstuurd zodra een uitdaging is afgesloten (door beiden gespeeld, geweigerd of verlopen).';}
}
async function refreshLimit(){if(!user)return;try{limitMax=await readLimit();openOwned=await countOpenOwned();}catch(e){console.warn('Aantal uitdagingen bepalen mislukt:',e.message);}applyLimit();}

// Standaardnaam van een uitdaging: Uitdaging_DDMMYYYY_HHMMSS
const pad2=n=>String(n).padStart(2,'0');
const defaultTitle=()=>{const d=new Date();return 'Uitdaging_'+pad2(d.getDate())+pad2(d.getMonth()+1)+d.getFullYear()+'_'+pad2(d.getHours())+pad2(d.getMinutes())+pad2(d.getSeconds());};
const isAutoTitle=v=>!v||/^(Spaanse[_ ])?[Uu]itdaging([_ ]\d{8}([_ ]\d{4,6})?)?$/.test(v);
if($('title'))$('title').value=defaultTitle();
// v9.28: uitdaging op tijd. Score blijft leidend; bij gelijke score wint wie minstens 10 s sneller is, anders gelijkspel.
const TIME_MARGIN_MS=10000;
const uiLang=()=>localStorage.getItem('spaans-a1-ui-language')||'nl';
const fmtTime=ms=>{const s=Math.max(0,Math.floor(Number(ms)/1000));return Math.floor(s/60)+':'+pad2(s%60);};
const hasTime=r=>Number.isInteger(r?.durationMs)&&r.durationMs>=0;
// >0: a wint, <0: b wint, 0: gelijkspel.
function compareResults(a,b,timed){
 const ga=Number(a?.good)||0,gb=Number(b?.good)||0;
 if(ga!==gb)return ga-gb;
 if(timed&&hasTime(a)&&hasTime(b)){const d=b.durationMs-a.durationMs;if(Math.abs(d)>=TIME_MARGIN_MS)return d;}
 return 0;}
const syncTimedHelp=()=>{if($('timedHelp'))$('timedHelp').hidden=!$('timed')?.checked;};
$('timed')?.addEventListener('change',syncTimedHelp);syncTimedHelp();
let quizUid='',quizStart=0,quizDuration=0,timerHandle=null;
const timerKey=()=>'spaans-challenge-start-'+gameId+'-'+(user?.uid||'');
function stopTimer(){if(timerHandle){clearInterval(timerHandle);timerHandle=null;}}
// De klok start bij de eerste vraag. Starttijd staat in localStorage, zodat herladen de klok niet terugzet.
function startTimer(){stopTimer();const el=$('challengeTimer');quizDuration=0;el.classList.remove('done');
 if(!game?.timed){el.hidden=true;el.textContent='';return;}
 const now=Date.now();let saved=0;try{saved=Number(localStorage.getItem(timerKey()))||0;}catch(_){}
 if(!saved||saved>now||now-saved>48*3600*1000){saved=now;try{localStorage.setItem(timerKey(),String(saved));}catch(_){}}
 quizStart=saved;el.hidden=false;const tick=()=>{el.textContent='\u23F1\uFE0F '+fmtTime(Date.now()-quizStart);};tick();timerHandle=setInterval(tick,250);}
function finishTimer(){if(!game?.timed||!quizStart)return;quizDuration=Date.now()-quizStart;stopTimer();const el=$('challengeTimer');el.textContent='\u23F1\uFE0F '+fmtTime(quizDuration);el.classList.add('done');}
// v9.40: Spaanse uitspraak na het antwoord. Volgt Instellingen > Automatische Spaanse uitspraak (standaard aan); de knop werkt altijd.
// Uitdaging op tijd: helemaal geen geluid en geen knop (keuze Frank).
const withSound=()=>!!game&&game.timed!==true;
const autoSpeak=()=>{try{return localStorage.getItem('spaans-auto-speak')!=='false';}catch(_){return true;}};
$('repeat').onclick=()=>{if(answered&&withSound())speak(game?.questions[index]?.correct);};
$('login').onclick=()=>signInWithPopup(auth,googleProvider()).catch(e=>msg(e.message));
const cleanName=v=>String(v||'').trim().toLowerCase();
async function loadUsername(){
 if(!user)return;
 try{const snap=await getDoc(doc(db,'users',user.uid));username=snap.data()?.username||'';
 $('account').textContent=username?('Welkom, '+username+'!'):'Nog geen gebruikersnaam ingesteld';
 
 }catch(e){msg('Gebruikersnaam ophalen mislukt: '+e.message)}
}
// v9.30: alleen deelnemers mogen spelen; ook de beheerder niet in de uitdaging van een ander.
const NOT_YOURS='Deze uitdaging is niet van jou. Alleen de deelnemers kunnen hem spelen.';
const isParticipant=(g,u)=>!!g&&!!u&&(g.schemaVersion===2?(Array.isArray(g.participantUids)&&g.participantUids.includes(u.uid)):(Array.isArray(g.emails)&&g.emails.includes(norm(u.email))));
// Sluit een geopende of lopende uitdaging, zodat die nooit onder een ander account doorloopt.
function closeGame(){stopTimer();window.speechSynthesis?.cancel();document.body.classList.remove('challenge-quiz-active');game=null;gameId='';quizUid='';index=0;good=0;mistakes=[];answered=false;quizStart=0;quizDuration=0;
 $('code').value='';$('quiz').hidden=true;$('next').hidden=true;$('repeat').hidden=true;$('next').disabled=false;$('answers').replaceChildren();$('question').textContent='';$('feedback').textContent='';$('progress').textContent='';$('challengeTimer').hidden=true;
 $('join').hidden=true;$('details').textContent='';$('rank').replaceChildren();$('rank').hidden=true;$('myChallengesList').replaceChildren();$('allScoresList').replaceChildren();$('allScoresStatus').textContent='';msg('');}
onAuthStateChanged(auth,async u=>{if(user?.uid!==u?.uid)closeGame();user=u;$('login').hidden=!!u;
 $('account').textContent=u?'Gebruikersnaam laden...':'Niet ingelogd';
 $('allScoresSection').hidden=!(u&&u.email?.toLowerCase()==='zandtkasteel@gmail.com');$('myChallenges').hidden=!u;if($('challengeStatusSummary'))$('challengeStatusSummary').hidden=!u;$('setup').hidden=!u;$('join').hidden=true;
 if(u){await loadUsername();void loadDirectory();$('simpleLeaderboard').hidden=false;void loadLeaderboard();if(challengeUnsub){challengeUnsub();challengeUnsub=null;}refreshOnOpen();}else{username='';$('myChallengesList').replaceChildren();$('simpleLeaderboard').hidden=true;if(challengeUnsub)challengeUnsub();challengeUnsub=null;}
});
const norm=s=>String(s||'').trim().toLowerCase();
const shuffle=a=>a.map(x=>({x,k:Math.random()})).sort((a,b)=>a.k-b.k).map(x=>x.x);
async function loadDirectory(){
 const select=$('opponent');select.replaceChildren(new Option('Kies een gebruiker',''));
 if(!user)return;
 try{let adminUid='';try{const a=await getDoc(doc(db,'settings','admin'));adminUid=a.exists()?a.data().uid||'':'';}catch(e){console.warn('settings/admin niet leesbaar:',e.message);}
 const snap=await getDocs(collection(db,'usernames'));directory=new Map();
 for(const item of snap.docs){const uid=item.data().uid;if(!uid||uid===user.uid||uid===adminUid)continue;
 const name=item.id;directory.set(uid,name);select.add(new Option(name,uid));}
 if(!directory.size)msg('Er zijn nog geen andere geregistreerde gebruikers.');
 }catch(e){msg('Gebruikers ophalen mislukt: '+e.message);}
}
$('reloadUsers').onclick=loadDirectory;

const sentDialog=$('challengeSentDialog');
$('challengeSentClose').addEventListener('click',()=>{if(sentDialog.open)sentDialog.close();});
function showChallengeSentConfirmation(opponentName,questionCount,timed){
 const lang=uiLang();
 const labels={
 nl:{title:'Uitdaging verstuurd!',message:`Je hebt ${opponentName} uitgedaagd voor ${questionCount} Spaanse vragen. De uitnodiging staat nu bij Mijn uitdagingen en kan worden geaccepteerd of geweigerd.`,close:'OK'},
 en:{title:'Challenge sent!',message:`You challenged ${opponentName} to ${questionCount} Spanish questions. The invitation is now available in My challenges, where it can be accepted or declined.`,close:'OK'},
 es:{title:'¡Desafío enviado!',message:`Has desafiado a ${opponentName} a responder ${questionCount} preguntas de español. La invitación está disponible en Mis desafíos y puede aceptarse o rechazarse.`,close:'Aceptar'}
 };
 const text=labels[lang]||labels.nl;
 if(timed)text.message+=({nl:' De uitdaging wordt op tijd gespeeld.',en:' The challenge is played against the clock.',es:' El desafío se juega contrarreloj.'})[lang]||' De uitdaging wordt op tijd gespeeld.';
 $('challengeSentTitle').textContent=text.title;
 $('challengeSentMessage').textContent=text.message;
 $('challengeSentClose').textContent=text.close;
 if(!sentDialog.open)sentDialog.showModal();
}

let lastChallengeSent=0;
$('create').onclick=async()=>{if(!user)return;const opponentUid=$('opponent').value;
 if(!opponentUid||opponentUid===user.uid){msg('Kies eerst een andere gebruiker.');return;}
 const button=$('create');limitBusy=true;button.disabled=true;
 try{
 // Actuele controle vlak voor het versturen (niet op een verouderde telling vertrouwen).
 limitMax=await readLimit();openOwned=await countOpenOwned();
 if(openOwned>=limitMax){applyLimit();msg(limitMax===0?'Uitdagingen versturen is uitgeschakeld.':'Maximum bereikt: '+openOwned+' van '+limitMax+' openstaande uitdagingen.');return;}
 const ids=(await fetchVocabulary(db)).filter(w=>w.nl&&w.es);
 const count=Number($('count').value);if(ids.length<count)throw Error('Te weinig woorden beschikbaar.');
 const chosen=shuffle(ids).slice(0,count),questions=chosen.map(w=>{const others=shuffle(ids.filter(x=>x.cat===w.cat&&norm(x.es)!==norm(w.es))).slice(0,3);return {q:w.nl,options:shuffle([w.es,...others.map(x=>x.es)]),correct:w.es};});
 if(!username)throw Error('Stel eerst een gebruikersnaam in.');
 if(Date.now()-lastChallengeSent<31000)throw Error('Wacht even: je kunt maximaal één uitdaging per 30 seconden versturen.');
 const ref=doc(collection(db,'competitions'));const now=Date.now();
 // v8.82: profiel krijgt lastChallengeAt in dezelfde batch (limiet 1 per 30 s in de Firestore-regels).
 const batch=writeBatch(db);batch.update(doc(db,'users',user.uid),{lastChallengeAt:serverTimestamp()});
 batch.set(ref,{schemaVersion:2,title:(isAutoTitle($('title').value.trim())?defaultTitle():$('title').value.trim()).slice(0,60),ownerUid:user.uid,participantUids:[user.uid,opponentUid],participantNames:[username,directory.get(opponentUid)||''],createdAt:now,expires:now+48*3600*1000,questions,...($('timed')?.checked?{timed:true}:{})});
 await batch.commit();lastChallengeSent=Date.now();
 const sentTimed=!!$('timed')?.checked;$('code').value=ref.id;$('title').value=defaultTitle();if($('timed')){$('timed').checked=false;syncTimedHelp();}
  msg('Uitdaging verzonden binnen de app.');
  showChallengeSentConfirmation(directory.get(opponentUid)||'je tegenstander',count,sentTimed);
  try{await openGame();await loadMyChallenges();}catch(refreshError){console.warn('Uitdaging verzonden, maar vernieuwen mislukt:',refreshError);}
 }catch(e){msg('Aanmaken mislukt: '+e.message);}finally{limitBusy=false;try{openOwned=await countOpenOwned();}catch(_){}applyLimit();if(refreshPending){refreshPending=false;queueMicrotask(refreshOnOpen);}}
};
function outcomeText(a,b,timed){
 const c=compareResults(a,b,timed);
 if(c===0)return '\uD83E\uDD1D Gelijkspel'+(timed&&a.good===b.good&&hasTime(a)&&hasTime(b)?' (minder dan 10 seconden verschil)':'');
 const [w,l]=c>0?[a,b]:[b,a];
 const byTime=w.good===l.good;
 return '\uD83C\uDFC6 Winnaar: '+(w.username||'Deelnemer')+(byTime?' ('+Math.round((l.durationMs-w.durationMs)/1000)+' seconden sneller)':'');}
// v9.42: uitslag voor het resultaatvenster van wie als laatste speelt. null zolang de tegenstander nog niet heeft gespeeld.
const OUTCOME_TEXT={
 nl:{win:'Jij hebt gewonnen!',lose:n=>n+' heeft gewonnen',draw:'Gelijkspel',you:'jij',score:(g,b)=>g+' goed, '+b+' fout',faster:s=>'Gelijke score, maar '+s+' seconden sneller',close:'Gelijke score en minder dan 10 seconden verschil'},
 en:{win:'You won!',lose:n=>n+' won',draw:'Draw',you:'you',score:(g,b)=>g+' correct, '+b+' wrong',faster:s=>'Equal score, but '+s+' seconds faster',close:'Equal score and less than 10 seconds difference'},
 es:{win:'¡Has ganado!',lose:n=>'Ha ganado '+n,draw:'Empate',you:'tú',score:(g,b)=>g+(g===1?' correcta, ':' correctas, ')+b+(b===1?' incorrecta':' incorrectas'),faster:s=>'Misma puntuación, pero '+s+' segundos más rápido',close:'Misma puntuación y menos de 10 segundos de diferencia'}
};
function resultOutcome(mine,other,timed,total){
 const t=OUTCOME_TEXT[uiLang()]||OUTCOME_TEXT.nl,c=compareResults(mine,other,timed),both=timed&&hasTime(mine)&&hasTime(other);
 const line=(r,me)=>(r.username||'Deelnemer')+(me?' ('+t.you+')':'')+': '+t.score(r.good,total-r.good)+(timed&&hasTime(r)?' · \u23F1\uFE0F '+fmtTime(r.durationMs):'');
 const lines=[line(mine,true),line(other,false)];if(c<0)lines.reverse();
 if(mine.good===other.good&&both)lines.push(c===0?t.close:t.faster(Math.round(Math.abs(mine.durationMs-other.durationMs)/1000)));
 return {state:c>0?'win':c<0?'lose':'draw',title:c>0?'\uD83C\uDFC6 '+t.win:c<0?'\uD83C\uDFC6 '+t.lose(other.username||'Deelnemer'):'\uD83E\uDD1D '+t.draw,lines};}
// Het resultaat is dan al opgeslagen: lukt ophalen niet (binnen 5 s), dan verschijnt het venster gewoon zonder uitslag.
async function loadOutcome(id,g,mine){
 if(g.schemaVersion!==2||g.participantUids?.length!==2)return null;
 try{const snap=await Promise.race([getDocsFromServer(collection(db,'competitions',id,'results')),new Promise((_,no)=>setTimeout(()=>no(Error('time-out')),5000))]);
  const otherUid=g.participantUids.find(x=>x!==mine.uid),other=snap.docs.find(x=>x.id===otherUid)?.data();
  return other?resultOutcome(mine,other,g.timed===true,g.questions.length):null;
 }catch(e){console.warn('Uitslag ophalen mislukt:',e.message);return null;}}
async function openGame(autoStart=false){if(!user)return;const current=user;try{const id=$('code').value.trim();if(!/^[A-Za-z0-9]{10,30}$/.test(id))throw Error('Ongeldige wedstrijdcode.');const snap=await getDoc(doc(db,'competitions',id));if(!snap.exists())throw Error('Wedstrijd niet gevonden of geen toegang.');if(user?.uid!==current.uid)return;if(!isParticipant(snap.data(),current)){closeGame();void loadMyChallenges();msg(NOT_YOURS);return;}game=snap.data();gameId=id;const finished=Date.now()>game.expires;
 $('join').hidden=false;
 $('details').textContent=game.title+' · '+game.questions.length+' vragen'+(game.timed?' · \u23F1\uFE0F op tijd':'')+' · '+(finished?'gesloten':'open tot '+new Date(game.expires).toLocaleString('nl-NL'));
 const results=await getDocs(collection(db,'competitions',id,'results'));if(user?.uid!==current.uid)return;const timedGame=game.timed===true,entries=results.docs.map(x=>x.data()).sort((a,b)=>compareResults(b,a,timedGame)||(timedGame&&hasTime(a)&&hasTime(b)?a.durationMs-b.durationMs:0)||a.completedAt-b.completedAt);
 $('rank').replaceChildren();$('rank').hidden=true;$('showRanking').hidden=false;$('showRanking').textContent='🏆 Bekijk ranglijst';const heading=document.createElement('h3');heading.textContent='Ranglijst';$('rank').append(heading);if(!entries.length){const empty=document.createElement('p');empty.textContent='Er zijn nog geen resultaten voor deze uitdaging.';$('rank').append(empty);}entries.forEach((r,i)=>{const line=document.createElement('p');line.textContent=(i+1)+'. '+(r.username||'Deelnemer')+' · '+r.good+'/'+game.questions.length+' goed'+(timedGame&&hasTime(r)?' · \u23F1\uFE0F '+fmtTime(r.durationMs):'');$('rank').append(line)});
 if(entries.length===2){const out=document.createElement('p');out.className='challenge-outcome';out.textContent=outcomeText(entries[0],entries[1],timedGame);$('rank').append(out);}
 let accepted=true;if(game.schemaVersion===2&&game.ownerUid!==user.uid){const reply=await getDoc(doc(db,'competitions',id,'responses',user.uid));accepted=reply.data()?.status==='accepted';if(user?.uid!==current.uid)return;} const canPlay=!finished&&accepted&&!results.docs.some(x=>x.id===user.uid);if(autoStart&&canPlay)startQuiz();$('copy').hidden=false;$('shareWhatsapp').hidden=false;msg('Uitdaging geladen.');}catch(e){msg('Openen mislukt: '+dbErrorText(e))}}
$('load').onclick=openGame;
$('showRanking').onclick=()=>{if(!game||!gameId){msg('Open eerst een uitdaging met de wedstrijdcode.');return;}const el=$('rank');el.hidden=!el.hidden;$('showRanking').textContent=el.hidden?'🏆 Bekijk ranglijst':'🏆 Verberg ranglijst';};
const invitationText=()=> 'Doe mee aan mijn Spaanse uitdaging! Open '+new URL('competition.html',location.href).href+' en vul wedstrijdcode '+gameId+' in. Log in met het uitgenodigde Google-account.';
$('shareWhatsapp').onclick=()=>{if(!gameId){msg('Maak of open eerst een uitdaging.');return;}window.open('https://wa.me/?text='+encodeURIComponent(invitationText()),'_blank','noopener,noreferrer');};
$('copy').onclick=async()=>{const text=invitationText();try{await navigator.clipboard.writeText(text);msg('Uitnodiging gekopieerd.')}catch(_){msg(text)}};
function startQuiz(){if(!isParticipant(game,user)){msg(NOT_YOURS);return;}quizUid=user.uid;document.body.classList.add('challenge-quiz-active');index=0;good=0;mistakes=[];$('quiz').hidden=false;startTimer();show();$('quiz').scrollIntoView({behavior:'smooth',block:'start'});}
function show(){const q=game.questions[index];answered=false;$('next').hidden=true;$('repeat').hidden=true;$('feedback').textContent='';$('progress').textContent='Vraag '+(index+1)+' van '+game.questions.length;$('question').textContent=q.q;$('answers').replaceChildren();q.options.forEach(opt=>{const b=document.createElement('button');b.textContent=opt;b.onclick=()=>{if(answered)return;answered=true;const ok=opt===q.correct;if(ok)good++;else mistakes.push({q:q.q,a:q.correct});$('feedback').textContent=ok?'Goed!':'Niet goed. Correct: '+q.correct;for(const x of $('answers').children)x.disabled=true;if(index===game.questions.length-1)finishTimer();$('next').hidden=false;if(withSound()){$('repeat').hidden=false;if(autoSpeak())speak(q.correct);}};$('answers').append(b)})}
$('next').onclick=async()=>{if(!user||user.uid!==quizUid||!isParticipant(game,user)){closeGame();if(user)void loadMyChallenges();msg(NOT_YOURS);return;}index++;if(index<game.questions.length){show();return;}$('next').disabled=true;try{const mine={uid:user.uid,username:username||'Deelnemer',good,total:game.questions.length,completedAt:Date.now(),...(game.timed&&quizDuration>0?{durationMs:Math.round(quizDuration)}:{})};await setDoc(doc(db,'competitions',gameId,'results',user.uid),mine);window.dispatchEvent(new CustomEvent('spaans-usage',{detail:{exercises:1,questions:game.questions.length}}));try{localStorage.removeItem(timerKey());}catch(_){}stopTimer();$('quiz').hidden=true;document.body.classList.remove('challenge-quiz-active');const timeTxt=game.timed&&quizDuration>0?fmtTime(quizDuration):'';msg('Klaar! Je score: '+good+'/'+game.questions.length+(timeTxt?' · Jouw tijd: '+timeTxt:''));const outcome=await loadOutcome(gameId,game,mine);if(user?.uid!==mine.uid)return;window.showSessionResult?.({outcome,title:({en:'Challenge completed',es:'Reto terminado'})[uiLang()]||'Uitdaging afgerond',good,total:game.questions.length,errors:mistakes,extra:timeTxt?(({en:'\u23F1\uFE0F Your time: ',es:'\u23F1\uFE0F Tu tiempo: '})[uiLang()]||'\u23F1\uFE0F Jouw tijd: ')+timeTxt:undefined});await openGame();void loadMyChallenges();if(outcome)void loadLeaderboard();}catch(e){index--;msg('Opslaan mislukt: '+dbErrorText(e))}finally{$('next').disabled=false}};

// Admin-only overzicht; Firestore rules must independently enforce owner access.
$('loadAllScores').addEventListener('click',async()=>{
 const box=$('allScoresList'),status=$('allScoresStatus'),button=$('loadAllScores');
 box.replaceChildren();
 if(!user||user.email?.toLowerCase()!=='zandtkasteel@gmail.com'){status.textContent='Alleen beschikbaar voor de beheerder.';return;}
 button.disabled=true;status.textContent='Resultaten ophalen...';
 try{
  const games=await getDocs(collection(db,'competitions'));
  const items=games.docs.sort((a,b)=>(b.data().createdAt||0)-(a.data().createdAt||0));
  if(!items.length){status.textContent='Er zijn nog geen uitdagingen.';return;}
  let total=0;
  for(const item of items){
   const data=item.data(),results=await getDocs(collection(db,'competitions',item.id,'results'));
   total+=results.size;
   const details=document.createElement('details');details.style.margin='12px 0';
   const summary=document.createElement('summary');summary.textContent=(data.title||'Uitdaging')+(data.timed?' \u23F1\uFE0F':'')+' · '+results.size+' resultaten · '+item.id;details.append(summary);
   const ordered=results.docs.map(x=>x.data()).sort((a,b)=>compareResults(b,a,data.timed===true));
   if(!ordered.length){const empty=document.createElement('p');empty.textContent='Nog geen resultaten.';details.append(empty);}
   ordered.forEach((r,i)=>{const line=document.createElement('p');line.textContent=(i+1)+'. '+(r.username||'Deelnemer')+' · '+r.good+'/'+(r.total||data.questions?.length||'?')+' goed'+(data.timed&&hasTime(r)?' · \u23F1\uFE0F '+fmtTime(r.durationMs):'');details.append(line);});
   if(ordered.length===2){const out=document.createElement('p');out.textContent=outcomeText(ordered[0],ordered[1],data.timed===true);details.append(out);}
   box.append(details);
  }
  status.textContent=items.length+' uitdagingen, '+total+' resultaten.';
 }catch(e){status.textContent='Ophalen mislukt: '+e.message;}
 finally{button.disabled=false;if(refreshPending){refreshPending=false;queueMicrotask(refreshOnOpen);}}
});


  const plural=(n,one,many)=>n===1?one:many;
  function renderChallengeSummary(c){
 const box=$('challengeStatusSummary');if(!box)return;box.replaceChildren();
 const add=(text,strong)=>{const line=document.createElement(strong?'strong':'div');line.textContent=text;box.append(line);};
 const list=a=>a.join(', ');
 // Alleen regels tonen waarvan het aantal groter is dan 0; geen totaalregel.
 add('\uD83C\uDFC6 Openstaande uitdagingen',true);
 if(c.total>0)add(c.total+' '+plural(c.total,'uitdaging','uitdagingen')+' in je lijst');
 if(c.incoming.length)add('\uD83D\uDCE9 '+c.incoming.length+' '+plural(c.incoming.length,'nieuwe uitnodiging','nieuwe uitnodigingen')+' van: '+list(c.incoming));
 if(c.outgoing.length)add('\u23F3 '+c.outgoing.length+' '+plural(c.outgoing.length,'verstuurde uitdaging','verstuurde uitdagingen')+' nog niet geaccepteerd door: '+list(c.outgoing));
 if(c.accepted.length)add('\u2705 '+c.accepted.length+' '+plural(c.accepted.length,'geaccepteerde uitdaging','geaccepteerde uitdagingen')+' nog niet door jou gespeeld, met: '+list(c.accepted));
 if(c.declined.length)add('\uD83D\uDEAB '+c.declined.length+' '+plural(c.declined.length,'geweigerde uitdaging','geweigerde uitdagingen')+': '+list(c.declined));
 if(c.closed.length)add('\uD83D\uDD12 '+c.closed.length+' '+plural(c.closed.length,'gesloten uitdaging','gesloten uitdagingen')+' (verlopen): '+list(c.closed));
 if(c.waiting.length)add('\uD83C\uDFC1 '+c.waiting.length+' '+plural(c.waiting.length,'uitdaging door jou gespeeld','uitdagingen door jou gespeeld')+', wacht op tegenstander: '+list(c.waiting));
 if(!c.total&&!c.waiting.length)add('Geen openstaande uitdagingen.');
}
  async function loadMyChallenges(){
 const current=user,button=$('refreshMyChallenges'),box=$('myChallengesList'),status=$('myChallengesStatus');if(!current)return;
 button.disabled=true;box.replaceChildren();status.textContent='Uitdagingen ophalen…';
 const staged=document.createDocumentFragment();
 const summary={total:0,incoming:[],outgoing:[],accepted:[],declined:[],closed:[],waiting:[]};
 try{const [modern,legacy]=await Promise.all([
 getDocsFromServer(query(collection(db,'competitions'),where('participantUids','array-contains',current.uid))),
 getDocsFromServer(query(collection(db,'competitions'),where('emails','array-contains',norm(current.email)))).catch(e=>{console.warn('Oude uitdagingen niet beschikbaar:',e);return {docs:[]};})]);
 if(user?.uid!==current.uid)return;
 const map=new Map([...legacy.docs,...modern.docs].map(x=>[x.id,x]));
 const items=[...map.values()].sort((a,b)=>(b.data().createdAt||0)-(a.data().createdAt||0));
 if(!items.length){status.textContent='Nog geen uitdagingen.';renderChallengeSummary(summary);void refreshLimit();return;}
 let visibleCount=0;
 for(const item of items){const data=item.data(),modernGame=data.schemaVersion===2,owner=data.ownerUid===current.uid;
 const results=await getDocsFromServer(collection(db,'competitions',item.id,'results'));
 const iPlayed=results.docs.some(result=>result.id===current.uid);
 const uids=Array.isArray(data.participantUids)?data.participantUids:[];
 const otherUid=modernGame?uids.find(u=>u!==current.uid):null;
 const otherIndex=otherUid?uids.indexOf(otherUid):-1;
 const oppName=(modernGame?(data.participantNames?.[otherIndex]||'tegenstander'):(owner?'deelnemers':String(data.ownerEmail||'tegenstander').split('@')[0]));
 const expired=Date.now()>data.expires;
 // Door jou gespeeld: niet in de lijst, wel zichtbaar in de samenvatting zolang de tegenstander nog moet spelen.
 if(iPlayed){if(modernGame&&!expired&&otherUid&&!results.docs.some(x=>x.id===otherUid)){summary.waiting.push(oppName);}else{continue;}}
 let reply='accepted';
 if(modernGame&&!owner){const docSnap=await getDocFromServer(doc(db,'competitions',item.id,'responses',current.uid));reply=docSnap.data()?.status||'pending';}
 let oppReply='accepted';
 if(modernGame&&owner&&otherUid){try{const docSnap=await getDocFromServer(doc(db,'competitions',item.id,'responses',otherUid));oppReply=docSnap.exists()?(docSnap.data()?.status||'pending'):'pending';}catch(e){console.warn('Reactie tegenstander niet beschikbaar:',e);oppReply='pending';}}
 let category,label;
 if(expired){category='closed';label='Gesloten (verlopen)';}
 else if(modernGame&&!owner){
  if(reply==='pending'){category='incoming';label='Nieuwe uitnodiging van '+oppName+' · nog niet beantwoord';}
  else if(reply==='declined'){category='declined';label='Door jou geweigerd';}
  else{category='accepted';label='Door jou geaccepteerd · klaar om te spelen';}
 }else if(modernGame&&owner){
  if(oppReply==='pending'){category='outgoing';label='Verstuurd aan '+oppName+' · wacht op acceptatie';}
  else if(oppReply==='declined'){category='declined';label='Geweigerd door '+oppName;}
  else{category='accepted';label='Geaccepteerd door '+oppName+' · klaar om te spelen';}
 }else{category='accepted';label='Klaar om te spelen';}
 if(iPlayed){category='waiting';label='Door jou gespeeld · wacht op '+oppName;}else{summary[category].push(oppName);}summary.total++;
 const card=document.createElement('div');card.className='challenge-row';
 const heading=document.createElement('strong');heading.textContent=data.title||'Uitdaging';card.append(heading);
 const meta=document.createElement('p');meta.textContent=(owner?'Door jou gemaakt':'Uitgenodigd')+' · '+(data.questions?.length||0)+' vragen';card.append(meta);
 if(data.timed===true){const t=document.createElement('p');t.className='challenge-timed';t.textContent='\u23F1\uFE0F Op tijd: de klok loopt zodra je start';card.append(t);}
 const state=document.createElement('p');state.className='challenge-state';state.dataset.status=category;state.textContent=label;card.append(state);
 if(modernGame&&!owner&&reply==='pending'&&!expired){for(const [labelText,value] of [['Accepteren','accepted'],['Weigeren','declined']]){const btn=document.createElement('button');btn.type='button';btn.textContent=labelText;btn.addEventListener('click',async()=>{try{await setDoc(doc(db,'competitions',item.id,'responses',current.uid),{uid:current.uid,status:value,respondedAt:Date.now()});await loadMyChallenges();}catch(e){status.textContent='Reactie mislukt: '+e.message;}});card.append(btn);}}
 if(!iPlayed&&!expired&&(reply==='accepted'||owner)){const open=document.createElement('button');open.type='button';open.textContent='Start uitdaging';open.addEventListener('click',async()=>{open.disabled=true;try{$('code').value=item.id;await openGame(true);}finally{open.disabled=false;}});card.append(open);}
 staged.append(card);visibleCount++;
 }
 if(user?.uid!==current.uid)return;
 box.replaceChildren(staged);renderChallengeSummary(summary);void refreshLimit();status.textContent=visibleCount?visibleCount+' uitdagingen in behandeling.':'Geen uitdagingen in behandeling.';
 }catch(e){status.textContent='Uitdagingen ophalen mislukt: '+dbErrorText(e);}
 finally{button.disabled=false;if(refreshPending){refreshPending=false;queueMicrotask(refreshOnOpen);}}
 }
 // v9.42: stand zoals bij voetbal: 2 punten voor winst, 1 voor gelijkspel, 0 voor verlies. Volgorde: punten, gewonnen, minst gespeeld.
 const played=s=>s.w+s.d+s.l,points=s=>s.w*2+s.d;
 async function loadLeaderboard(){const box=$('leaderboardRows');box.replaceChildren();if(!user)return;
 try{const [modern,legacy]=await Promise.all([getDocs(query(collection(db,'competitions'),where('participantUids','array-contains',user.uid))),getDocs(query(collection(db,'competitions'),where('emails','array-contains',norm(user.email))))]);
 const games=new Map([...legacy.docs,...modern.docs].map(x=>[x.id,x]));const totals=new Map();
 for(const item of games.values()){const data=item.data(),rows=await getDocs(collection(db,'competitions',item.id,'results'));const members=data.schemaVersion===2?data.participantUids:null;
 if(members&&members.length===2){const a=rows.docs.find(x=>x.id===members[0]),b=rows.docs.find(x=>x.id===members[1]);if(!a||!b)continue;
 for(const [self,other,idx] of [[a,b,0],[b,a,1]]){const id=self.id,name=data.participantNames?.[idx]||self.data().username||'Speler';const score=totals.get(id)||{name,w:0,d:0,l:0};const cmp=compareResults(self.data(),other.data(),data.timed===true);if(cmp>0)score.w++;else if(cmp===0)score.d++;else score.l++;totals.set(id,score);}}
 }
 if(!totals.size){box.textContent='Nog geen volledig gespeelde uitdagingen.';return;}
 const table=document.createElement('table'),thead=document.createElement('thead'),head=document.createElement('tr');for(const name of ['Gebruiker','Gespeeld','Gewonnen','Gelijk','Verloren','Punten']){const th=document.createElement('th');th.textContent=name;head.append(th);}thead.append(head);table.append(thead);const tbody=document.createElement('tbody');
 for(const score of [...totals.values()].sort((a,b)=>points(b)-points(a)||b.w-a.w||played(a)-played(b))){const tr=document.createElement('tr');for(const value of [score.name,played(score),score.w,score.d,score.l,points(score)]){const td=document.createElement('td');td.textContent=value;tr.append(td);}tbody.append(tr);}table.append(tbody);box.append(table);
 }catch(e){box.textContent='Ranglijst ophalen mislukt: '+e.message;}
 }
 $('refreshLeaderboard').addEventListener('click',loadLeaderboard);
$('refreshMyChallenges').addEventListener('click',loadMyChallenges);
// Zelfde actie als klikken op Vernieuwen, zodra de pagina zichtbaar is.
function refreshOnOpen(){if(!user)return; if($('refreshMyChallenges').disabled){refreshPending=true;return;} $('refreshMyChallenges').click();}
let refreshPending=false;
window.addEventListener('pageshow',refreshOnOpen);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshOnOpen();});
