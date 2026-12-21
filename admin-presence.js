import {initializeApp,getApps,getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,collection,getDocs,doc,updateDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {firebaseConfig} from './firebase-config.js';
const app=getApps().length?getApp():initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);

const OWNER='zandtkasteel@gmail.com',ACTIVE_MS=150000;
let user=null,heartbeatTimer=null,refreshTimer=null,busy=false;
const button=document.createElement('button');button.type='button';button.id='adminPresenceButton';button.hidden=true;button.textContent='👥 Gebruikers online';
const dialog=document.createElement('dialog');dialog.id='adminPresenceDialog';
const heading=document.createElement('h2');heading.textContent='👥 Gebruikersactiviteit';
const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Sluiten');close.onclick=()=>dialog.close();
const info=document.createElement('p');info.textContent='Online = activiteit in de afgelopen 2½ minuut. Bij een onderbroken verbinding kan dit afwijken.';
const filterLabel=document.createElement('label');filterLabel.textContent='Toon gebruikers: ';
const filter=document.createElement('select');filter.id='adminPresenceFilter';
for(const [value,text] of [['all','Alle gebruikers'],['online','Alleen online'],['offline','Alleen offline']]){const opt=document.createElement('option');opt.value=value;opt.textContent=text;filter.append(opt);}
filterLabel.append(filter);
let cachedRows=[];
const list=document.createElement('div');list.id='adminPresenceList';list.setAttribute('aria-live','polite');
dialog.append(close,heading,info,filterLabel,list);document.body.append(dialog);
const style=document.createElement('style');style.textContent=`#adminPresenceButton{border:1px solid #a9d5f5;border-radius:10px;padding:8px 12px;background:#e4f2ff;color:#163b5b;font-weight:700;cursor:pointer;margin:8px 0}#adminPresenceButton[hidden]{display:none!important}#adminPresenceDialog{max-width:min(94vw,650px);width:100%;max-height:85vh;overflow:auto;border:1px solid #aac8dd;border-radius:16px;padding:22px;background:#f8fbff;color:#163b5b}#adminPresenceDialog::backdrop{background:#10283d99}#adminPresenceDialog label{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:12px 0;font-weight:700}#adminPresenceFilter{padding:8px 10px;border:1px solid #8caec8;border-radius:8px;background:white;color:#163b5b}#adminPresenceDialog>button{float:right;padding:6px 12px}#adminPresenceList .presence-row{padding:12px;border-bottom:1px solid #b7cbdc;overflow-wrap:anywhere}#adminPresenceList strong{display:block}#adminPresenceList small{display:block;margin-top:4px}`;document.head.append(style);
function place(){const header=document.getElementById('headerBadges')||document.querySelector('main > header .row')||document.querySelector('main > header');if(header&&!button.isConnected)header.append(button);}
const fmt=t=>t?.toDate?.()?new Intl.DateTimeFormat('nl-NL',{dateStyle:'medium',timeStyle:'short'}).format(t.toDate()):'Nog niet geregistreerd';
async function heartbeat(){if(!user||document.visibilityState!=='visible'||!navigator.onLine)return;try{await updateDoc(doc(db,'users',user.uid),{lastSeen:serverTimestamp()});}catch(e){console.warn('Activiteitsregistratie mislukt:',e.message);}}
function drawRows(){list.replaceChildren();let visible=0;for(const u of cachedRows){const stamp=u.lastSeen?.toDate?.();const live=Boolean(u.status==='active'&&stamp&&Date.now()-stamp.getTime()<ACTIVE_MS&&Date.now()>=stamp.getTime()-30000);if(filter.value==='online'&&!live||filter.value==='offline'&&live)continue;visible++;const row=document.createElement('div');row.className='presence-row';const title=document.createElement('strong');title.textContent=(live?'🟢 Online · ':'⚪ Offline · ')+(u.username||u.email||'Onbekende gebruiker');const details=document.createElement('small');details.textContent=(u.email||'')+' · '+(live?'Laatst actief: ':'Laatst gezien: ')+fmt(u.lastSeen);row.append(title,details);list.append(row);}if(!visible){const empty=document.createElement('p');empty.textContent='Geen gebruikers in deze selectie.';list.append(empty);}const online=cachedRows.filter(u=>{const d=u.lastSeen?.toDate?.();return u.status==='active'&&d&&Date.now()-d.getTime()<ACTIVE_MS&&Date.now()>=d.getTime()-30000;}).length;button.textContent='👥 Gebruikers online ('+online+')';document.dispatchEvent(new CustomEvent('spaans-presence',{detail:{online,total:cachedRows.length}}));}
filter.addEventListener('change',drawRows);
async function refresh(){if(!user||user.email?.toLowerCase()!==OWNER||busy)return;busy=true;try{const snap=await getDocs(collection(db,'users'));cachedRows=snap.docs.map(d=>d.data()).sort((a,b)=>(b.lastSeen?.seconds||0)-(a.lastSeen?.seconds||0));drawRows();}catch(e){list.textContent='Gebruikers laden mislukt: '+e.message;}finally{busy=false;}}
// v9.21: beheerscherm vraagt bij openen actuele aantallen op.
window.spaansPresenceRefresh=()=>refresh();
button.onclick=()=>{if(!user||user.email?.toLowerCase()!==OWNER)return;dialog.showModal();void refresh();};
dialog.addEventListener('close',()=>{if(refreshTimer){clearInterval(refreshTimer);refreshTimer=null;}});
dialog.addEventListener('toggle',()=>{});
const oldOpen=button.onclick;button.onclick=()=>{oldOpen();if(dialog.open&&!refreshTimer)refreshTimer=setInterval(refresh,30000);};
onAuthStateChanged(auth,u=>{user=u;clearInterval(heartbeatTimer);heartbeatTimer=null;button.hidden=true;if(dialog.open)dialog.close();if(!u){cachedRows=[];list.replaceChildren();return;}place();heartbeatTimer=setInterval(heartbeat,60000);setTimeout(heartbeat,4000);if(u.email?.toLowerCase()===OWNER){button.hidden=false;void refresh();}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){void heartbeat();if(dialog.open)void refresh();}});
