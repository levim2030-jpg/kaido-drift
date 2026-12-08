// Kaido Drift service worker: lets Chrome install the game as an app.
// It does not cache anything (so updates show up right away); it only shows a short message
// instead of Chrome's error page when the game is opened without internet.
self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function(e){
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(function(){
    return new Response('<!DOCTYPE html><meta charset="utf-8"><title>Kaido Drift</title><body style="background:#0b0c10;color:#fff;font:18px sans-serif;display:grid;place-items:center;height:100vh;margin:0"><p>Kaido Drift needs an internet connection. Connect and reload.</p></body>',
      { headers:{ 'Content-Type':'text/html; charset=utf-8' } });
  }));
});
