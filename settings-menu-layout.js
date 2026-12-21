/* Spaanse A1/A2 v9.20: Instellingen-menu voor gebruikers.
   Groepen: Mijn account, Oefenen, Weergave, Hulp en contact, Overig; daaronder Uitloggen en (alleen beheerder) Beheer.
   Bestaande elementen en id's blijven behouden, zodat de bestaande opslag in app.js (localStorage + Firestore-prefs)
   ongewijzigd werkt. Keuzeknoppen sturen de bestaande velden aan; er zijn geen Bevestigen-knoppen meer. */
(()=>{
'use strict';
const settings=document.getElementById('settingsDialog');
if(!settings)return;
const list=settings.querySelector('.settings-items.modern-settings');
const admin=document.getElementById('adminBtn');
if(!list||!admin||document.getElementById('settingsAdminTopLevel'))return;
const $=id=>document.getElementById(id);
const lang=()=>{const l=localStorage.getItem('spaans-a1-ui-language')||'nl';return ['nl','en','es'].includes(l)?l:'nl';};
const T={
 nl:{admin:'🔐 Beheer',contact:'✉ Contact met beheerder',google:'Ingelogd met Google',mail:'Ingelogd met e-mail',saved:'✓ Opgeslagen'},
 en:{admin:'🔐 Administration',contact:'✉ Contact administrator',google:'Signed in with Google',mail:'Signed in with email',saved:'✓ Saved'},
 es:{admin:'🔐 Administración',contact:'✉ Contactar con administración',google:'Sesión iniciada con Google',mail:'Sesión iniciada con correo',saved:'✓ Guardado'}
};

// ---------- Beheer (alleen zichtbaar als app.js adminBtn zichtbaar maakt) ----------
const adminCategory=document.createElement('div');
adminCategory.id='settingsAdminTopLevel';
adminCategory.className='settings-admin-flat';
const summary=document.createElement('button');summary.type='button';summary.className='settings-admin-direct';
summary.addEventListener('click',()=>{if(!admin.hidden)admin.click();});
const adminBody=document.createElement('div');adminBody.className='settings-category-body';
adminBody.append(admin);adminCategory.append(summary,adminBody);
list.append(adminCategory);
function updateAdmin(){adminCategory.hidden=admin.hidden;}
new MutationObserver(updateAdmin).observe(admin,{attributes:true,attributeFilter:['hidden','style','class']});
updateAdmin();

// Beheer en daarna niets meer: Uitloggen direct boven Beheer, melding "Opgeslagen" helemaal onderaan.
const logoutBtn=$('logout'),toast=$('settingsSavedToast');
function keepOrder(){
 if(logoutBtn&&logoutBtn.nextElementSibling!==adminCategory)list.insertBefore(logoutBtn,adminCategory);
 if(toast&&list.lastElementChild!==toast)list.append(toast);
}
keepOrder();
new MutationObserver(keepOrder).observe(list,{childList:true});

// ---------- Contact met beheerder (wordt door admin-messages.js aangemaakt) ----------
const helpCard=$('settingsCardHelp');
function moveContact(){const contact=$('messageContactOpen');if(!contact||!helpCard)return false;
 contact.classList.add('settings-row-button');contact.classList.remove('settings-contact-top-level');
 const about=$('aboutBtn');if(contact.parentElement!==helpCard||contact.nextElementSibling!==$('settingsShareBtn'))helpCard.insertBefore(contact,$('settingsShareBtn')||about||null);
 updateLanguage();return true;}
if(!moveContact()){
 const observer=new MutationObserver(()=>{if(moveContact())observer.disconnect();});
 observer.observe(settings,{childList:true,subtree:true});
}

// ---------- Mijn account: naam en inlogmethode ----------
function updateAccount(){
 const row=$('settingsAccountRow'),label=($('account')?.textContent||'').trim();
 const m=label.match(/^(Google|E-mail|Ingelogd):\s*(.*)$/);
 if(!row)return;
 row.hidden=!m;if(!m)return;
 const t=T[lang()],email=m[2]||'',name=($('settingsUsername')?.value||'').trim();
 $('settingsAccountName').textContent=name||email;
 $('settingsAccountMethod').textContent=(m[1]==='Google'?t.google:t.mail)+(name&&email?' · '+email:'');
 $('settingsAccountAvatar').textContent=((name||email).trim()[0]||'?').toUpperCase();
}
const accountLabel=$('account');
if(accountLabel)new MutationObserver(updateAccount).observe(accountLabel,{childList:true,subtree:true,characterData:true});
window.addEventListener('spanishUsernameUpdated',()=>setTimeout(updateAccount,0));

// ---------- Melding "✓ Opgeslagen" ----------
let toastTimer=0;
function showSaved(){if(!toast)return;toast.textContent=T[lang()].saved;toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.hidden=true;},1800);}

// ---------- Aantal vragen: keuzeknoppen + eigen getal ----------
const limit=$('limit');
function syncLimitChips(){settings.querySelectorAll('[data-chip-target="limit"] .settings-chip').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===String(limit.value))));}
if(limit){
 settings.querySelectorAll('[data-chip-target="limit"] .settings-chip').forEach(b=>b.addEventListener('click',()=>{limit.value=b.dataset.value;limit.dispatchEvent(new Event('confirmed-setting',{bubbles:true}));syncLimitChips();showSaved();}));
 limit.addEventListener('change',()=>{limit.dispatchEvent(new Event('confirmed-setting',{bubbles:true}));syncLimitChips();showSaved();});
 limit.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();limit.blur();}});
}

// ---------- Automatisch doorgaan: Nooit / 1 / 2 / 3 / 5 seconden ----------
const never=$('disableAutoAdvance'),timed=$('enableTimedAdvance'),delay=$('autoAdvanceSeconds');
function advanceValue(){return never?.checked||Number(delay?.value)<=0?'never':String(Number(delay?.value));}
function syncAdvanceChips(){const v=advanceValue();settings.querySelectorAll('[data-chip-target="advance"] .settings-chip').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===v)));}
if(never&&timed&&delay){
 settings.querySelectorAll('[data-chip-target="advance"] .settings-chip').forEach(b=>b.addEventListener('click',()=>{
  if(b.dataset.value==='never'){never.checked=true;never.dispatchEvent(new Event('change',{bubbles:true}));}
  else{delay.disabled=false;delay.value=b.dataset.value;timed.checked=true;timed.dispatchEvent(new Event('change',{bubbles:true}));delay.dispatchEvent(new Event('change',{bubbles:true}));}
  syncAdvanceChips();showSaved();
 }));
}

// ---------- Leerniveau: direct opslaan bij keuze ----------
settings.querySelectorAll('input[name="learningLevelChoice"]').forEach(r=>r.addEventListener('change',()=>{if(!r.checked)return;r.dispatchEvent(new Event('confirmed-setting',{bubbles:true}));const d=$('learningLevelDetails');if(d)d.open=false;showSaved();}));

// ---------- Overige directe instellingen: melding tonen ----------
settings.querySelectorAll('input[name="themeRadio"]').forEach(r=>r.addEventListener('change',showSaved));
$('speak')?.addEventListener('change',showSaved);
settings.querySelectorAll('.language-flag-button').forEach(b=>b.addEventListener('click',()=>setTimeout(()=>{updateLanguage();showSaved();},0)));
settings.addEventListener('change',e=>{if(e.target?.id==='weeklyOptin')showSaved();});

// ---------- Deel de app (zelfde functie als in Beheer) ----------
$('settingsShareBtn')?.addEventListener('click',()=>{if(typeof window.spaansShareApp==='function')window.spaansShareApp();else $('pwaShare')?.click();});

// ---------- Taal van eigen labels ----------
// Aantal openstaande adminberichten (admin-messages.js zet data-unread op #messageAdminOpen) als badge op Beheer.
let accessRequestCount=0;/* v9.22: openstaande toegangsaanvragen (access-requests.js, event spaans-access-requests) als tweede badge. */
document.addEventListener('spaans-access-requests',e=>{accessRequestCount=Number(e.detail?.count||0);updateAdminBadge();});
function updateAdminBadge(){const n=Number($('messageAdminOpen')?.dataset.unread||0);summary.replaceChildren(document.createTextNode(T[lang()].admin));if(n>0){const b=document.createElement('span');b.className='settings-admin-badge';b.textContent=n+' '+({nl:'nieuw',en:'new',es:'nuevo'}[lang()]);summary.append(b);}if(accessRequestCount>0){const b=document.createElement('span');b.className='settings-admin-badge';b.textContent='🙋 '+accessRequestCount;b.title={nl:'Toegangsaanvragen',en:'Access requests',es:'Solicitudes de acceso'}[lang()];summary.append(b);}}
function watchAdminInbox(){const box=$('messageAdminOpen');if(!box)return false;new MutationObserver(updateAdminBadge).observe(box,{attributes:true,attributeFilter:['data-unread']});updateAdminBadge();return true;}
if(!watchAdminInbox()){const o=new MutationObserver(()=>{if(watchAdminInbox())o.disconnect();});o.observe(document.body,{childList:true,subtree:true});}
function updateLanguage(){const t=T[lang()];updateAdminBadge();const contact=$('messageContactOpen');if(contact)contact.textContent=t.contact;updateAccount();}
window.addEventListener('spanishLanguageChanged',updateLanguage);
$('uiLanguageChoice')?.addEventListener('change',()=>setTimeout(updateLanguage,0));

// Bij openen: alles actueel tonen (waarden kunnen intussen uit Firestore zijn geladen).
function refreshAll(){syncLimitChips();syncAdvanceChips();updateAccount();if(toast)toast.hidden=true;}
new MutationObserver(()=>{if(settings.open)refreshAll();}).observe(settings,{attributes:true,attributeFilter:['open']});
updateLanguage();refreshAll();
})();
