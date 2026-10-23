// Anthony Asi service worker — static assets cache-first, everything else network.
var CACHE = 'anthony-asi-v1';
var STATIC = ['/manifest.webmanifest','/icons/icon-192.png','/icons/icon-512.png','/icons/icon-maskable-512.png'];
self.addEventListener('install', function(e){ e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(STATIC); }).then(function(){ return self.skipWaiting(); })); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function(e){
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.indexOf('/.netlify/') === 0 || url.pathname.indexOf('/icons/') !== 0 && url.pathname !== '/manifest.webmanifest') return;
  e.respondWith(caches.match(e.request).then(function(hit){ return hit || fetch(e.request).then(function(res){ var copy = res.clone(); caches.open(CACHE).then(function(c){ c.put(e.request, copy); }); return res; }); }));
});
