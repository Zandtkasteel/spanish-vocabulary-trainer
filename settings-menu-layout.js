/* Spaanse A1 v8.29: Settings menu reorganization. Moves existing DOM nodes, preserving IDs/listeners. */
(()=>{
'use strict';
const settings=document.getElementById('settingsDialog');
if(!settings)return;
const list=settings.querySelector('.settings-items.modern-settings');
const account=document.getElementById('settingsCategory2');
const maintenance=document.getElementById('settingsCategory4');
const username=document.getElementById('usernameSettings');
const admin=document.getElementById('adminBtn');
if(!list||!account||!maintenance||!username||!admin)return;
if(document.getElementById('settingsAdminTopLevel'))return;
const maintenanceBody=maintenance.querySelector('.settings-category-body');
if(!maintenanceBody)return;
// Keep the original username details and all its event handlers.
maintenanceBody.prepend(username);
const about=document.getElementById('aboutBtn'),logout=document.getElementById('logout');if(about&&logout&&logout.parentElement){logout.parentElement.insertBefore(about,logout.nextSibling);about.classList.add('settings-about-standalone');}
// New independent top-level admin category. The original admin button is moved, not recreated.
const adminCategory=document.createElement('div');
adminCategory.id='settingsAdminTopLevel';
adminCategory.className='settings-admin-flat';
const summary=document.createElement('button');summary.type='button';summary.className='settings-admin-direct';summary.textContent='🔐 Admin';summary.addEventListener('click',()=>{if(!admin.hidden)admin.click();});
const adminBody=document.createElement('div');adminBody.className='settings-category-body';
adminBody.append(admin);adminCategory.append(summary,adminBody);
list.append(adminCategory);
// v9.04: Uitloggen helemaal onderaan het Instellingen-menu (los van Onderhoud en informatie).
const logoutBtn=document.getElementById('logout');
function keepLogoutLast(){if(logoutBtn&&list.lastElementChild!==logoutBtn)list.append(logoutBtn);}
keepLogoutLast();
new MutationObserver(keepLogoutLast).observe(list,{childList:true});
// Admin is visible only when the existing app has authorized and unhidden adminBtn.
function updateAdmin(){adminCategory.hidden=admin.hidden;}
new MutationObserver(updateAdmin).observe(admin,{attributes:true,attributeFilter:['hidden','style','class']});
updateAdmin();
// Contact is inserted by admin-messages.js asynchronously. Move its existing node once available.
function moveContact(){const contact=document.getElementById('messageContactOpen');if(!contact)return false;
 contact.classList.add('settings-contact-top-level');
 list.insertBefore(contact,adminCategory);
 if(typeof updateLanguage==='function')updateLanguage();
 return true;}
if(!moveContact()){
 const observer=new MutationObserver(()=>{if(moveContact())observer.disconnect();});
 observer.observe(settings,{childList:true,subtree:true});
}
// Remove the now-empty Account and administration category.
account.remove();
const languageLabels={nl:{admin:'🔐 Admin',contact:'✉ Contact met beheerder'},en:{admin:'🔐 Admin',contact:'✉ Contact administrator'},es:{admin:'🔐 Administración',contact:'✉ Contactar con administración'}};
function updateLanguage(){const lang=localStorage.getItem('spaans-a1-ui-language')||'nl';const labels=languageLabels[lang]||languageLabels.nl;summary.textContent=labels.admin;const contact=document.getElementById('messageContactOpen');if(contact)contact.textContent=labels.contact;}
window.addEventListener('spanishLanguageChanged',updateLanguage);
const langSelect=document.getElementById('uiLanguageChoice');langSelect?.addEventListener('change',()=>setTimeout(updateLanguage,0));
updateLanguage();
const style=document.createElement('style');style.id='settings-menu-layout-v829';
style.textContent=`
#settingsDialog .settings-contact-top-level{display:block!important;box-sizing:border-box!important;width:100%!important;min-height:64px!important;margin:16px 0!important;padding:14px 22px!important;text-align:left!important;border:1px solid #c5d7e9!important;border-radius:15px!important;background:#eaf2fb!important;color:#163e65!important;font-size:1rem!important;font-weight:750!important;box-shadow:0 3px 8px #163e6512!important}
#settingsDialog .settings-contact-top-level:hover{background:#dceafb!important}
#settingsDialog .settings-contact-top-level:focus-visible{outline:3px solid #f2be49!important;outline-offset:2px!important}
#settingsDialog #settingsAdminTopLevel{width:100%!important;box-sizing:border-box!important;margin:16px 0 0!important;padding:0!important;background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important}
#settingsDialog #settingsAdminTopLevel>.settings-category-body{display:none!important;padding:0!important;margin:0!important;border:0!important;background:transparent!important}
#settingsDialog #settingsAdminTopLevel #adminBtn{display:none!important}#settingsDialog #settingsAdminTopLevel .settings-admin-direct{display:block!important;width:100%!important;min-height:64px!important;text-align:left!important;padding:14px 22px!important;border:1px solid #c5d7e9!important;border-radius:15px!important;background:#eaf2fb!important;color:#17446c!important;font-weight:750!important;cursor:pointer!important}#settingsDialog #settingsAdminTopLevel .settings-admin-direct:hover{background:#cfe4f8!important}#settingsDialog #settingsAdminTopLevel .settings-admin-direct:focus-visible{outline:3px solid #f2be49!important;outline-offset:2px!important}
#settingsDialog #settingsAdminTopLevel #adminBtn[hidden],#settingsDialog #settingsAdminTopLevel[hidden]{display:none!important}
#settingsDialog #settingsCategory4 #usernameSettings{margin:10px 0 14px!important;width:100%!important;box-sizing:border-box!important}
:root[data-theme="dark"] #settingsDialog .settings-contact-top-level{background:#213b55!important;color:#f3f8ff!important;border-color:#476781!important}

/* v8.56: uniforme hoofdknoppen in Instellingen */
#settingsDialog .modern-settings>.settings-category>summary,
#settingsDialog .settings-contact-top-level,
#settingsDialog #settingsAdminTopLevel .settings-admin-direct{
 box-sizing:border-box!important;width:100%!important;max-width:100%!important;
 height:52px!important;min-height:52px!important;max-height:52px!important;
 margin-left:0!important;margin-right:0!important;
 border-radius:12px!important;display:flex!important;align-items:center!important;
 justify-content:flex-start!important;text-align:left!important;
}
#settingsDialog .modern-settings>.settings-category>summary{padding-top:8px!important;padding-bottom:8px!important;}
#settingsDialog .settings-contact-top-level,
#settingsDialog #settingsAdminTopLevel .settings-admin-direct{padding:8px 16px!important;}
#settingsDialog #settingsAdminTopLevel{margin-top:10px!important;margin-bottom:10px!important;}
#settingsDialog .modern-settings>#logout{margin-top:14px!important}
`;document.head.append(style);
})();
