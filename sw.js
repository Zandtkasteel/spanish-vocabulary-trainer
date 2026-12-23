const CACHE='spaans-v9-41';
const CORE=['./','./index.html','./admin-presence.js?v=9.41','./usage-tracker.js?v=9.41','./admin-usage.js?v=9.41','./admin-messages.js?v=9.41','./admin-diagnostics.js?v=9.41',
  './settings-menu-layout.js?v=9.41','./admin-menu-layout.js?v=9.41','./access-requests.js?v=9.41','./account.html','./account-action.js?v=9.41',
  './verb-help.js?v=9.41','./app.js?v=9.41','./admin-delete-user.js?v=9.41','./vocabulary-pack.js?v=9.41','./welcome-splash.js?v=9.41','./install-tip.js?v=9.41','./session-result.js?v=9.41','./speech.js?v=9.41','./daily-expression.js?v=9.41','./conversations.js?v=9.41','./update.js?v=9.41','./translator.js?v=9.41','./firebase-config.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./logo-app.png','./flag-nl.svg','./flag-es.svg','./flag-en.svg','./i18n.js?v=9.41','./username-settings.js?v=9.41','./apple-touch-icon.png','./favicon-64.png','./challenge-notifications.js?v=9.41','./competition.html?v=9.41','./competition.js?v=9.41','./pwa-actions.js?v=9.41','./tests.html?v=9.41','./tests.js?v=9.41','./tests-data.json?v=9.41','./help-woorden.js?v=9.41','./help-werkwoorden.js?v=9.41','./help-onregelmatige-werkwoorden.js?v=9.41','./help-vervoegingen-regelmatig.js?v=9.41','./help-vervoegingen-onregelmatig.js?v=9.41','./help-getallen.js?v=9.41','./help-kloktijden.js?v=9.41','./help-jaardagen.js?v=9.41'];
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
