// Offline-first service worker. Bump VERSION whenever any file below changes.
const VERSION = 'soldapro-v45';
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/access.js',
  './js/app.js',
  './js/calc.js',
  './js/cloud.js',
  './js/core.js',
  './js/theme.js',
  './js/decoder.js',
  './js/icons.js',
  './js/reflow.js',
  './js/modules.js',
  './js/pdftext.js',
  './js/search.js',
  './js/topics.js',
  './js/store.js',
  './js/svg.js',
  './js/views/access.js',
  './js/views/calc.js',
  './js/views/decoder.js',
  './js/views/extra.js',
  './js/views/home.js',
  './js/views/library.js',
  './js/views/positions.js',
  './js/views/presets.js',
  './js/views/quality.js',
  './js/views/reader.js',
  './js/views/equiv.js',
  './js/views/cost.js',
  './js/views/jobs.js',
  './js/views/tools.js',
  './js/views/learn.js',
  './seed_data/acceptance_criteria.json',
  './seed_data/consumables.json',
  './seed_data/defects.json',
  './seed_data/glossary.json',
  './seed_data/grinding.json',
  './seed_data/equivalence.json',
  './seed_data/positions.json',
  './seed_data/presets_campo.json',
  './seed_data/standards.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon.svg',
];

// Official texts live in their own cache, so app updates do not download them again.
// Bump DOCS when a file in docs/ changes.
const DOCS = 'soldapro-docs-1';
const DOC_FILES = [
  './vendor/pdfjs/pdf.min.mjs',
  './vendor/pdfjs/pdf.worker.min.mjs',
  './docs/nasa-std-5006a.pdf',
  './docs/nasa-std-5006a.txt',
  './docs/nr-15.pdf',
  './docs/nr-15.txt',
  './docs/nr-18.pdf',
  './docs/nr-18.txt',
  './docs/nr-34.pdf',
  './docs/nr-34.txt',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    Promise.all([
      caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))),
      caches.open(DOCS).then(async (c) => {
        for (const f of DOC_FILES) if (!(await c.match(f))) await c.add(f);
      }),
    ]).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== DOCS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('/access.json')) return; // always fetch live access list from network
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)),
  );
});
