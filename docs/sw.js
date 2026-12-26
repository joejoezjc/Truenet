/* 断网也能打开。V 和 FILES 由 build.py 填。页面总是先问网络，问不到才用存下来的；其他文件带着版本号，存下来的就能一直用 */
const V = 'truenet-ce68565197', FILES = ["./", "manifest.webmanifest", "icons/icon-192.png?i=11ef8aeb", "icons/icon-228.png?i=11ef8aeb", "boot.js?v=ce68565197", "config.js?v=ce68565197", "gh.js?v=ce68565197", "lib/react.js?v=ce68565197", "lib/react-dom.js?v=ce68565197", "lib/pinyin-pro.js?v=ce68565197", "fx-copy.js?v=ce68565197", "app.js?v=ce68565197", "support.js?v=ce68565197"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(u => new Request(u, { cache:'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k.indexOf('truenet-') === 0).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || /version\.json$/.test(u.pathname)) return;
  if (e.request.mode === 'navigate') {
    const net = fetch(u.pathname + u.search, { cache:'no-cache' }), old = () => caches.open(V).then(c => c.match('./'));
    e.respondWith(Promise.race([net, new Promise(r => setTimeout(r, 3000))]).then(r => r && r.ok ? r : old().then(x => x || net)).catch(() => old().then(x => x || Response.error()))); return; }
  e.respondWith(caches.match(e.request).then(x => x || fetch(e.request)));
});
