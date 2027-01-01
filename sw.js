// 離線快取：更新網站內容後，請把 VERSION 加一，使用者下次開啟就會取得新版
const VERSION = 'ptgo-v2';
const FILES = [
  './', './index.html', './manifest.json', './css/style.css',
  './js/main.js', './js/data.js', './js/tour.js', './js/audio.js', './js/panels.js', './js/tasks.js',
  './js/world/kit.js', './js/world/terrain.js', './js/world/env.js', './js/world/nature.js', './js/world/life.js', './js/world/sites.js',
  './vendor/gsap.min.js', './vendor/Tone.js', './vendor/three/three.module.min.js',
  './vendor/three/addons/controls/OrbitControls.js', './vendor/three/addons/utils/BufferGeometryUtils.js',
  './assets/icons/favicon.svg', './assets/icons/icon-192.png', './assets/icons/icon-512.png',
  './assets/icons/maskable-192.png', './assets/icons/maskable-512.png', './assets/icons/apple-touch-icon.png'
];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ptgo-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true }); if (hit) return hit;
    try { return await fetch(e.request); } catch (err) { if (e.request.mode === 'navigate') return c.match('./index.html'); throw err; }
  }));
});
