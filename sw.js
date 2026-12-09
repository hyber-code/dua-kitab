/* Dua Kitab service worker: makes the app work offline.
   Page images: saved once, then always read from the phone.
   App files: fresh copy when online, saved copy when offline. */
var SHELL = 'shell-v39';
var SHELL_FILES = ['./', 'index.html', 'style.css?v=30', 'app.js?v=35', 'data.json', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/qr.svg'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SHELL).then(function (c) { return c.addAll(SHELL_FILES); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { if (k.indexOf('shell-') === 0 && k !== SHELL) return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function pageImage(req) {
  var m = /\/pages\/(e\d+)\//.exec(req.url);
  return caches.match(req.url).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (res) {
      if (res.ok) { var copy = res.clone(); caches.open('pages-' + m[1]).then(function (c) { c.put(req.url, copy); }); }
      return res;
    });
  });
}

function appFile(req) {
  var fresh = fetch(req).then(function (res) {
    if (res.ok) { var copy = res.clone(); caches.open(SHELL).then(function (c) { c.put(req, copy); }); }
    return res;
  });
  var saved = function () {
    return caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(function (hit) {
      return hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined);
    });
  };
  var slow = new Promise(function (resolve) { setTimeout(resolve, 3000); }).then(saved);
  return Promise.race([fresh.catch(function () { return undefined; }), slow]).then(function (res) {
    return res || saved().then(function (hit) { return hit || fresh; });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (/\.mp3(\?|$)/i.test(req.url) || req.headers.has('range')) return;   // audio streams straight from the network
  e.respondWith(/\/pages\/e\d+\//.test(req.url) ? pageImage(req) : appFile(req));
});

/* Live-majlis notifications: the push carries no content, so ask the site what is on. */
self.addEventListener('push', function (e) {
  var localTest = caches.open('flags').then(function (c) {
    return c.match('/__test-pending').then(function (r) {
      if (!r) return false;
      return r.text().then(function (t) { c.delete('/__test-pending'); return Date.now() - Number(t) < 120000; });
    });
  }).catch(function () { return false; });
  e.waitUntil(localTest.then(function (isTest) {
    if (isTest) return { kind: 'test' };
    return self.registration.pushManager.getSubscription().then(function (sub) {
    return fetch('/api/push/message', { method: 'POST', cache: 'no-store', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ endpoint: sub ? sub.endpoint : '' }) }).then(function (r) { return r.json(); });
    });
  }).catch(function () { return { kind: 'live' }; }).then(function (m) {
    var live = m && m.kind === 'live';
    return self.registration.showNotification(live ? 'Live majlis has started' : 'Dua Kitab notifications are working', {
      body: live ? (m.title ? m.title + '. ' : 'Imani Majalis is live now. ') + 'Tap to watch.' : 'You will get a notification like this when a live majlis starts.',
      icon: 'icons/icon-192.png', tag: 'live', renotify: true, data: { url: '/?live=1' }
    });
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) {
      if (cs[i].url.indexOf(self.location.origin) === 0 && 'focus' in cs[i]) { cs[i].postMessage({ live: 1 }); return cs[i].focus(); }
    }
    return self.clients.openWindow('/?live=1');
  }));
});
