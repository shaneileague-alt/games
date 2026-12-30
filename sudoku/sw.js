const NAME = 'sudoku', SHELL = NAME + '-02ea6893ca', IMG = NAME + '-img', FILES = ["./", "index.html", "style.css", "grilles.js", "memes.js", "jeu.js", "offline.js", "manifest.webmanifest", "icon-180.png"];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(NAME + '-') && k !== SHELL && k !== IMG).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(registration.scope)) return;
  e.respondWith((async () => {
    const o = { ignoreSearch: true };
    return await (await caches.open(SHELL)).match(e.request, o) || await (await caches.open(IMG)).match(e.request, o) || fetch(e.request);
  })());
});
