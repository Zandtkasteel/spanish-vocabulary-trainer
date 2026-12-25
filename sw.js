const CACHE='spaans-v9-42';
const CORE=['./','./index.html','./admin-presence.js?v=9.42','./usage-tracker.js?v=9.42','./admin-usage.js?v=9.42','./admin-messages.js?v=9.42','./admin-diagnostics.js?v=9.42',
  './settings-menu-layout.js?v=9.42','./admin-menu-layout.js?v=9.42','./access-requests.js?v=9.42','./account.html','./account-action.js?v=9.42',
  './verb-help.js?v=9.42','./app.js?v=9.42','./admin-delete-user.js?v=9.42','./vocabulary-pack.js?v=9.42','./welcome-splash.js?v=9.42','./install-tip.js?v=9.42','./session-result.js?v=9.42','./speech.js?v=9.42','./daily-expression.js?v=9.42','./conversations.js?v=9.42','./update.js?v=9.42','./translator.js?v=9.42','./firebase-config.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./logo-app.png','./flag-nl.svg','./flag-es.svg','./flag-en.svg','./i18n.js?v=9.42','./username-settings.js?v=9.42','./apple-touch-icon.png','./favicon-64.png','./challenge-notifications.js?v=9.42','./competition.html?v=9.42','./competition.js?v=9.42','./pwa-actions.js?v=9.42','./tests.html?v=9.42','./tests.js?v=9.42','./tests-data.json?v=9.42','./help-woorden.js?v=9.42','./help-werkwoorden.js?v=9.42','./help-onregelmatige-werkwoorden.js?v=9.42','./help-vervoegingen-regelmatig.js?v=9.42','./help-vervoegingen-onregelmatig.js?v=9.42','./help-getallen.js?v=9.42','./help-kloktijden.js?v=9.42','./help-jaardagen.js?v=9.42'];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(async cache=>{
  await Promise.all(CORE.map(async url=>{try{await cache.add(url);}catch(err){console.warn('Niet gecachet:',url,err);}}));
 }));
});
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('activate',event=>{event.waitUntil(Promise.all([
  caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('spaans-v')&&k!==CACHE).map(k=>caches.delete(k)))),
  self.clients.claim()
 ]));});
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET')return;
 const url=new URL(req.url);if(url.origin!==self.location.origin)return;
 if(url.searchParams.has('nocache'))return; // v8.92: zelftest haalt altijd de online versie op
 // v9.38: links uit mails bevatten een eenmalige code; die adressen niet in de cache bewaren.
 if(req.mode==='navigate'&&url.pathname.endsWith('/account.html')){
  event.respondWith(fetch(req).catch(()=>caches.match('./account.html')));
  return;
 }
 if(req.mode==='navigate'){
  event.respondWith(fetch(req).then(response=>{
   if(response.ok){const copy=response.clone();caches.open(CACHE).then(c=>c.put(req,copy));}
   return response;
  }).catch(async()=>await caches.match(req)||await caches.match('./index.html')));
  return;
 }
 event.respondWith(caches.match(req).then(cached=>cached||fetch(req).then(response=>{
  if(response.ok){const copy=response.clone();caches.open(CACHE).then(c=>c.put(req,copy));}
  return response;
 })));
});
