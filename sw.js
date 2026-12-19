const CACHE='spaans-v8-94';
const CORE=['./','./index.html','./admin-presence.js?v=8.94','./admin-messages.js?v=8.94','./admin-diagnostics.js?v=8.94',
  './settings-menu-layout.js?v=8.94',
  './verb-help.js?v=8.94','./help.html','./app.js?v=8.94','./session-result.js?v=8.94','./conversations.js?v=8.94','./update.js?v=8.94','./translator.js?v=8.94','./firebase-config.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./logo-app.png','./flag-nl.svg','./flag-es.svg','./flag-en.svg','./i18n.js?v=8.94','./username-settings.js?v=8.94','./apple-touch-icon.png','./favicon-64.png','./challenge-notifications.js?v=8.94','./competition.html?v=8.94','./competition.js?v=8.94','./pwa-actions.js?v=8.94','./tests.html?v=8.94','./tests.js?v=8.94','./tests-data.json?v=8.94','./help.html'];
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
