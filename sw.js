/* Hors ligne : tout le site est mis en cache. Change V à chaque mise en ligne. */
const V = 'fonte-3';
const F = ['./', 'index.html', 'css/app.css', 'js/data.js', 'js/config.js', 'js/store.js', 'js/vendor/supabase.js', 'js/core.js', 'js/draw.js', 'js/app.js', 'fonts/inter-tight.woff2', 'fonts/geist-mono.woff2', 'manifest.webmanifest', 'icons/180.png', 'icons/192.png', 'icons/512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('fonte-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
