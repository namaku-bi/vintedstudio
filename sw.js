/* Vinted Studio — service worker: l'app si apre anche senza rete.
   Strategia "prima la rete": gli aggiornamenti pubblicati arrivano subito, la copia salvata serve solo offline. */
const CACHE = 'vs-app-v13';
const FILE = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest', 'icone/icona-192.png', 'icone/favicon.png', 'icone/icona.svg',
  'js/lib/jszip.min.js', 'js/dati.js', 'js/db.js', 'js/immagini.js', 'js/worker.js', 'js/scontorno.js', 'js/gemini.js',
  'js/ui.js', 'js/servizi.js', 'js/viste.js', 'js/articolo.js', 'js/app.js'];
// un file mancante non deve bloccare l'installazione: si salvano quelli disponibili
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILE.map(f => c.add(f).catch(() => null)))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('vs-app-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Gemini, modello, CDN: mai intercettati
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
