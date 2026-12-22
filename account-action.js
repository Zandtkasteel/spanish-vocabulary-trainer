/* Spaanse A1/A2 v9.38: eigen pagina voor de links in mails van Firebase Authentication.
   - v9.39 mode=confirmed: hierheen gaat de knop Doorgaan op de standaardpagina van Firebase (zie verifyActionUrl in app.js).
     Het adres is daar al bevestigd; deze pagina controleert dat en verstuurt of toont de aanvraag.
   De andere modes werken alleen als deze pagina als actie-URL is ingesteld (Templates; Firebase weigerde dat op 22-12-2026):
   - mode=verifyEmail: bevestigt het e-mailadres en verstuurt meteen de toegangsaanvraag (accessRequests, zelfde vorm
     als access-requests.js). Dat kan alleen als de aanvrager in deze browser is ingelogd; anders vraagt de pagina
     één keer om het wachtwoord. "Aanvraag verstuurd" staat er pas als Firestore dat bevestigt.
   - mode=resetPassword: nieuw wachtwoord instellen.
   - Overige acties (bijv. recoverEmail) gaan door naar de standaardpagina van Firebase, met dezelfde link.
   continueUrl wordt bewust genegeerd: de knop gaat altijd naar de eigen app. */
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,checkActionCode,applyActionCode,verifyPasswordResetCode,confirmPasswordReset,signInWithEmailAndPassword,sendEmailVerification} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,doc,getDocFromServer,setDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {firebaseConfig} from './firebase-config.js';

const L={
 nl:{app:'Spaanse woordentrainer A1/A2',busy:'Even geduld…',sending:'Je e-mailadres is bevestigd. Je aanvraag wordt verstuurd…',
  verified:'✅ Je e-mailadres is bevestigd',sentBox:'📨 Je aanvraag is verstuurd naar de beheerder.',mailLater:'Je krijgt een mail op {e} zodra je aanmelding is goedgekeurd. Daarna kun je de app gebruiken.',spam:'Geen mail gezien? Kijk ook in je map Spam of Ongewenst.',open:'Naar de app',
  accessBox:'Je hebt al toegang tot de app. Je kunt meteen beginnen.',rejectedBox:'Je eerdere aanvraag is afgewezen. Open de app om te zien wanneer je een nieuwe aanvraag kunt doen.',
  oneStep:'Nog één stap: log één keer in',oneStepText:'Je aanvraag is op dit apparaat nog niet verstuurd. Log hieronder in met het wachtwoord dat je bij het aanmaken koos. Je aanvraag gaat dan meteen naar de beheerder.',
  email:'E-mailadres',password:'Wachtwoord',show:'Wachtwoord tonen',login:'Inloggen en aanvraag versturen',forgot:'Wachtwoord vergeten? Open de app en kies bij het inloggen "Wachtwoord vergeten".',
  notSent:'Je aanvraag is nog niet verstuurd',notSentText:'Je e-mailadres is wel bevestigd. Het versturen van de aanvraag lukte niet. Probeer het opnieuw, of log later in de app in.',retry:'Opnieuw proberen',
  badTitle:'Deze link werkt niet meer',badVerify:'De link is al gebruikt of verlopen. Log hieronder in: is je e-mailadres al bevestigd, dan gaat je aanvraag meteen naar de beheerder. Anders kun je een nieuwe bevestigingsmail laten sturen.',loginOnly:'Inloggen',
  notYet:'Je e-mailadres is nog niet bevestigd',unverified:'Stuur een nieuwe bevestigingsmail en klik op de link in die mail.',resend:'Nieuwe bevestigingsmail sturen',resent:'Bevestigingsmail gestuurd naar {e}. Kijk ook in je map Spam of Ongewenst.',
  netTitle:'Geen verbinding',netText:'De pagina kan de server niet bereiken. Controleer je internetverbinding en probeer het opnieuw.',otherTitle:'Er ging iets mis',otherText:'Probeer het opnieuw. Blijft dit gebeuren, neem dan contact op met zandtkasteel@gmail.com.',
  resetTitle:'🔑 Nieuw wachtwoord instellen',resetFor:'Voor het account {e}',newPw:'Nieuw wachtwoord (minstens 6 tekens)',repeatPw:'Herhaal nieuw wachtwoord',savePw:'Wachtwoord opslaan',resetDone:'✅ Je wachtwoord is gewijzigd',resetDoneText:'Log in de app in met {e} en je nieuwe wachtwoord.',badReset:'De link is al gebruikt of verlopen. Open de app en kies bij het inloggen opnieuw "Wachtwoord vergeten".',
  noneTitle:'Open de link uit je mail',noneText:'Deze pagina werkt alleen via de link in een mail van de Spaanse woordentrainer.',
  eShort:'Kies een wachtwoord van minstens 6 tekens.',eSame:'De twee wachtwoorden zijn niet gelijk.',eLogin:'E-mailadres of wachtwoord klopt niet.',eMany:'Te veel pogingen. Wacht even en probeer het later opnieuw.',eNet:'Geen internetverbinding.',eFill:'Vul je e-mailadres en wachtwoord in.',eDisabled:'Dit account is geblokkeerd. Neem contact op met de beheerder.',eOther:'Dat lukte niet. Probeer het later opnieuw.'},
 en:{app:'Spanish vocabulary trainer A1/A2',busy:'One moment…',sending:'Your email address is confirmed. Sending your request…',
  verified:'✅ Your email address is confirmed',sentBox:'📨 Your request has been sent to the administrator.',mailLater:'You will get an email at {e} as soon as your registration is approved. After that you can use the app.',spam:'No email? Check your Spam or Junk folder too.',open:'Go to the app',
  accessBox:'You already have access to the app. You can start right away.',rejectedBox:'Your earlier request was declined. Open the app to see when you can send a new request.',
  oneStep:'One more step: sign in once',oneStepText:'Your request has not been sent from this device yet. Sign in below with the password you chose when creating your account. Your request then goes straight to the administrator.',
  email:'Email address',password:'Password',show:'Show password',login:'Sign in and send request',forgot:'Forgot your password? Open the app and choose "Forgot password" when signing in.',
  notSent:'Your request has not been sent yet',notSentText:'Your email address is confirmed, but sending the request failed. Try again, or sign in to the app later.',retry:'Try again',
  badTitle:'This link no longer works',badVerify:'The link has already been used or has expired. Sign in below: if your email address is already confirmed, your request goes straight to the administrator. If not, you can have a new confirmation email sent.',loginOnly:'Sign in',
  notYet:'Your email address is not confirmed yet',unverified:'Send a new confirmation email and click the link in it.',resend:'Send new confirmation email',resent:'Confirmation email sent to {e}. Check your Spam or Junk folder too.',
  netTitle:'No connection',netText:'This page cannot reach the server. Check your internet connection and try again.',otherTitle:'Something went wrong',otherText:'Please try again. If this keeps happening, contact zandtkasteel@gmail.com.',
  resetTitle:'🔑 Set a new password',resetFor:'For the account {e}',newPw:'New password (at least 6 characters)',repeatPw:'Repeat new password',savePw:'Save password',resetDone:'✅ Your password has been changed',resetDoneText:'Sign in to the app with {e} and your new password.',badReset:'The link has already been used or has expired. Open the app and choose "Forgot password" again when signing in.',
  noneTitle:'Open the link in your email',noneText:'This page only works through the link in an email from the Spanish vocabulary trainer.',
  eShort:'Choose a password of at least 6 characters.',eSame:'The two passwords are not the same.',eLogin:'Email address or password is incorrect.',eMany:'Too many attempts. Wait a moment and try again later.',eNet:'No internet connection.',eFill:'Enter your email address and password.',eDisabled:'This account has been blocked. Please contact the administrator.',eOther:'That did not work. Please try again later.'},
 es:{app:'Entrenador de vocabulario español A1/A2',busy:'Un momento…',sending:'Tu correo está confirmado. Enviando tu solicitud…',
  verified:'✅ Tu correo electrónico está confirmado',sentBox:'📨 Tu solicitud se ha enviado al administrador.',mailLater:'Recibirás un correo en {e} en cuanto se apruebe tu registro. Después podrás usar la app.',spam:'¿No ves el correo? Mira también en la carpeta de spam o correo no deseado.',open:'Ir a la app',
  accessBox:'Ya tienes acceso a la app. Puedes empezar enseguida.',rejectedBox:'Tu solicitud anterior fue rechazada. Abre la app para ver cuándo puedes enviar una nueva.',
  oneStep:'Un paso más: inicia sesión una vez',oneStepText:'Tu solicitud aún no se ha enviado desde este dispositivo. Inicia sesión aquí con la contraseña que elegiste al crear la cuenta. Tu solicitud se enviará enseguida al administrador.',
  email:'Correo electrónico',password:'Contraseña',show:'Mostrar contraseña',login:'Iniciar sesión y enviar solicitud',forgot:'¿Has olvidado tu contraseña? Abre la app y elige la opción de contraseña olvidada al iniciar sesión.',
  notSent:'Tu solicitud aún no se ha enviado',notSentText:'Tu correo está confirmado, pero no se pudo enviar la solicitud. Inténtalo de nuevo o inicia sesión en la app más tarde.',retry:'Intentar de nuevo',
  badTitle:'Este enlace ya no funciona',badVerify:'El enlace ya se ha usado o ha caducado. Inicia sesión aquí: si tu correo ya está confirmado, tu solicitud se enviará enseguida al administrador. Si no, puedes pedir un nuevo correo de confirmación.',loginOnly:'Iniciar sesión',
  notYet:'Tu correo aún no está confirmado',unverified:'Pide un nuevo correo de confirmación y pulsa el enlace que contiene.',resend:'Enviar nuevo correo de confirmación',resent:'Correo de confirmación enviado a {e}. Mira también en la carpeta de spam o correo no deseado.',
  netTitle:'Sin conexión',netText:'Esta página no puede conectar con el servidor. Comprueba tu conexión a internet e inténtalo de nuevo.',otherTitle:'Algo ha ido mal',otherText:'Inténtalo de nuevo. Si sigue ocurriendo, escribe a zandtkasteel@gmail.com.',
  resetTitle:'🔑 Elegir una contraseña nueva',resetFor:'Para la cuenta {e}',newPw:'Contraseña nueva (mínimo 6 caracteres)',repeatPw:'Repite la contraseña nueva',savePw:'Guardar contraseña',resetDone:'✅ Tu contraseña se ha cambiado',resetDoneText:'Inicia sesión en la app con {e} y tu contraseña nueva.',badReset:'El enlace ya se ha usado o ha caducado. Abre la app y vuelve a elegir la opción de contraseña olvidada al iniciar sesión.',
  noneTitle:'Abre el enlace de tu correo',noneText:'Esta página solo funciona con el enlace de un correo del Entrenador de vocabulario español.',
  eShort:'Elige una contraseña de al menos 6 caracteres.',eSame:'Las dos contraseñas no coinciden.',eLogin:'El correo o la contraseña no son correctos.',eMany:'Demasiados intentos. Espera un momento e inténtalo más tarde.',eNet:'Sin conexión a internet.',eFill:'Escribe tu correo y tu contraseña.',eDisabled:'Esta cuenta está bloqueada. Contacta con el administrador.',eOther:'No ha funcionado. Inténtalo de nuevo más tarde.'}
};
const LANG_KEY='spaans-a1-ui-language',OWNER='zandtkasteel@gmail.com',TIMEOUT_MS=20000;
const APP_URL=new URL('./',location.href).href;
const params=new URLSearchParams(location.search),mode=params.get('mode')||'',code=params.get('oobCode')||'';
const $=id=>document.getElementById(id);
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids.filter(k=>k!=null));return n;};

function startLang(){
 let saved='';try{saved=localStorage.getItem(LANG_KEY)||'';}catch(e){}
 if(L[saved])return saved; // de keuze in de app gaat voor
 const mail=(params.get('lang')||'').slice(0,2).toLowerCase();
 return L[mail]?mail:'nl';
}
let lang=startLang();
const t=(k,v={})=>L[lang][k].replace(/\{(\w)\}/g,(_,x)=>v[x]??'');

/* ---------- Weergave: elk scherm is een functie, zodat een taalwissel het opnieuw kan tekenen ---------- */
let view=()=>[el('p',{textContent:t('busy')})];
function draw(){
 // Ingevulde velden blijven staan bij een taalwissel.
 const keep=Object.fromEntries([...document.querySelectorAll('#card input')].map(i=>[i.id,i.type==='checkbox'?i.checked:i.value]));
 document.documentElement.lang=lang;document.title=$('appName').textContent=t('app');
 for(const b of document.querySelectorAll('[data-lang]'))b.setAttribute('aria-pressed',String(b.dataset.lang===lang));
 $('card').replaceChildren(...view());
 return keep;
}
function show(fn){view=fn;draw();}
for(const b of document.querySelectorAll('[data-lang]'))b.addEventListener('click',()=>{
 lang=b.dataset.lang;try{localStorage.setItem(LANG_KEY,lang);}catch(e){}
 const keep=draw();for(const [id,v] of Object.entries(keep)){const i=$(id);if(!i)continue;if(i.type==='checkbox'){if(i.checked!==v)i.click();}else i.value=v;}
});
const title=k=>el('h1',{textContent:t(k)}),para=(k,v,c='')=>el('p',{textContent:t(k,v),className:c});
const box=(kind,...k)=>el('div',{className:'box '+kind},...k);
const openApp=(second)=>el('a',{className:'btn'+(second?' second':''),href:APP_URL,textContent:t('open')});
const button=(k,fn,second)=>{const b=el('button',{type:'button',className:'btn'+(second?' second':''),textContent:t(k)});b.addEventListener('click',fn);return b;};
const field=(id,k,props)=>el('label',{},t(k),el('input',{id,...props}));
function showPw(...ids){const c=el('input',{type:'checkbox',id:'showPw'});c.addEventListener('change',()=>ids.forEach(i=>{$(i).type=c.checked?'text':'password';}));return el('label',{className:'show'},c,t('show'));}
// Melding als vertaalsleutel, zodat die meevertaalt.
let note=null;
const noteLine=()=>el('p',{id:'note',className:'msg'+(note?.err?' err':''),textContent:note?t(note.k,note.v):''});
function setNote(k,err=true,v){note=k?{k,err,v}:null;$('note')?.replaceWith(noteLine());}

const isNet=e=>e?.code==='auth/network-request-failed'||e?.code==='unavailable'||e?.message==='timeout';
const isBadCode=e=>['auth/invalid-action-code','auth/expired-action-code','auth/user-not-found'].includes(e?.code);
function errKey(e){
 const c=e?.code||'';
 if(['auth/invalid-credential','auth/wrong-password','auth/user-not-found','auth/invalid-login-credentials','auth/invalid-email'].includes(c))return 'eLogin';
 if(c==='auth/too-many-requests')return 'eMany';
 if(c==='auth/user-disabled')return 'eDisabled';
 if(c==='auth/weak-password'||c==='auth/password-does-not-meet-requirements')return 'eShort';
 return isNet(e)?'eNet':'eOther';
}
const timed=p=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Error('timeout')),TIMEOUT_MS))]);

/* ---------- Schermen ---------- */
const problem=e=>show(()=>[title(isNet(e)?'netTitle':'otherTitle'),para(isNet(e)?'netText':'otherText'),button('retry',()=>location.reload()),openApp(true)]);
const sentView=email=>()=>[title('verified'),box('ok',el('p',{},el('strong',{textContent:t('sentBox')})),para('mailLater',{e:email})),para('spam',{},'small'),openApp()];
const accessView=()=>[title('verified'),box('ok',para('accessBox')),openApp()];
const rejectedView=()=>[title('verified'),box('warn',para('rejectedBox')),openApp()];
const failedView=()=>[title('notSent'),box('warn',para('notSentText')),button('retry',()=>void requestAccess()),openApp(true)];
// kind: '' = zojuist bevestigd, 'bad' = link werkt niet, 'unknown' = via Doorgaan, nog niet gecontroleerd
function loginView(email,kind=''){
 const badLink=kind==='bad';
 return ()=>{
  const form=el('form',{noValidate:true},
   field('email','email',{type:'email',autocomplete:'username',inputMode:'email',value:email}),
   field('password','password',{type:'password',autocomplete:'current-password'}),
   showPw('password'),noteLine(),el('button',{id:'submit',className:'btn',textContent:t(badLink?'loginOnly':'login')}));
  form.addEventListener('submit',ev=>{ev.preventDefault();void login();});
  return [title(badLink?'badTitle':kind?'oneStep':'verified'),
   badLink?box('warn',para('badVerify')):box('warn',kind?null:el('p',{},el('strong',{textContent:t('oneStep')})),para('oneStepText')),
   form,para('forgot',{},'small'),openApp(true)];
 };
}
function unverifiedView(user){
 return ()=>{
  const b=button('resend',async()=>{b.disabled=true;auth.languageCode=lang;
   try{await sendEmailVerification(user,{url:APP_URL+'account.html?mode=confirmed&lang='+lang+'&u='+encodeURIComponent(user.uid)});setNote('resent',false,{e:user.email});}
   catch(e){setNote(errKey(e));b.disabled=false;}});
  return [title('notYet'),box('warn',para('unverified')),noteLine(),b,openApp(true)];
 };
}
function resetView(email){
 return ()=>{
  const form=el('form',{noValidate:true},
   el('input',{type:'email',autocomplete:'username',value:email,hidden:true,readOnly:true}),
   field('pw1','newPw',{type:'password',autocomplete:'new-password',minLength:6}),
   field('pw2','repeatPw',{type:'password',autocomplete:'new-password',minLength:6}),
   showPw('pw1','pw2'),noteLine(),el('button',{id:'submit',className:'btn',textContent:t('savePw')}));
  form.addEventListener('submit',ev=>{ev.preventDefault();void savePassword(email);});
  return [title('resetTitle'),para('resetFor',{e:email}),form];
 };
}

/* ---------- Acties ---------- */
let auth,db;
async function login(){
 const email=$('email').value.trim(),pw=$('password').value;
 if(!email||!pw){setNote('eFill');return;}
 const b=$('submit');b.disabled=true;setNote(null);
 try{await signInWithEmailAndPassword(auth,email,pw);await requestAccess();}
 catch(e){setNote(errKey(e));if($('submit'))$('submit').disabled=false;}
}
/* Bepaalt voor de ingelogde gebruiker wat waar is en verstuurt zo nodig de aanvraag. */
async function requestAccess(){
 const u=auth.currentUser;note=null;
 if(!u.emailVerified){show(unverifiedView(u));return;}
 show(()=>[el('p',{textContent:t('sending')})]);
 const email=u.email.toLowerCase(),ref=doc(db,'accessRequests',email);
 const status=async()=>(await timed(getDocFromServer(ref))).data()?.status;
 const byStatus=s=>show(s==='approved'?accessView:s==='rejected'?rejectedView:sentView(u.email));
 try{
  await u.getIdToken(true); // de regels eisen email_verified in het token
  if(email===OWNER||(await timed(getDocFromServer(doc(db,'users',u.uid)))).exists()){show(accessView);return;}
  if((await timed(getDocFromServer(doc(db,'invites',email)))).data()?.status==='invited'){show(accessView);return;}
  const s=await status();if(s){byStatus(s);return;}
  try{await timed(setDoc(ref,{email,uid:u.uid,name:String(u.displayName||'').trim().slice(0,60),note:'',status:'pending',requestedAt:serverTimestamp()}));}
  catch(e){const now=await status();if(!now)throw e;byStatus(now);return;} // de app in een ander tabblad was net eerder
  show(sentView(u.email));
 }catch(e){console.warn('Toegangsaanvraag niet verstuurd:',e.message);show(failedView);}
}
async function verifyEmail(){
 let email='',bad=false;
 try{email=(await timed(checkActionCode(auth,code))).data.email||'';await timed(applyActionCode(auth,code));}
 catch(e){if(!isBadCode(e)){problem(e);return;}bad=true;}
 const u=auth.currentUser;
 // Alleen verder met de ingelogde gebruiker als de link bij dat account hoort.
 if(u&&(bad||u.email?.toLowerCase()===email.toLowerCase())){
  try{await timed(u.reload());}catch(e){if(isNet(e)){problem(e);return;}}
  if(auth.currentUser?.emailVerified){await requestAccess();return;}
 }
 show(loginView(email||(bad&&u?.email)||'',bad?'bad':''));
}
/* Via Doorgaan: alleen verder met de ingelogde gebruiker als de mail voor dat account was. */
async function confirmed(){
 const u=auth.currentUser;
 if(u&&u.uid===params.get('u')){
  try{await timed(u.reload());}catch(e){if(isNet(e)){problem(e);return;}}
  if(auth.currentUser){await requestAccess();return;}
 }
 show(loginView('','unknown'));
}
async function resetPassword(){
 try{show(resetView(await timed(verifyPasswordResetCode(auth,code))));}
 catch(e){if(isBadCode(e))show(()=>[title('badTitle'),box('warn',para('badReset')),openApp()]);else problem(e);}
}
async function savePassword(email){
 const pw=$('pw1').value;
 if(pw.length<6){setNote('eShort');return;}
 if(pw!==$('pw2').value){setNote('eSame');return;}
 $('submit').disabled=true;setNote(null);
 try{await confirmPasswordReset(auth,code,pw);show(()=>[title('resetDone'),box('ok',para('resetDoneText',{e:email})),openApp()]);}
 catch(e){if(isBadCode(e))show(()=>[title('badTitle'),box('warn',para('badReset')),openApp()]);else{setNote(errKey(e));$('submit').disabled=false;}}
}

draw();
if(mode!=='confirmed'&&(!mode||!code))show(()=>[title('noneTitle'),para('noneText'),openApp()]);
else if(mode!=='confirmed'&&mode!=='verifyEmail'&&mode!=='resetPassword')location.replace('https://'+firebaseConfig.authDomain+'/__/auth/action'+location.search);
else try{
 const app=initializeApp(firebaseConfig);auth=getAuth(app);db=getFirestore(app);auth.languageCode=lang;
 await auth.authStateReady();
 await ({confirmed,verifyEmail,resetPassword})[mode]();
}catch(e){console.error(e);problem(e);}
