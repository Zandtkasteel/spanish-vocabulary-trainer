// v9.43: teksten voor Deel de app en de uitnodiging in Beheer, in de taal van de app.
(()=>{'use strict';
const LANG_KEY='spaans-a1-ui-language';
const lang=()=>{let l='nl';try{l=localStorage.getItem(LANG_KEY)||'nl';}catch(e){}return ['nl','en','es'].includes(l)?l:'nl';};
const appUrl=()=>location.origin+location.pathname.replace(/[^/]*$/,'');
const TEXT={
 nl:{subject:'Uitnodiging Spaanse Woordentrainer A1/A2',
  intro:(url,email)=>`¡Hola! Je bent uitgenodigd voor de Spaanse Woordentrainer A1/A2 van Frank van der Zandt.\n\nOpen ${url} en log in met ${email}. Kies categorieën en het aantal vragen. Oefen met vier Spaanse antwoorden, uitspraak en persoonlijke statistieken.`,
  install:'📲 APP INSTALLEREN - kies je toestel\n\n=== IPHONE / IPAD ===\n1. Open de link in Safari.\n2. Tik op de deelknop (vierkant met pijl). Niet te zien? Tik op de knop naast het adres en kies "Deel".\n3. Tik op "Zet op beginscherm".\n4. Tik op "Voeg toe".\n\n=== ANDROID ===\n1. Open de link in Chrome.\n2. Tik op het menu (⋮).\n3. Tik op "App installeren".',
  end:'¡Mucho éxito aprendiendo español!\nVragen: zandtkasteel@gmail.com',
  share:'Oefen Spaans met deze app!\n\n📲 iPhone/iPad: open de link in Safari, tik op de deelknop en kies "Zet op beginscherm".\n\n📲 Android: open de link in Chrome, tik op het menu (⋮) en kies "App installeren".\n\n'},
 en:{subject:'Invitation Spanish Vocabulary Trainer A1/A2',
  intro:(url,email)=>`¡Hola! You are invited to the Spanish Vocabulary Trainer A1/A2 by Frank van der Zandt.\n\nOpen ${url} and sign in with ${email}. Choose categories and the number of questions. Practise with four Spanish answers, pronunciation and personal statistics.`,
  install:'📲 INSTALL THE APP - choose your device\n\n=== IPHONE / IPAD ===\n1. Open the link in Safari.\n2. Tap the Share button (square with arrow). Can\'t see it? Tap the button next to the address and choose "Share".\n3. Tap "Add to Home Screen".\n4. Tap "Add".\n\n=== ANDROID ===\n1. Open the link in Chrome.\n2. Tap the menu (⋮).\n3. Tap "Install app".',
  end:'¡Mucho éxito aprendiendo español!\nQuestions: zandtkasteel@gmail.com',
  share:'Practise Spanish with this app!\n\n📲 iPhone/iPad: open the link in Safari, tap the Share button and choose "Add to Home Screen".\n\n📲 Android: open the link in Chrome, tap the menu (⋮) and choose "Install app".\n\n'},
 es:{subject:'Invitación al Entrenador de vocabulario español A1/A2',
  intro:(url,email)=>`¡Hola! Tienes una invitación para el Entrenador de vocabulario español A1/A2 de Frank van der Zandt.\n\nAbre ${url} e inicia sesión con ${email}. Elige las categorías y el número de preguntas. Practica con cuatro respuestas en español, pronunciación y estadísticas personales.`,
  install:'📲 INSTALAR LA APP - elige tu dispositivo\n\n=== IPHONE / IPAD ===\n1. Abre el enlace en Safari.\n2. Toca el botón Compartir (cuadrado con flecha). ¿No lo ves? Toca el botón junto a la dirección y elige "Compartir".\n3. Toca "Añadir a pantalla de inicio".\n4. Toca "Añadir".\n\n=== ANDROID ===\n1. Abre el enlace en Chrome.\n2. Toca el menú (⋮).\n3. Toca "Instalar app".',
  end:'¡Mucho éxito aprendiendo español!\nPreguntas: zandtkasteel@gmail.com',
  share:'¡Practica español con esta app!\n\n📲 iPhone/iPad: abre el enlace en Safari, toca el botón Compartir y elige "Añadir a pantalla de inicio".\n\n📲 Android: abre el enlace en Chrome, toca el menú (⋮) y elige "Instalar app".\n\n'}
};
const shareText=()=>TEXT[lang()].share;
window.spaansInvitation=email=>{const t=TEXT[lang()];return {subject:t.subject,text:[t.intro(appUrl(),email),t.install,t.end].join('\n\n')};};
const install=document.getElementById('pwaInstall'),share=document.getElementById('pwaShare'),msg=document.getElementById('pwaMessage');let prompt=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;install.hidden=false;});window.addEventListener('appinstalled',()=>{install.hidden=true;msg.textContent='App is geïnstalleerd.';prompt=null;});install.addEventListener('click',async()=>{if(!prompt){msg.textContent='Open Chrome-menu (⋮) en kies App installeren.';return;}const p=prompt;prompt=null;await p.prompt();await p.userChoice;install.hidden=true;});const shareApp=async()=>{const url=location.origin+location.pathname.replace(/[^/]*$/,'');if(!/^https:\/\//.test(url)){msg.textContent='Publiceer de app eerst via HTTPS om een werkende link te delen.';return;}const data={title:'Spaans oefenen A1/A2',text:shareText(),url};try{if(navigator.share){await navigator.share(data);return;}}catch(e){if(e.name==='AbortError')return;}const whatsapp='https://wa.me/?text='+encodeURIComponent(data.text+' '+url);window.open(whatsapp,'_blank','noopener,noreferrer');};window.spaansShareApp=shareApp;share.addEventListener('click',shareApp);if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('Serviceworker:',e));})();
