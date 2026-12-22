/* v9.29: Beheer > Gebruikers > Gebruik per gebruiker. Totalen per dag, week, maand en jaar uit users/{uid}/usage/{jaar}
   (geschreven door usage-tracker.js). Alleen de beheerder mag deze gegevens lezen; dat dwingt firestore.rules af. */
import {getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,collection,doc,getDoc,getDocs} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const auth=getAuth(getApp()),db=getFirestore(getApp()),OWNER='zandtkasteel@gmail.com';
const $=id=>document.getElementById(id);
const fold=$('adminUsage'),box=$('adminUsageResult'),statusEl=$('adminUsageStatus'),periods=$('adminUsagePeriods');
const LOCALE={nl:'nl-NL',en:'en-GB',es:'es-ES'};
const lang=()=>{const l=localStorage.getItem('spaans-a1-ui-language');return LOCALE[l]?l:'nl';};
const T={
 nl:{day:'Vandaag',week:'Deze week',month:'Deze maand',year:'Dit jaar',user:'Gebruiker',online:'Online',ex:'Oefeningen',q:'Vragen',total:'Totaal',h:'u',loading:'Gebruik laden…',failed:'Gebruik laden mislukt: ',none:'Geen actieve gebruikers.',updated:'Bijgewerkt om ',unknown:'Onbekende gebruiker'},
 en:{day:'Today',week:'This week',month:'This month',year:'This year',user:'User',online:'Online',ex:'Exercises',q:'Questions',total:'Total',h:'h',loading:'Loading usage…',failed:'Loading usage failed: ',none:'No active users.',updated:'Updated at ',unknown:'Unknown user'},
 es:{day:'Hoy',week:'Esta semana',month:'Este mes',year:'Este año',user:'Usuario',online:'En línea',ex:'Ejercicios',q:'Preguntas',total:'Total',h:'h',loading:'Cargando el uso…',failed:'Error al cargar el uso: ',none:'No hay usuarios activos.',updated:'Actualizado a las ',unknown:'Usuario desconocido'}
};
const t=k=>T[lang()][k];
let period='day',rows=null,loadedAt=null,busy=false,error='';
const isOwner=()=>auth.currentUser?.email?.toLowerCase()===OWNER;
const dayKey=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
// Kalenderperiodes; de week begint op maandag.
function range(p,now=new Date()){
 const y=now.getFullYear(),m=now.getMonth(),d=now.getDate();
 const from=p==='day'?new Date(y,m,d):p==='week'?new Date(y,m,d-(now.getDay()+6)%7):p==='month'?new Date(y,m,1):new Date(y,0,1);
 return {from,to:new Date(y,m,d)};
}
function sum(days,{from,to}){const a=dayKey(from),b=dayKey(to),r={s:0,e:0,q:0};for(const k in days)if(k>=a&&k<=b)for(const f in r)r[f]+=Number(days[k]?.[f])||0;return r;}
function duration(s){if(s>0&&s<60)return '<1 min';const m=Math.floor(s/60),h=Math.floor(m/60);return h?h+' '+t('h')+' '+String(m%60).padStart(2,'0')+' min':m+' min';}
function rangeLabel({from,to}){const f=new Intl.DateTimeFormat(LOCALE[lang()],{day:'numeric',month:'long',year:'numeric'});return dayKey(from)===dayKey(to)?f.format(from):f.format(from)+' – '+f.format(to);}
function cell(tag,text,scope){const el=document.createElement(tag);el.textContent=text;if(scope)el.scope=scope;return el;}

function render(){
 for(const b of periods.querySelectorAll('button')){b.textContent=t(b.dataset.period);b.setAttribute('aria-pressed',String(b.dataset.period===period));}
 box.replaceChildren();
 if(error){statusEl.textContent=t('failed')+error;return;}
 if(!rows){statusEl.textContent=busy?t('loading'):'';return;}
 if(!rows.length){statusEl.textContent=t('none');return;}
 const r=range(period),nf=new Intl.NumberFormat(LOCALE[lang()]),total={s:0,e:0,q:0};
 const data=rows.map(u=>({...u,sum:sum(u.days,r)})).sort((a,b)=>b.sum.s-a.sum.s||b.sum.e-a.sum.e||a.name.localeCompare(b.name));
 const table=document.createElement('table'),caption=cell('caption',rangeLabel(r)),head=document.createElement('thead'),body=document.createElement('tbody'),foot=document.createElement('tfoot');
 const hr=document.createElement('tr');for(const k of ['user','online','ex','q'])hr.append(cell('th',t(k),'col'));head.append(hr);
 for(const u of data){
  const tr=document.createElement('tr'),th=cell('th',u.name||t('unknown'),'row');
  if(u.email&&u.email!==u.name){const small=document.createElement('small');small.textContent=u.email;th.append(small);}
  tr.append(th,cell('td',duration(u.sum.s)),cell('td',nf.format(u.sum.e)),cell('td',nf.format(u.sum.q)));body.append(tr);
  for(const f in total)total[f]+=u.sum[f];
 }
 const fr=document.createElement('tr');fr.append(cell('th',t('total'),'row'),cell('td',duration(total.s)),cell('td',nf.format(total.e)),cell('td',nf.format(total.q)));foot.append(fr);
 table.append(caption,head,body,foot);box.append(table);
 statusEl.textContent=t('updated')+new Intl.DateTimeFormat(LOCALE[lang()],{timeStyle:'short'}).format(loadedAt);
}
async function load(){
 if(!isOwner()||busy)return;
 busy=true;error='';render();
 try{
  // Eén document per gebruiker per jaar; rond de jaarwisseling loopt de week over twee jaren.
  const now=new Date(),years=[...new Set([range('week',now).from.getFullYear(),now.getFullYear()])];
  const users=(await getDocs(collection(db,'users'))).docs.filter(d=>d.data().status==='active');
  const loaded=await Promise.all(users.map(async d=>{
   const u=d.data(),docs=await Promise.all(years.map(y=>getDoc(doc(db,'users',d.id,'usage',String(y)))));
   return {name:u.username||u.email||'',email:u.email||'',days:Object.assign({},...docs.map(s=>s.exists()?s.data().days||{}:{}))};
  }));
  if(!isOwner())return;
  rows=loaded;loadedAt=now;
 }catch(e){error=e.message;}finally{busy=false;render();}
}
if(fold&&box&&statusEl&&periods){
 periods.addEventListener('click',ev=>{const b=ev.target.closest('button[data-period]');if(!b)return;period=b.dataset.period;render();});
 $('adminUsageRefresh').addEventListener('click',()=>void load());
 fold.addEventListener('toggle',()=>{if(fold.open)void load();});
 const relabel=()=>setTimeout(render,0);
 window.addEventListener('spanishLanguageChanged',relabel);$('uiLanguageChoice')?.addEventListener('change',relabel);
 onAuthStateChanged(auth,()=>{if(!isOwner()){rows=null;error='';fold.open=false;}render();});
}
