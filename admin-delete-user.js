/* Spaanse A1/A2 v9.36: Beheer > Gebruikers > Gebruiker verwijderen.
   Wist alles wat de app onder een gebruiker bewaart: profiel met voortgang en instellingen, gebruikersnaam,
   weekranglijst, berichten aan de beheerder, uitnodiging en toegangsaanvraag. Werkt ook voor iemand die alleen
   een aanvraag heeft gedaan of alleen is uitgenodigd.
   Uitdagingen blijven staan: die horen ook bij de tegenstander.
   Het inlogaccount (Firebase Authentication) kan de app op Spark niet verwijderen; het venster verwijst naar de console.
   firestore.rules bewaakt dat alleen de beheerder dit kan en nooit bij het eigen account. */
import {getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,collection,doc,getDocFromServer,getDocsFromServer,query,where,limit,updateDoc,writeBatch} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

const OWNER='zandtkasteel@gmail.com';
const CONSOLE_URL='https://console.firebase.google.com/project/spanish-vocabulary-trainer/authentication/users?authuser='+encodeURIComponent(OWNER);
const USAGE_START=2026; // eerste jaar met users/{uid}/usage (v9.29)
const DAY=24*60*60*1000;
// Pas aanroepen na initializeApp in app.js (dit bestand wordt door app.js geïmporteerd).
const db=()=>getFirestore(getApp()),me=()=>getAuth(getApp()).currentUser;
const lower=s=>String(s||'').trim().toLowerCase();
const isOwner=()=>lower(me()?.email)===OWNER;
const lang=()=>{const l=localStorage.getItem('spaans-a1-ui-language');return ['nl','en','es'].includes(l)?l:'nl';};
const L={
 nl:{button:'🗑️ Gebruiker verwijderen',title:'Gebruiker verwijderen',intro:'Dit wordt definitief uit de app gewist:',items:['Profiel en gebruikersnaam','Leervoortgang, statistieken en instellingen','Punten in de weekcompetitie','Berichten aan de beheerder','Uitnodiging en toegangsaanvraag'],itemsNoProfile:['Uitnodiging en toegangsaanvraag'],keep:'Uitdagingen blijven bestaan, omdat ze ook bij de tegenstander horen.',warn:'Dit kun je niet ongedaan maken.',cancel:'Annuleren',confirm:'Definitief verwijderen',busy:'Bezig met verwijderen…',failed:'Verwijderen is niet afgerond: {x}. Probeer het opnieuw.',done:'{e} is uit de app verwijderd.',next:'Laatste stap: verwijder het inlogaccount',steps:['Open Firebase met de knop hieronder.','Zoek {e}. Staat het adres er niet bij, dan ben je klaar.','Klik rechts op ⋮ en kies Delete account.'],why:'Zolang het inlogaccount bestaat, kan deze persoon nog inloggen en wordt er automatisch een nieuwe toegangsaanvraag verstuurd.',open:'Open Firebase',copy:'Kopieer e-mailadres',copied:'Gekopieerd',close:'Sluiten',requests:'Eerdere aanvragen zonder toegang',none:'Geen.',pending:'wacht op goedkeuring',approved:'goedgekeurd',rejected:'afgewezen',loadFailed:'Aanvragen laden mislukt: '},
 en:{button:'🗑️ Delete user',title:'Delete user',intro:'This will be permanently erased from the app:',items:['Profile and username','Learning progress, statistics and settings','Points in the weekly competition','Messages to the administrator','Invitation and access request'],itemsNoProfile:['Invitation and access request'],keep:'Challenges are kept, because they also belong to the opponent.',warn:'You cannot undo this.',cancel:'Cancel',confirm:'Delete permanently',busy:'Deleting…',failed:'Deleting was not completed: {x}. Please try again.',done:'{e} has been removed from the app.',next:'Last step: delete the sign-in account',steps:['Open Firebase with the button below.','Find {e}. If the address is not listed, you are done.','Click ⋮ on the right and choose Delete account.'],why:'As long as the sign-in account exists, this person can still sign in and a new access request is sent automatically.',open:'Open Firebase',copy:'Copy email address',copied:'Copied',close:'Close',requests:'Earlier requests without access',none:'None.',pending:'waiting for approval',approved:'approved',rejected:'declined',loadFailed:'Loading requests failed: '},
 es:{button:'🗑️ Eliminar usuario',title:'Eliminar usuario',intro:'Esto se borrará definitivamente de la app:',items:['Perfil y nombre de usuario','Progreso, estadísticas y configuración','Puntos de la competición semanal','Mensajes al administrador','Invitación y solicitud de acceso'],itemsNoProfile:['Invitación y solicitud de acceso'],keep:'Los desafíos se conservan, porque también pertenecen al oponente.',warn:'Esta acción no se puede deshacer.',cancel:'Cancelar',confirm:'Eliminar definitivamente',busy:'Eliminando…',failed:'No se ha completado la eliminación: {x}. Inténtalo de nuevo.',done:'{e} se ha eliminado de la app.',next:'Último paso: elimina la cuenta de inicio de sesión',steps:['Abre Firebase con el botón de abajo.','Busca {e}. Si la dirección no aparece, has terminado.','Haz clic en ⋮ a la derecha y elige Delete account.'],why:'Mientras exista la cuenta de inicio de sesión, esta persona puede seguir iniciando sesión y se envía automáticamente una nueva solicitud de acceso.',open:'Abrir Firebase',copy:'Copiar correo electrónico',copied:'Copiado',close:'Cerrar',requests:'Solicitudes anteriores sin acceso',none:'Ninguna.',pending:'pendiente de aprobación',approved:'aprobada',rejected:'rechazada',loadFailed:'Error al cargar las solicitudes: '}
};
const t=(k,v={})=>String(L[lang()][k]).replace(/\{(\w)\}/g,(_,x)=>v[x]??'');
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids.filter(k=>k!=null));return n;};

document.head.append(el('style',{id:'admin-delete-user-v936',textContent:`
.delete-user-button{background:#b42318!important;color:#fff!important;border:1px solid #b42318!important}
#deleteUserDialog{box-sizing:border-box;width:min(94vw,520px);max-height:90vh;overflow:auto;padding:20px;border:1px solid var(--border,#d5e0ec);border-radius:16px;background:var(--surface,#fff);color:var(--ink,#172b43)}
#deleteUserDialog::backdrop{background:#10283d99}
#deleteUserDialog h2{margin:0 0 8px;font-size:1.25rem;color:inherit}
#deleteUserDialog h3{margin:16px 0 6px;font-size:1.05rem;color:inherit}
#deleteUserDialog p{margin:0 0 10px;line-height:1.45}
#deleteUserDialog li{margin:3px 0;line-height:1.45;overflow-wrap:anywhere}
#deleteUserDialog ul,#deleteUserDialog ol{margin:0 0 12px;padding-left:22px}
#deleteUserDialog .delete-user-who{font-weight:800;overflow-wrap:anywhere}
#deleteUserDialog .delete-user-warn{font-weight:700}
#deleteUserDialog .delete-user-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
#deleteUserDialog .delete-user-actions>*{box-sizing:border-box;min-height:44px;margin:0;padding:10px 16px;border-radius:10px;font:inherit;font-weight:700;cursor:pointer;text-decoration:none;word-break:keep-all;border:1px solid var(--border,#b9cde2);background:var(--tab,#eaf2fb);color:var(--ink,#172b43)}
#deleteUserDialog .delete-user-actions .delete-user-confirm{background:#b42318;border-color:#b42318;color:#fff}
#deleteUserDialog .delete-user-actions .delete-user-open{background:#1c68b5;border-color:#1c68b5;color:#fff}
#deleteUserDialog button:disabled{opacity:.6;cursor:default}
#inviteList .invite-row,#accessRequestHistory .invite-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid var(--border,#d5e0ec)}
#inviteList .invite-row p,#accessRequestHistory .invite-row p{margin:0;overflow-wrap:anywhere}
`}));

/* ---------- Verwijderen ---------- */
async function inBatches(refs){for(let i=0;i<refs.length;i+=400){const b=writeBatch(db());for(const r of refs.slice(i,i+400))b.delete(r);await b.commit();}}
const mondayKey=time=>{const d=new Date(time);d.setDate(d.getDate()-(d.getDay()+6)%7);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
// Weken en jaren kunnen niet worden opgevraagd, dus elke mogelijke week sinds de registratie (met een week marge).
function weeksSince(created){const keys=new Set();for(let time=(created||Date.now()-60*7*DAY)-7*DAY;time<=Date.now()+8*DAY;time+=DAY)keys.add(mondayKey(time));return [...keys];}

// Profiel zoeken op uid of, bij alleen een e-mailadres, op e-mail.
async function findProfile({uid,email}){
 if(uid){const s=await getDocFromServer(doc(db(),'users',uid));if(s.exists())return s;}
 if(!email)return null;
 return (await getDocsFromServer(query(collection(db(),'users'),where('email','==',email),limit(1)))).docs[0]||null;
}
async function deleteUser(target,profile){
 const uid=profile?.id||'',data=profile?.data()||{},emails=new Set([lower(target.email),lower(data.email)].filter(Boolean));
 if(!isOwner()||uid===me().uid||emails.has(OWNER))throw Error('permission-denied');
 const last=[];
 if(uid){
  // Eerst de toegang intrekken: een open app kan dan tijdens het wissen niets meer bijschrijven.
  await updateDoc(profile.ref,{status:'removed'});
  const [scores,messages,names]=await Promise.all([
   getDocsFromServer(collection(db(),'users',uid,'scores')),
   getDocsFromServer(query(collection(db(),'adminMessages'),where('uid','==',uid))),
   getDocsFromServer(query(collection(db(),'usernames'),where('uid','==',uid)))]);
  const sub=(...path)=>doc(db(),'users',uid,...path),refs=[...scores.docs,...messages.docs].map(d=>d.ref);
  refs.push(sub('activity','daily'),sub('activity','progress'),sub('levelTests','progress'),sub('prefs','app'));
  for(let y=USAGE_START;y<=new Date(Date.now()+DAY).getFullYear();y++)refs.push(sub('usage',String(y)));
  for(const w of weeksSince(data.createdAt?.toMillis?.()))refs.push(doc(db(),'weeklyRankings',w,'players',uid));
  await inBatches(refs);
  last.push(profile.ref,...names.docs.map(d=>d.ref));
 }
 // Als laatste en in één keer: lukt eerder iets niet, dan blijft de gebruiker in de lijst staan om het opnieuw te proberen.
 for(const e of emails)last.push(doc(db(),'invites',e),doc(db(),'accessRequests',e));
 await inBatches(last);
}

/* ---------- Venster ---------- */
let dialog=null,busy=false;
function getDialog(){
 if(dialog)return dialog;
 dialog=el('dialog',{id:'deleteUserDialog'});dialog.setAttribute('aria-labelledby','deleteUserTitle');
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 document.body.append(dialog);return dialog;
}
const list=(tag,items)=>el(tag,{},...items.map(x=>el('li',{textContent:x})));
const button=(text,onclick,className='')=>{const b=el('button',{type:'button',textContent:text,className});b.addEventListener('click',onclick);return b;};
function showDone(email){
 const copy=button(t('copy'),async()=>{try{await navigator.clipboard.writeText(email);copy.textContent=t('copied');}catch(e){copy.textContent=email;}});
 const close=button(t('close'),()=>dialog.close());
 dialog.replaceChildren(el('h2',{id:'deleteUserTitle',textContent:t('title')}),el('p',{className:'delete-user-who',textContent:'✔ '+t('done',{e:email})}),
  el('h3',{textContent:t('next')}),list('ol',L[lang()].steps.map(s=>s.replace('{e}',email))),el('p',{textContent:t('why')}),
  el('div',{className:'delete-user-actions'},el('a',{className:'delete-user-open',href:CONSOLE_URL,target:'_blank',rel:'noopener',textContent:t('open')}),copy,close));
 close.focus();
}
async function openDelete(target){
 if(!isOwner()||busy)return;
 const dlg=getDialog(),message=el('p',{className:'delete-user-warn'}),title=()=>el('h2',{id:'deleteUserTitle',textContent:t('title')});
 message.setAttribute('role','status');
 let profile=null;
 const cancel=button(t('cancel'),()=>dlg.close());
 dlg.replaceChildren(title(),el('p',{className:'delete-user-who',textContent:target.email}),message,el('div',{className:'delete-user-actions'},cancel));
 dlg.showModal();
 try{profile=await findProfile(target);}catch(e){message.textContent=t('failed',{x:e.code||e.message});return;}
 if(!dlg.open)return;
 const name=profile?.data().username;
 const go=button(t('confirm'),async()=>{
  busy=true;go.disabled=cancel.disabled=true;message.textContent=t('busy');
  try{await deleteUser(target,profile);showDone(target.email);document.dispatchEvent(new CustomEvent('spaans-user-deleted'));}
  catch(e){console.warn('Gebruiker verwijderen mislukt:',e);message.textContent=t('failed',{x:e.code||e.message});go.disabled=cancel.disabled=false;}
  finally{busy=false;}
 },'delete-user-confirm');
 message.textContent=t('warn');
 dlg.replaceChildren(title(),el('p',{className:'delete-user-who',textContent:target.email+(name?' ('+name+')':'')}),el('p',{textContent:t('intro')}),
  list('ul',L[lang()][profile?'items':'itemsNoProfile']),profile?el('p',{textContent:t('keep')}):null,message,el('div',{className:'delete-user-actions'},cancel,go));
 cancel.focus();
}
// target: {uid?,email}. Voor de beheerder zelf komt er geen knop.
export function deleteUserButton(target){
 const email=lower(target.email);
 if(email===OWNER||target.uid&&target.uid===me()?.uid)return null;
 const b=button(t('button'),()=>void openDelete({uid:target.uid,email}),'delete-user-button');b.dataset.deleteUserButton='';
 return b;
}

/* ---------- Eerdere aanvragen van mensen zonder profiel of uitnodiging ---------- */
let history=null,historyError='';
function renderHistory(){
 const box=document.getElementById('accessRequestHistory');if(!box)return;
 box.replaceChildren(el('h3',{textContent:t('requests')}));
 if(historyError){box.append(el('p',{textContent:t('loadFailed')+historyError}));return;}
 if(!history)return;
 if(!history.length)box.append(el('p',{textContent:t('none')}));
 for(const r of history)box.append(el('div',{className:'invite-row'},el('p',{textContent:r.email+' | '+(L[lang()][r.status]||r.status)}),deleteUserButton(r)));
}
// known: e-mailadressen (kleine letters) die al in de lijst Gebruikers of Uitnodigingen staan.
export async function refreshRequestHistory(known){
 try{
  const snap=await getDocsFromServer(query(collection(db(),'accessRequests'),where('status','in',['approved','rejected'])));
  history=snap.docs.map(d=>({email:d.id,uid:d.data().uid,status:d.data().status})).filter(r=>!known.has(r.email)).sort((a,b)=>a.email.localeCompare(b.email));historyError='';
 }catch(e){historyError=e.code||e.message;}
 renderHistory();
}
function relabel(){document.querySelectorAll('[data-delete-user-button]').forEach(b=>{b.textContent=t('button');});if(history||historyError)renderHistory();}
window.addEventListener('spanishLanguageChanged',relabel);
