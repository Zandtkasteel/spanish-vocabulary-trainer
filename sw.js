const CACHE='spaans-v9-36';
const CORE=['./','./index.html','./admin-presence.js?v=9.36','./usage-tracker.js?v=9.36','./admin-usage.js?v=9.36','./admin-messages.js?v=9.36','./admin-diagnostics.js?v=9.36',
  './settings-menu-layout.js?v=9.36','./admin-menu-layout.js?v=9.36','./access-requests.js?v=9.36',
  './verb-help.js?v=9.36','./app.js?v=9.36','./admin-delete-user.js?v=9.36','./vocabulary-pack.js?v=9.36','./welcome-splash.js?v=9.36','./install-tip.js?v=9.36','./session-result.js?v=9.36','./conversations.js?v=9.36','./update.js?v=9.36','./translator.js?v=9.36','./firebase-config.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./logo-app.png','./flag-nl.svg','./flag-es.svg','./flag-en.svg','./i18n.js?v=9.36','./username-settings.js?v=9.36','./apple-touch-icon.png','./favicon-64.png','./challenge-notifications.js?v=9.36','./competition.html?v=9.36','./competition.js?v=9.36','./pwa-actions.js?v=9.36','./tests.html?v=9.36','./tests.js?v=9.36','./tests-data.json?v=9.36','./help-woorden.js?v=9.36','./help-werkwoorden.js?v=9.36','./help-onregelmatige-werkwoorden.js?v=9.36','./help-vervoegingen-regelmatig.js?v=9.36','./help-vervoegingen-onregelmatig.js?v=9.36','./help-getallen.js?v=9.36','./help-kloktijden.js?v=9.36','./help-jaardagen.js?v=9.36'];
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
