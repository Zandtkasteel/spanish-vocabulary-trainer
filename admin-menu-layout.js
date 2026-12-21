/* Spaanse A1/A2 v9.21: Beheerscherm met overzichtstegels en vijf groepen.
   Tegels: nieuwe berichten (admin-messages.js, data-unread op #messageAdminOpen), nu online en gebruikers
   (admin-presence.js, event spaans-presence), laatste woordenimport (app.js, event spaans-last-import).
   Alle bestaande knoppen en id's blijven behouden; dit script koppelt alleen tegels en snelkoppelingen. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const dialog=$('adminDialog');
if(!dialog||!$('adminTileMessages'))return;
const lang=()=>{const l=localStorage.getItem('spaans-a1-ui-language')||'nl';return ['nl','en','es'].includes(l)?l:'nl';};
const LOCALE={nl:'nl-NL',en:'en-GB',es:'es-ES'};
const T={
 nl:{never:'nog niet',version:'App-versie'},
 en:{never:'not yet',version:'App version'},
 es:{never:'todavía no',version:'Versión de la app'}
};
let lastImport,counts=null;

function openGroup(id){const g=$(id);if(!g)return;g.open=true;requestAnimationFrame(()=>g.scrollIntoView({behavior:'smooth',block:'start'}));}

// Berichten
function updateMessages(){const box=$('messageAdminOpen');$('adminTileMessagesCount').textContent=box?String(Number(box.dataset.unread||0)):'–';}
function watchInbox(){const box=$('messageAdminOpen');if(!box)return false;new MutationObserver(updateMessages).observe(box,{attributes:true,attributeFilter:['data-unread']});updateMessages();return true;}
if(!watchInbox()){const o=new MutationObserver(()=>{if(watchInbox())o.disconnect();});o.observe(document.body,{childList:true,subtree:true});}
$('adminTileMessages').addEventListener('click',()=>{const box=$('messageAdminOpen');if(box)box.click();else openGroup('adminGroupMessages');});

// Online en gebruikers
function updatePresence(){$('adminTileOnlineCount').textContent=counts?String(counts.online):'–';$('adminTileUsersCount').textContent=counts?String(counts.total):'–';}
document.addEventListener('spaans-presence',e=>{counts=e.detail||null;updatePresence();});
const openOnline=()=>$('adminPresenceButton')?.click();
$('adminTileOnline').addEventListener('click',openOnline);
$('adminOnlineOpen')?.addEventListener('click',openOnline);
$('adminTileUsers').addEventListener('click',()=>openGroup('adminGroupUsers'));

// Laatste import
function updateImport(){const el=$('adminTileImportDate');if(lastImport===undefined){el.textContent='–';return;}
 if(!lastImport||!lastImport.at){el.textContent=T[lang()].never;return;}
 el.textContent=new Intl.DateTimeFormat(LOCALE[lang()],{day:'numeric',month:'short'}).format(lastImport.at);
 el.title=new Intl.DateTimeFormat(LOCALE[lang()],{dateStyle:'medium',timeStyle:'short'}).format(lastImport.at)+(Number.isInteger(lastImport.total)?' · '+lastImport.total:'');}
document.addEventListener('spaans-last-import',e=>{lastImport=e.detail||null;updateImport();});
$('adminTileImport').addEventListener('click',()=>openGroup('adminGroupContent'));

// Versie
function updateVersion(){const v=document.querySelector('meta[name="app-version"]')?.content||'';const line=$('adminVersionLine');if(line)line.textContent=T[lang()].version+' '+v;}

function refreshAll(){updateMessages();updatePresence();updateImport();updateVersion();}
new MutationObserver(()=>{if(dialog.open){refreshAll();if(typeof window.spaansPresenceRefresh==='function')window.spaansPresenceRefresh();}}).observe(dialog,{attributes:true,attributeFilter:['open']});
window.addEventListener('spanishLanguageChanged',refreshAll);
$('uiLanguageChoice')?.addEventListener('change',()=>setTimeout(refreshAll,0));
refreshAll();
})();
