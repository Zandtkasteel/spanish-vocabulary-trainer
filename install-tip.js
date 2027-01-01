// v9.13: tip voor nieuwe bezoekers in de browser (niet ingelogd, nog geen account op dit apparaat):
// de app kan geïnstalleerd worden. Verborgen in de geïnstalleerde app, na "Niet nu" (deze sessie)
// en zodra iemand op dit apparaat ooit succesvol heeft ingelogd (localStorage spaans-has-account).
(()=>{'use strict';
const tip=document.getElementById('installTip');if(!tip)return;
const installed=()=>window.navigator.standalone===true||['standalone','fullscreen','minimal-ui','window-controls-overlay'].some(m=>window.matchMedia&&matchMedia('(display-mode: '+m+')').matches);
const flag=(store,key)=>{try{return store.getItem(key)==='1';}catch(e){return false;}};
let state=window.spaansAuthState||'unknown';
const update=()=>{tip.hidden=!(state==='out'||state==='pending')||installed()||flag(localStorage,'spaans-has-account')||flag(sessionStorage,'spaans-install-tip-dismissed');};
document.addEventListener('spaans-auth',e=>{state=e.detail;update();});
window.addEventListener('appinstalled',update);
document.getElementById('installTipBtn')?.addEventListener('click',()=>{const b=document.getElementById('settingsInstallBtn');if(b)b.click();});
document.getElementById('installTipClose')?.addEventListener('click',()=>{try{sessionStorage.setItem('spaans-install-tip-dismissed','1');}catch(e){}update();});
update();
})();

// v9.43: uitleg App installeren (#installHelpBody) per apparaat en taal. iPhone/iPad kennen geen
// installatievenster (beforeinstallprompt), dus daar tonen we alleen de stappen van Apple.
(()=>{'use strict';
const box=document.getElementById('installHelpBody');if(!box)return;
const ua=navigator.userAgent||'';
const ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
// Andere browsers en browsers binnen apps op iOS: geen gewone Safari.
const otherIos=ios&&(/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|GSA\/|FBAN|FBAV|Instagram|Line\//.test(ua)||!/Safari\//.test(ua));
const url=location.origin+location.pathname.replace(/[^/]*$/,'');
const icon='<svg class="install-share-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4M8 10H5v11h14V10h-3"/></svg>';
const link='<span class="install-help-url">'+url.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';')+'</span>';
const T={
 nl:{iosIntro:'Op een iPhone of iPad zet je de app zelf op je beginscherm. Dat duurt maar even:',
  other:'Je gebruikt nu niet Safari. Open de app eerst in Safari; daar werkt het zeker:',
  safari:'Kwam je hier via een link in WhatsApp of Gmail? Open de app dan eerst in Safari:',
  steps:['Tik in Safari op de deelknop '+icon+'. Zie je die niet? Tik dan op de knop naast het adres en kies <strong>Deel</strong>.','Scrol omlaag en tik op <strong>Zet op beginscherm</strong>.','Laat <strong>Open als webapp</strong> aan staan, als je die keuze ziet.','Tik op <strong>Voeg toe</strong>. De app staat nu op je beginscherm als <strong>Spaans A1-A2</strong>.'],
  missing:'Staat <strong>Zet op beginscherm</strong> niet in de lijst? Scrol helemaal omlaag, tik op <strong>Wijzig taken</strong> en voeg het toe.',
  intro:'Je kunt de Spaanse woordentrainer op je telefoon, tablet of computer installeren. Gebruik de stappen hieronder.',
  list:[['🤖 Android','Open Chrome, tik op het menu ⋮ en kies <strong>App installeren</strong> of <strong>Toevoegen aan startscherm</strong>.'],['🍎 iPhone / iPad','Open Safari, tik op de deelknop '+icon+' en kies <strong>Zet op beginscherm</strong>.'],['💻 Computer','Kies in het menu van Chrome of Edge <strong>App installeren</strong>, als die keuze er staat.']],
  foot:'Niet elke browser kan apps installeren. Lukt het niet, gebruik dan Chrome of Edge.'},
 en:{iosIntro:'On an iPhone or iPad you add the app to your home screen yourself. It only takes a moment:',
  other:'You are not using Safari right now. Open the app in Safari first; it is sure to work there:',
  safari:'Did you get here from a link in WhatsApp or Gmail? Then open the app in Safari first:',
  steps:['In Safari, tap the Share button '+icon+'. Can\'t see it? Tap the button next to the address and choose <strong>Share</strong>.','Scroll down and tap <strong>Add to Home Screen</strong>.','Leave <strong>Open as Web App</strong> on, if you see that option.','Tap <strong>Add</strong>. The app is now on your home screen as <strong>Spaans A1-A2</strong>.'],
  missing:'Is <strong>Add to Home Screen</strong> not in the list? Scroll all the way down, tap <strong>Edit Actions</strong> and add it.',
  intro:'You can install the Spanish vocabulary trainer on your phone, tablet or computer. Use the steps below.',
  list:[['🤖 Android','Open Chrome, tap the ⋮ menu and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.'],['🍎 iPhone / iPad','Open Safari, tap the Share button '+icon+' and choose <strong>Add to Home Screen</strong>.'],['💻 Computer','Choose <strong>Install app</strong> in the Chrome or Edge menu, if it is available.']],
  foot:'Not every browser can install apps. If it does not work, use Chrome or Edge.'},
 es:{iosIntro:'En un iPhone o iPad añades tú la app a la pantalla de inicio. Es solo un momento:',
  other:'Ahora no estás usando Safari. Abre primero la app en Safari; allí funciona seguro:',
  safari:'¿Has llegado desde un enlace de WhatsApp o Gmail? Abre primero la app en Safari:',
  steps:['En Safari, toca el botón Compartir '+icon+'. ¿No lo ves? Toca el botón junto a la dirección y elige <strong>Compartir</strong>.','Desplázate hacia abajo y toca <strong>Añadir a pantalla de inicio</strong>.','Deja activado <strong>Abrir como app web</strong>, si ves esa opción.','Toca <strong>Añadir</strong>. La app ya está en tu pantalla de inicio como <strong>Spaans A1-A2</strong>.'],
  missing:'¿No aparece <strong>Añadir a pantalla de inicio</strong> en la lista? Baja hasta el final, toca <strong>Editar acciones</strong> y añádelo.',
  intro:'Puedes instalar el entrenador de vocabulario español en tu móvil, tableta u ordenador. Sigue estos pasos.',
  list:[['🤖 Android','Abre Chrome, toca el menú ⋮ y elige <strong>Instalar app</strong> o <strong>Añadir a pantalla de inicio</strong>.'],['🍎 iPhone / iPad','Abre Safari, toca el botón Compartir '+icon+' y elige <strong>Añadir a pantalla de inicio</strong>.'],['💻 Ordenador','Elige <strong>Instalar app</strong> en el menú de Chrome o Edge, si está disponible.']],
  foot:'No todos los navegadores pueden instalar apps. Si no funciona, usa Chrome o Edge.'}
};
const li=a=>a.map(x=>'<li>'+x+'</li>').join('');
const render=()=>{let l='nl';try{l=localStorage.getItem('spaans-a1-ui-language')||'nl';}catch(e){}
 const t=T[l]||T.nl;
 const note='<p class="install-help-note'+(otherIos?' warn':'')+'">'+(otherIos?t.other:t.safari)+'<br>'+link+'</p>';
 box.innerHTML=ios?(otherIos?note:'')+'<p>'+t.iosIntro+'</p><ol>'+li(t.steps)+'</ol><p>'+t.missing+'</p>'+(otherIos?'':note)
  :'<p>'+t.intro+'</p>'+t.list.map(d=>'<section class="install-device"><h3>'+d[0]+'</h3><p>'+d[1]+'</p></section>').join('')+'<p>'+t.foot+'</p>';};
window.addEventListener('spanishLanguageChanged',render);
render();
})();
