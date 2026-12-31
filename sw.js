// Offline support: keep a copy of the app so it opens with no connection.
// Bump VERSION whenever files change so returning visitors get the update.
const VERSION = 'untangle-v1.3.0';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/store.js',
  'js/brain.js',
  'js/dates.js',
  'js/ui.js',
  'js/art.js',
  'js/media.js',
  'js/components.js',
  'js/ollama.js',
  'js/lock.js',
  'js/views/today.js',
  'js/views/diary.js',
  'js/views/week.js',
  'js/views/month.js',
  'js/views/season.js',
  'js/views/recap.js',
  'js/views/goal.js',
  'js/views/dump.js',
  'js/views/sort.js',
  'js/views/inbox.js',
  'js/views/cases.js',
  'js/views/future.js',
  'js/views/settings.js',
  'js/views/find.js',
  'js/views/welcome.js',
  'assets/icon.svg',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/icon-maskable-512.png',
  'assets/apple-touch-icon.png',
  'assets/fonts/Anton.woff2',
  'assets/fonts/InstrumentSerif.woff2',
  'assets/fonts/InstrumentSerif-Italic.woff2',
  'assets/fonts/DMSans.woff2',
  'assets/fonts/DMSans-Italic.woff2',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the browser's HTTP cache, so a new version never stores old files.
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Network first for the page itself (so updates arrive), cache first for everything else.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put('index.html', copy));
        return res;
      }).catch(() => caches.match('index.html')),
    );
    return;
  }
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
      }
      return res;
    })),
  );
});
