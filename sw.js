// Минимальный сервис-воркер: нужен для установки; страницы берутся из сети, при отсутствии сети показывается сохранённая оболочка.
var CACHE = 'huki-shell-v14';
var SHELL = ['./', 'index.html', 'style.css?v=18', 'app.js?v=18', 'i18n.js?v=18', 'icon-192.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== CACHE; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) { var cp = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, cp); }); return r; }).catch(function () { return caches.match(e.request); }));
});

self.addEventListener('push', function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || 'HuKi Club', { body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', vibrate: [200, 100, 200], tag: 'huki', renotify: true, silent: false }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var c of list) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow('./');
  }));
});
