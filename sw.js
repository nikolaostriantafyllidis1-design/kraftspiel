// Offline-Speicher der App. Liegt im Wurzelordner der App und gilt nur für diesen Ordner.

// <fassung> Dieser Block kommt aus werkzeug/fassung.mjs, nicht von Hand ändern.
const FASSUNG = 'ba1c2146999e';
const DATEIEN = [
  'app.webmanifest',
  'css/app.css',
  'css/fortschritt.css',
  'css/sicherung.css',
  'css/training.css',
  'css/uebung.css',
  'css/verlauf.css',
  'css/workouts.css',
  'index.html',
  'js/ablauf-regeln.js',
  'js/anleitungen.js',
  'js/ansichten/abschluss.js',
  'js/ansichten/einstellen.js',
  'js/ansichten/felder.js',
  'js/ansichten/fortschritt.js',
  'js/ansichten/koerper.js',
  'js/ansichten/kurve.js',
  'js/ansichten/mehr.js',
  'js/ansichten/ordnen.js',
  'js/ansichten/sicherung.js',
  'js/ansichten/teile.js',
  'js/ansichten/training.js',
  'js/ansichten/uebungsseite.js',
  'js/ansichten/uebungswahl.js',
  'js/ansichten/verlauf.js',
  'js/ansichten/workouts.js',
  'js/app.js',
  'js/fassung-melden.js',
  'js/fortschritt.js',
  'js/pausenuhr.js',
  'js/rechnen.js',
  'js/sicherung.js',
  'js/speicher.js',
  'js/suche.js',
  'js/uebungen.js',
  'js/workouts.js',
  'schriften/OFL-lexend.txt',
  'schriften/lexend.woff2',
  'symbole/symbol-180.png',
  'symbole/symbol-192.png',
  'symbole/symbol-512.png',
  'symbole/symbol-maske-512.png',
  'symbole/symbol.svg',
  'testseite.html',
];
// </fassung>

// Alle Projekte unter derselben Adresse teilen sich die Speicher. Deshalb steht der eigene
// Ordner im Namen. „fitness-app“ bleibt auch dann, wenn die App später anders heißt.
const ORDNER = self.registration.scope;
const EIGENE = `fitness-app|${new URL(ORDNER).pathname}|`;
const SPEICHER = EIGENE + FASSUNG;
const STARTSEITE = new URL('index.html', ORDNER).href;
const ADRESSEN = new Set(DATEIEN.map((pfad) => new URL(pfad, ORDNER).href));

// Fehlt auch nur eine Datei, schlägt das Einrichten fehl und die alte Fassung bleibt.
// 'reload' umgeht den Zwischenspeicher des Browsers, sonst mischen sich alte und neue Dateien.
self.addEventListener('install', (ereignis) => {
  ereignis.waitUntil((async () => {
    const speicher = await caches.open(SPEICHER);
    await speicher.addAll([...ADRESSEN].map((adresse) => new Request(adresse, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', (ereignis) => {
  ereignis.waitUntil((async () => {
    // Wird gerade schon die übernächste Fassung geladen, räumt diese später auf.
    // Sonst ginge ihr halb gefüllter Speicher verloren.
    if (!self.registration.installing) {
      const alte = (await caches.keys()).filter((name) => name.startsWith(EIGENE) && name !== SPEICHER);
      await Promise.all(alte.map((name) => caches.delete(name)));
    }
    await self.clients.claim();
  })());
});

// Nur nach dem Tipp auf „Neu laden“, siehe js/fassung-melden.js.
self.addEventListener('message', (ereignis) => {
  if (ereignis.data === 'neue-fassung-uebernehmen') ereignis.waitUntil(self.skipWaiting());
});

self.addEventListener('fetch', (ereignis) => {
  const anfrage = ereignis.request;
  if (anfrage.method !== 'GET') return;

  const ziel = new URL(anfrage.url);
  ziel.search = '';
  ziel.hash = '';
  const adresse = ziel.href === ORDNER ? STARTSEITE : ziel.href;

  if (ADRESSEN.has(adresse)) {
    ereignis.respondWith(ausSpeicher(adresse, anfrage));
  } else if (anfrage.mode === 'navigate') {
    // Unbekannte Seite im eigenen Ordner: ohne Verbindung lieber die App als eine Fehlerseite.
    ereignis.respondWith(fetch(anfrage).catch(() => ausSpeicher(STARTSEITE, anfrage)));
  }
});

// Nur im eigenen Speicher suchen: caches.match() ohne Namen würde auch in fremden suchen.
async function ausSpeicher(adresse, anfrage) {
  const speicher = await caches.open(SPEICHER);
  return (await speicher.match(adresse)) ?? fetch(anfrage);
}
