import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFunctions,httpsCallable} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-functions.js';
import {firebaseConfig} from './firebase-config.js';
// v8.94: altijd Google-accountkeuze tonen, zodat wisselen van account na uitloggen kan
const googleProvider=()=>{const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});return p;};
const $=id=>document.getElementById(id),owner='zandtkasteel@gmail.com';
const status=text=>$('status').textContent=text;
if(firebaseConfig.apiKey==='REPLACE_ME')status('Vul eerst firebase-config.js in.');
else {
 const app=initializeApp(firebaseConfig),auth=getAuth(app),fn=getFunctions(app,'us-central1');
 const call=(name,data={})=>httpsCallable(fn,name)(data).then(x=>x.data);
 $('login').onclick=async()=>{try{await signInWithPopup(auth,googleProvider());}catch(e){status('Inloggen mislukt: '+e.message);}};
 $('logout').onclick=()=>signOut(auth);
 onAuthStateChanged(auth,async u=>{
  $('admin').hidden=true;
  if(!u){status('Niet ingelogd.');return;}
  if(u.email?.toLowerCase()!==owner||!u.emailVerified){status('Geen beheerdersrechten.');return;}
  try{await call('register');$('admin').hidden=false;status('Ingelogd als beheerder: '+u.email);await refresh();}catch(e){status('Geen toegang: '+e.message);}
 });
 async function refresh(){try{
  const data=await call('adminUsers');$('users').replaceChildren();$('invites').replaceChildren();
  for(const u of data.users){const row=document.createElement('div');row.className='user';
   const text=document.createElement('div');text.textContent=u.email+' | '+u.status+' | '+(u.lastSeen?'Laatst gezien: '+new Date(u.lastSeen).toLocaleString('nl-NL'):'Nog geen activiteit');row.append(text);
   if(u.role!=='admin')for(const [label,action] of [['Blokkeren','adminBan'],['Deblokkeren','adminUnban'],['Verwijderen','adminRemove']]){
    if((action==='adminBan'&&u.status!=='active')||(action==='adminUnban'&&u.status!=='banned')||(action==='adminRemove'&&u.status==='removed'))continue;
    const btn=document.createElement('button');btn.textContent=label;btn.onclick=async()=>{if(!confirm(label+' van '+u.email+'?'+(action==='adminRemove'?' Persoonlijke statistieken worden verwijderd.':'')))return;try{await call(action,{uid:u.uid});await refresh();}catch(e){status('Actie mislukt: '+e.message);}};row.append(btn);
   }$('users').append(row);
  }
  for(const i of data.invites){const p=document.createElement('p');p.textContent=i.email+' | '+i.status;$('invites').append(p);}
 }catch(e){status('Gebruikers ophalen mislukt: '+e.message);}}
 function invitation(email){return `Hola! 🇪🇸

Je bent uitgenodigd voor de Spaanse Woordentrainer A1, gemaakt door Frank van der Zandt.

Open de app via:
https://zandtkasteel.github.io/spanish-vocabulary-trainer/

Zo werkt het:
1. Open de link op je computer of Android-telefoon.
2. Klik op Inloggen met Google en gebruik het Google-account ${email} waarmee je bent uitgenodigd.
3. Kies één of meerdere categorieën: woorden, werkwoorden, onregelmatige werkwoorden en de twee categorieën met vervoegingen, getallen, kloktijden en jaardagen.
4. Kies het aantal vragen en start een oefensessie.
5. Selecteer steeds één van de vier Spaanse antwoorden. Je ziet het juiste antwoord en kunt de Spaanse uitspraak beluisteren.
6. De app onthoudt je leerresultaten en oefent moeilijke woorden vaker. Je kunt je eigen statistieken bekijken en resetten.
7. Op Android kun je de website via Chrome aan je startscherm toevoegen.

De woordenlijst is gedeeld; je persoonlijke resultaten zijn voor jou. Je hebt internet nodig om in te loggen en te synchroniseren. Offline oefenen kan met eerder geladen woorden.

Let op: het beveiligde uitnodigingssysteem wordt momenteel ingericht. De link is pas toegankelijk met jouw account nadat de nieuwe versie volledig is gepubliceerd en geactiveerd.

Veel plezier met oefenen!
¡Mucho éxito aprendiendo español! 🇪🇸

Groeten,
Frank van der Zandt
Vragen: zandtkasteel@gmail.com`;}
 $('copyInvite').onclick=async()=>{try{await navigator.clipboard.writeText($('inviteText').value);status('Uitnodigingstekst gekopieerd.');}catch(e){$('inviteText').select();status('Selecteer en kopieer de uitnodigingstekst handmatig.');}};
 $('refresh').onclick=refresh;
 $('invite').onsubmit=async e=>{e.preventDefault();try{const address=$('email').value.trim();await call('adminInvite',{email:address});$('inviteText').value=invitation(address);$('email').value='';status('Gebruiker uitgenodigd. Kopieer de tekst en verstuur die zelf.');await refresh();}catch(e){status('Uitnodigen mislukt: '+e.message);}};
}
