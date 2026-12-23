/* Spaanse A1/A2 v9.22: toegang aanvragen en goedkeuren.
   v9.38: de melding 🙋 in de kop opent nu echt de groep Gebruikers met de knop Goedkeuren (bleef dichtgeklapt).
   v9.38: teksten noemen de mail na goedkeuring; account-action.js kan de aanvraag ook versturen (bevestigingspagina).
   v9.36: knop Gebruiker verwijderen bij een openstaande aanvraag (admin-delete-user.js).
   v9.26: na de eerste toegang (registratie) op telefoon/tablet in de browser een kaart "installeer de app".
   v9.25: leest ook window.spaansAccessState (event gemist bij trage module-lading).
   v9.23: bij de eerste login zonder uitnodiging (nieuw account) wordt de aanvraag automatisch verstuurd.
   - Gebruiker zonder uitnodiging (app.js stuurt event spaans-access {state:'not-invited'}) ziet een kaart
     onder de inlogregel en kan toegang aanvragen. De aanvraag staat in accessRequests/{e-mail (kleine letters)}.
   - Beheerder ziet openstaande aanvragen als melding in de kop, als tegel en in Beheer > Gebruikers,
     en kan goedkeuren (maakt invites/{e-mail} met status 'invited') of afwijzen.
   - Na goedkeuring herlaadt de app van de wachtende gebruiker; app.js registreert dan via de bestaande uitnodiging.
   De Firestore-regels (accessRequests, v9.22) bewaken wie wat mag; de interface verbergt alleen knoppen. */
import {getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,collection,doc,getDoc,setDoc,query,where,onSnapshot,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {deleteUserButton} from './admin-delete-user.js?v=9.41';

const db=getFirestore(getApp()),auth=getAuth(getApp());
const OWNER='zandtkasteel@gmail.com';
const $=id=>document.getElementById(id);
const lang=()=>{const l=localStorage.getItem('spaans-a1-ui-language');return ['nl','en','es'].includes(l)?l:'nl';};
const LOCALE={nl:'nl-NL',en:'en-GB',es:'es-ES'};
const L={
 nl:{title:'🙋 Toegang aanvragen',intro:'Deze app is alleen toegankelijk na goedkeuring door de beheerder. Stuur een aanvraag; je kunt de app gebruiken zodra de beheerder die heeft goedgekeurd.',name:'Je naam',note:'Bericht aan de beheerder (optioneel)',send:'Toegang aanvragen',pending:'Je aanvraag is verstuurd op {d} en wacht op goedkeuring door de beheerder. Zodra de aanvraag is goedgekeurd, krijg je een mail en start de app vanzelf (of log later opnieuw in).',rejected:'Je aanvraag van {d} is afgewezen. Neem bij vragen contact op met de beheerder.',retry:'Je kunt een nieuwe aanvraag doen.',retryLater:'Een nieuwe aanvraag kan vanaf {d}.',approved:'Je aanvraag is goedgekeurd. De app wordt gestart…',sent:'Aanvraag verstuurd.',autoSent:'Je aanvraag is automatisch naar de beheerder gestuurd.',failed:'Aanvraag mislukt: ',blocked:'Dit account is geblokkeerd of verwijderd. Neem contact op met de beheerder.',contact:'Contact: ',
  adminHeader:'🙋 Toegangsaanvragen',installTitle:'🎉 Welkom! Je hebt nu toegang',installText:'Installeer de Spaanse Woordentrainer als app op je beginscherm. Dan open je hem voortaan met één tik, net als andere apps.',installBtn:'📲 App installeren',installLater:'Niet nu',adminAlert:'🙋 Toegangsaanvragen: {n} wachtend',tile:'🙋 Aanvragen',none:'Geen openstaande aanvragen.',approve:'✔ Goedkeuren',reject:'✖ Afwijzen',confirmApprove:'Toegang geven aan {e}? De aanvrager krijgt hiervan automatisch een mail.',confirmReject:'Aanvraag van {e} afwijzen?',approvedMsg:'Goedgekeurd: {e}. Deze gebruiker kan nu inloggen en krijgt binnen ongeveer 5 minuten een mail.',rejectedMsg:'Afgewezen: {e}.',requested:'Aangevraagd',dateUnknown:'datum onbekend'},
 en:{title:'🙋 Request access',intro:'This app can only be used after approval by the administrator. Send a request; you can use the app as soon as the administrator has approved it.',name:'Your name',note:'Message to the administrator (optional)',send:'Request access',pending:'Your request was sent on {d} and is waiting for approval by the administrator. Once it is approved, you get an email and the app starts automatically (or sign in again later).',rejected:'Your request of {d} was declined. Contact the administrator if you have questions.',retry:'You can send a new request.',retryLater:'You can send a new request from {d}.',approved:'Your request has been approved. Starting the app…',sent:'Request sent.',autoSent:'Your request has been sent to the administrator automatically.',failed:'Request failed: ',blocked:'This account has been blocked or removed. Please contact the administrator.',contact:'Contact: ',
  adminHeader:'🙋 Access requests',installTitle:'🎉 Welcome! You now have access',installText:'Install the Spanish Vocabulary Trainer as an app on your home screen. From now on you open it with one tap, just like other apps.',installBtn:'📲 Install app',installLater:'Not now',adminAlert:'🙋 Access requests: {n} waiting',tile:'🙋 Requests',none:'No pending requests.',approve:'✔ Approve',reject:'✖ Decline',confirmApprove:'Give access to {e}? The requester will get an email about this automatically.',confirmReject:'Decline the request from {e}?',approvedMsg:'Approved: {e}. This user can now sign in and will get an email within about 5 minutes.',rejectedMsg:'Declined: {e}.',requested:'Requested',dateUnknown:'date unknown'},
 es:{title:'🙋 Solicitar acceso',intro:'Esta app solo se puede usar con la aprobación del administrador. Envía una solicitud; podrás usar la app en cuanto el administrador la apruebe.',name:'Tu nombre',note:'Mensaje para el administrador (opcional)',send:'Solicitar acceso',pending:'Tu solicitud se envió el {d} y está pendiente de aprobación por el administrador. Cuando se apruebe, recibirás un correo y la app se iniciará sola (o vuelve a iniciar sesión más tarde).',rejected:'Tu solicitud del {d} ha sido rechazada. Si tienes preguntas, contacta con el administrador.',retry:'Puedes enviar una nueva solicitud.',retryLater:'Podrás enviar una nueva solicitud a partir del {d}.',approved:'Tu solicitud ha sido aprobada. Iniciando la app…',sent:'Solicitud enviada.',autoSent:'Tu solicitud se ha enviado automáticamente al administrador.',failed:'Error al enviar la solicitud: ',blocked:'Esta cuenta ha sido bloqueada o eliminada. Contacta con el administrador.',contact:'Contacto: ',
  adminHeader:'🙋 Solicitudes de acceso',installTitle:'🎉 ¡Bienvenido! Ya tienes acceso',installText:'Instala el Entrenador de vocabulario español como app en tu pantalla de inicio. Así lo abrirás con un solo toque, como otras apps.',installBtn:'📲 Instalar app',installLater:'Ahora no',adminAlert:'🙋 Solicitudes de acceso: {n} pendientes',tile:'🙋 Solicitudes',none:'No hay solicitudes pendientes.',approve:'✔ Aprobar',reject:'✖ Rechazar',confirmApprove:'¿Dar acceso a {e}? El solicitante recibirá un correo automáticamente.',confirmReject:'¿Rechazar la solicitud de {e}?',approvedMsg:'Aprobada: {e}. Este usuario ya puede iniciar sesión y recibirá un correo en unos 5 minutos.',rejectedMsg:'Rechazada: {e}.',requested:'Solicitado',dateUnknown:'fecha desconocida'}
};
const t=(k,v={})=>String(L[lang()][k]??L.nl[k]??k).replace(/\{(\w)\}/g,(_,x)=>v[x]??'');
const RETRY_MS=24*60*60*1000; // gelijk aan de regels: nieuwe aanvraag 1 dag na afwijzing
const fmt=ts=>{const d=ts?.toDate?.();return d?new Intl.DateTimeFormat(LOCALE[lang()],{dateStyle:'medium',timeStyle:'short'}).format(d):t('dateUnknown');};
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids.filter(k=>k!=null));return n;};

const style=el('style',{id:'access-requests-v922',textContent:`
main>header .access-request{grid-column:1/-1;box-sizing:border-box;width:100%;max-width:640px;margin:14px 0 4px;padding:12px 14px;background:#fff;color:#17324d;border:1px solid #cfe0f1;border-left:5px solid #1c68b5;border-radius:12px;box-shadow:0 4px 14px rgba(0,0,0,.12)}
main>header .access-request[hidden],#accessRequestHeaderNotice[hidden],#adminTileRequests[hidden]{display:none!important}
main>header .access-request h2{margin:0 0 6px;font-size:1.05rem;color:#17324d}
main>header .access-request p{margin:0 0 10px;line-height:1.45;font-size:.95rem;color:#17324d}
main>header .access-request label{display:block;font-weight:700;font-size:.9rem;margin:6px 0 3px;color:#17324d}
main>header .access-request input,main>header .access-request textarea{box-sizing:border-box;width:100%;padding:8px 10px;border:1px solid #b9cde2;border-radius:8px;font:inherit;background:#fff;color:#17324d}
main>header .access-request button{min-height:42px;margin-top:10px;padding:8px 16px;border-radius:10px;font-weight:700;cursor:pointer;word-break:keep-all;background:#16864d;color:#fff;border:0}
main>header .access-request button:disabled{opacity:.6;cursor:default}
main>header .access-request .access-request-msg{font-weight:700;margin:8px 0 0}
main>header .access-install-actions{display:flex;flex-wrap:wrap;gap:8px}
main>header .access-request button.access-later{background:#e8eef5;color:#17324d;border:1px solid #b9cde2}
html body>main>header.daily-header-active #installAfterApproval,html body:has(#activeExercise:not([hidden])) #installAfterApproval{display:none!important}
#accessRequestHeaderNotice{background:#e4f2ff;color:#163b5b;border:2px solid #1c68b5;border-radius:10px;padding:8px 12px;font-size:.83rem;font-weight:750;cursor:pointer;max-width:100%;white-space:normal}
#accessRequestAdmin{margin:4px 0 16px;padding:10px 12px;border:1px solid var(--border,#d5e0ec);border-left:5px solid #1c68b5;border-radius:12px}
#accessRequestAdmin h3{margin:0 0 8px}
#accessRequestAdmin .access-row{padding:8px 0;border-top:1px solid var(--border,#d5e0ec)}
#accessRequestAdmin .access-row:first-of-type{border-top:0}
#accessRequestAdmin .access-row p{margin:2px 0;overflow-wrap:anywhere}
#accessRequestAdmin .access-row small{color:var(--muted,#52677e)}
#accessRequestAdmin .access-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}
#accessRequestAdmin .access-actions button{min-height:40px;word-break:keep-all}
#accessRequestAdmin .access-approve{background:#16803d!important;color:#fff!important}
#accessRequestAdmin .access-reject{background:#b42318!important;color:#fff!important}
#adminDialog#adminDialog#adminDialog #adminTileRequests{grid-column:1/-1;border-left-color:#1c68b5!important}
#adminDialog#adminDialog#adminDialog #adminTileRequests.has-requests{border-left-color:#d33b3b!important}
html body>main>header.daily-header-active #accessRequestBox,html body:has(#activeExercise:not([hidden])) #accessRequestBox{display:none!important}
`});
document.head.append(style);

/* ---------- Gebruiker: aanvraagkaart ---------- */
const box=el('section',{id:'accessRequestBox',className:'access-request',hidden:true});
box.setAttribute('aria-live','polite');
function placeBox(){if(box.isConnected)return;const anchor=$('accountInfo');if(anchor)anchor.after(box);else (document.querySelector('main > header')||document.body).append(box);}
let access={state:'reset'},myReq,reqUnsub=null,sending=false,msg=null,autoSent=''; // msg = {k,x}: vertaalsleutel + extra tekst

function stopReq(){if(reqUnsub)reqUnsub();reqUnsub=null;myReq=undefined;}
function renderBox(){
 placeBox();
 if(access.state==='blocked'){box.replaceChildren(el('p',{textContent:t('blocked')}),el('p',{textContent:t('contact')+OWNER}));box.hidden=false;return;}
 if(access.state!=='not-invited'||myReq===undefined){box.hidden=true;return;}
 const kids=[el('h2',{textContent:t('title')})];
 const s=myReq?.status;
 if(s==='pending')kids.push(el('p',{textContent:t('pending',{d:fmt(myReq.requestedAt)})}));
 else if(s==='approved')kids.push(el('p',{textContent:t('approved')}));
 else{
  let canSend=true;
  if(s==='rejected'){kids.push(el('p',{textContent:t('rejected',{d:fmt(myReq.requestedAt)})}));const decided=myReq.decidedAt?.toDate?.();if(decided&&Date.now()<decided.getTime()+RETRY_MS){canSend=false;kids.push(el('p',{textContent:t('retryLater',{d:fmt({toDate:()=>new Date(decided.getTime()+RETRY_MS+60000)})})}));}else kids.push(el('p',{textContent:t('retry')}));}
  else kids.push(el('p',{textContent:t('intro')}));
  if(canSend){
   const form=el('form');
   const nameIn=el('input',{id:'accessRequestName',type:'text',maxLength:60,autocomplete:'name',value:access.name||''});
   const noteIn=el('textarea',{id:'accessRequestNote',maxLength:300,rows:2});
   const btn=el('button',{type:'submit',textContent:t('send'),disabled:sending});
   form.append(el('label',{htmlFor:'accessRequestName',textContent:t('name')}),nameIn,el('label',{htmlFor:'accessRequestNote',textContent:t('note')}),noteIn,btn);
   form.addEventListener('submit',e=>{e.preventDefault();void sendRequest(nameIn.value,noteIn.value);});
   kids.push(form);
  }
 }
 if(msg)kids.push(el('p',{className:'access-request-msg',textContent:t(msg.k)+(msg.x||'')}));
 box.replaceChildren(...kids);box.hidden=false;
}
function watchMyRequest(){
 stopReq();if(!access.email)return;
 reqUnsub=onSnapshot(doc(db,'accessRequests',access.email),snap=>{
  myReq=snap.exists()?snap.data():null;
  // v9.23: nog geen aanvraag -> automatisch versturen (1x per e-mailadres per sessie; bij een fout blijft het formulier staan).
  if(myReq===null&&autoSent!==access.email){autoSent=access.email;void sendRequest(access.name||'','',true);}
  if(myReq?.status==='approved'){renderBox();setTimeout(()=>location.reload(),1500);return;}
  renderBox();
 },e=>{console.warn('Toegangsaanvraag ophalen mislukt:',e.message);myReq=null;renderBox();});
}
async function sendRequest(name,note,auto=false){
 const u=auth.currentUser;if(!u||sending)return;
 sending=true;msg=null;renderBox();
 try{
  await setDoc(doc(db,'accessRequests',access.email),{email:access.email,uid:u.uid,name:String(name||'').trim().slice(0,60),note:String(note||'').trim().slice(0,300),status:'pending',requestedAt:serverTimestamp()});
  msg={k:auto?'autoSent':'sent'};
 }catch(e){
  // v9.38: de bevestigingspagina (account-action.js) kan de aanvraag net eerder hebben verstuurd.
  const now=await getDoc(doc(db,'accessRequests',access.email)).catch(()=>null);
  msg=now?.data()?.status==='pending'?{k:auto?'autoSent':'sent'}:{k:'failed',x:e.message};
 }
 sending=false;renderBox();
}
function onAccess(d){
 if(d.state==='reset'){access={state:'reset'};msg=null;stopReq();box.hidden=true;return;}
 if(d.state==='not-invited'){const same=access.state==='not-invited'&&access.email===d.email;access=d;if(!same)watchMyRequest();else renderBox();return;}
 access=d;stopReq();renderBox();
}
document.addEventListener('spaans-access',e=>onAccess(e.detail||{}));
// v9.25: event kan al geweest zijn voordat deze module laadde.
if(window.spaansAccessState&&window.spaansAccessState.state!=='reset'){onAccess(window.spaansAccessState);}

/* ---------- v9.26: na goedkeuring de app installeren (alleen telefoon/tablet, in de browser) ---------- */
const INSTALL_KEY='spaans-install-after-approval';
const installedApp=()=>window.navigator.standalone===true||['standalone','fullscreen','minimal-ui','window-controls-overlay'].some(m=>window.matchMedia&&matchMedia('(display-mode: '+m+')').matches);
const touchDevice=()=>/Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent||'')||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const installCard=el('section',{id:'installAfterApproval',className:'access-request',hidden:true});
installCard.setAttribute('aria-live','polite');
function installWanted(){try{return localStorage.getItem(INSTALL_KEY)==='1';}catch(e){return false;}}
function dropInstall(){try{localStorage.removeItem(INSTALL_KEY);}catch(e){}installCard.hidden=true;}
function renderInstall(){
 if(!installCard.isConnected){const anchor=box.isConnected?box:$('accountInfo');if(anchor)anchor.after(installCard);}
 if(access.state!=='ok'||!installWanted()){installCard.hidden=true;return;}
 if(installedApp()||!touchDevice()){dropInstall();return;}
 const go=el('button',{type:'button',textContent:t('installBtn')});
 go.addEventListener('click',()=>{dropInstall();const b=$('settingsInstallBtn');if(b)b.click();});
 const later=el('button',{type:'button',textContent:t('installLater'),className:'access-later'});
 later.addEventListener('click',dropInstall);
 installCard.replaceChildren(el('h2',{textContent:t('installTitle')}),el('p',{textContent:t('installText')}),el('div',{className:'access-install-actions'},go,later));
 installCard.hidden=false;
}
window.addEventListener('appinstalled',dropInstall);
document.addEventListener('spaans-access',()=>setTimeout(renderInstall,0));

/* ---------- Beheerder: openstaande aanvragen ---------- */
let pending=[],adminUnsub=null;
const headerNotice=el('button',{type:'button',id:'accessRequestHeaderNotice',hidden:true});
headerNotice.addEventListener('click',openAdminRequests);
const adminPanel=el('div',{id:'accessRequestAdmin',hidden:true});
const tile=el('button',{type:'button',id:'adminTileRequests',className:'admin-tile',hidden:true});
const tileCount=el('strong',{id:'adminTileRequestsCount',textContent:'0'}),tileLabel=el('span');
tile.append(tileCount,tileLabel);
tile.addEventListener('click',()=>{const g=$('adminGroupUsers');if(g){g.open=true;requestAnimationFrame(()=>adminPanel.scrollIntoView({behavior:'smooth',block:'start'}));}});

function placeAdmin(){
 const host=$('headerBadges')||document.querySelector('main > header');if(host&&!headerNotice.isConnected)host.append(headerNotice);
 const tiles=document.querySelector('#adminDialog .admin-tiles')||$('adminTileUsers')?.parentElement;if(tiles&&!tile.isConnected)tiles.append(tile);
 const body=$('adminGroupUsers')?.querySelector('.admin-menu-body');if(body&&!adminPanel.isConnected){const anchor=$('adminStatus');if(anchor&&anchor.parentElement===body)anchor.after(adminPanel);else body.prepend(adminPanel);}
}
function openAdminRequests(){
 const dlg=$('adminDialog');
 if(dlg&&!dlg.open){const b=$('adminBtn');if(b)b.click();else dlg.showModal();}
 // v9.38: pas na het openen van het venster uitklappen; index.html klapt bij het openen eerst alle groepen dicht.
 requestAnimationFrame(()=>{const g=$('adminGroupUsers');if(g)g.open=true;requestAnimationFrame(()=>adminPanel.scrollIntoView({behavior:'smooth',block:'start'}));});
}
function adminMsg(text){const s=$('adminStatus');if(s){s.dataset.statusSource=text;s.textContent=text;}}
async function decide(r,approve){
 if(!window.confirm(t(approve?'confirmApprove':'confirmReject',{e:r.email})))return;
 try{
  const b=writeBatch(db);
  if(approve)b.set(doc(db,'invites',r.email),{status:'invited',invitedAt:serverTimestamp()});
  b.update(doc(db,'accessRequests',r.email),{status:approve?'approved':'rejected',decidedAt:serverTimestamp()});
  await b.commit();
  adminMsg(t(approve?'approvedMsg':'rejectedMsg',{e:r.email}));
 }catch(e){adminMsg(t('failed')+e.message);}
}
function renderAdmin(){
 placeAdmin();
 const isAdmin=!!adminUnsub,n=pending.length;
 headerNotice.hidden=!isAdmin||n===0;headerNotice.textContent=t('adminAlert',{n});
 tile.hidden=!isAdmin;tileCount.textContent=String(n);tileLabel.textContent=t('tile');tile.classList.toggle('has-requests',n>0);
 adminPanel.hidden=!isAdmin;
 const kids=[el('h3',{textContent:t('adminHeader')+' ('+n+')'})];
 if(!n)kids.push(el('p',{textContent:t('none')}));
 for(const r of pending){
  const row=el('div',{className:'access-row'});
  row.append(el('p',{},el('strong',{textContent:r.email})));
  if(r.name)row.append(el('p',{textContent:r.name}));
  if(r.note)row.append(el('p',{textContent:'“'+r.note+'”'}));
  row.append(el('small',{textContent:t('requested')+': '+fmt(r.requestedAt)}));
  const ok=el('button',{type:'button',className:'access-approve',textContent:t('approve')});ok.addEventListener('click',()=>decide(r,true));
  const no=el('button',{type:'button',className:'access-reject',textContent:t('reject')});no.addEventListener('click',()=>decide(r,false));
  row.append(el('div',{className:'access-actions'},ok,no,deleteUserButton(r)));
  kids.push(row);
 }
 adminPanel.replaceChildren(...kids);
 document.dispatchEvent(new CustomEvent('spaans-access-requests',{detail:{count:isAdmin?n:0}}));
}
function stopAdmin(){if(adminUnsub)adminUnsub();adminUnsub=null;pending=[];renderAdmin();}
onAuthStateChanged(auth,u=>{
 stopAdmin();
 if(!u||!u.emailVerified||(u.email||'').toLowerCase()!==OWNER)return;
 adminUnsub=onSnapshot(query(collection(db,'accessRequests'),where('status','==','pending')),s=>{
  pending=s.docs.map(d=>({email:d.id,...d.data()})).sort((a,b)=>(a.requestedAt?.toMillis?.()||0)-(b.requestedAt?.toMillis?.()||0));
  renderAdmin();
 },e=>{console.warn('Toegangsaanvragen ophalen mislukt:',e.message);});
 renderAdmin();
});

function rerender(){renderBox();renderAdmin();renderInstall();}
window.addEventListener('spanishLanguageChanged',rerender);
$('uiLanguageChoice')?.addEventListener('change',()=>setTimeout(rerender,0));
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{placeBox();placeAdmin();},{once:true});else{placeBox();placeAdmin();}
if(window.spaansAccessState&&window.spaansAccessState.state==='ok')renderInstall();
