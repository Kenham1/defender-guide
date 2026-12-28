/*
  Service worker for the Defender 110 300Tdi field guide.

  WHAT IT DOES
  - On install it downloads every app file and every content file and stores
    them on the device (the "precache").
  - After that, every request is answered from the device. The network is only
    used for a file that is not in the store.
  - A new version is only switched on when you tap "Update now" in the app.

  WHEN YOU EDIT ANYTHING (app code or content):
  1. Change VERSION below (for example 1.0.0 -> 1.0.1).
  2. If you added a new app file, add it to SHELL below.
     If you added a new content file, add it to content/index.json instead.
  3. Run:  node tools/check.mjs   (optional but recommended)
  4. Upload. The app will then show "Update available".

  If any listed file is missing, or any .json file has a typo that stops it
  being read, the new version does NOT install and the old version carries on
  working. A typo cannot break the installed app.
*/

const VERSION = '1.0.0';

/* SHELL-START */
const SHELL = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/app.css",
  "js/app.js",
  "js/db.js",
  "js/icons.js",
  "js/offline.js",
  "js/ui.js",
  "js/validate.js",
  "js/schema.js",
  "js/kb.js",
  "js/diagnose.js",
  "js/content.js",
  "js/values.js",
  "js/session.js",
  "js/render.js",
  "js/jobrun.js",
  "js/jobstore.js",
  "js/stuck.js",
  "js/stuckview.js",
  "js/userdata.js",
  "js/summary.js",
  "js/servicelog.js",
  "js/backup.js",
  "js/custom.js",
  "js/screens/home.js",
  "js/screens/more.js",
  "js/screens/readiness.js",
  "js/screens/vehicle.js",
  "js/screens/help.js",
  "js/screens/diagnose.js",
  "js/screens/contentcheck.js",
  "js/screens/jobs.js",
  "js/screens/glossary.js",
  "js/screens/notes.js",
  "js/screens/values.js",
  "js/screens/log.js",
  "js/screens/backup.js",
  "js/screens/mine.js",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png"
];
/* SHELL-END */

const CONTENT_INDEX = 'content/index.json';
const CACHE_PREFIX = 'd110-guide-v';
const CACHE = CACHE_PREFIX + VERSION;

async function listFromIndex(indexResponse) {
  const index = await indexResponse.json();
  if (!index || !Array.isArray(index.files)) {
    throw new Error('content/index.json must contain a "files" list');
  }
  return [...SHELL, CONTENT_INDEX, ...index.files];
}

async function cachedFileList() {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(CONTENT_INDEX);
  if (!hit) return [...SHELL, CONTENT_INDEX];
  return listFromIndex(hit);
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const indexResponse = await fetch(CONTENT_INDEX, { cache: 'no-store' });
    if (!indexResponse.ok) throw new Error('Could not download ' + CONTENT_INDEX);
    const files = await listFromIndex(indexResponse.clone());
    const cache = await caches.open(CACHE);
    await Promise.all(files.map(async (file) => {
      const response = file === CONTENT_INDEX
        ? indexResponse.clone()
        : await fetch(file, { cache: 'no-store' });
      if (!response.ok) throw new Error('Could not download ' + file + ' (' + response.status + ')');
      // A content file with a typo must not replace a working version.
      if (/\.(json|webmanifest)$/.test(file)) {
        try { JSON.parse(await response.clone().text()); }
        catch (e) { throw new Error(file + ' is not valid JSON'); }
      }
      await cache.put(file, response);
    }));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (data.type === 'GET_INFO' && event.ports && event.ports[0]) {
    event.waitUntil((async () => {
      let files = [];
      let error = null;
      try { files = await cachedFileList(); } catch (e) { error = String(e && e.message || e); }
      event.ports[0].postMessage({ version: VERSION, cacheName: CACHE, files, error });
    })());
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // never touch other sites
  event.respondWith(respond(request, url));
});

async function respond(request, url) {
  const cache = await caches.open(CACHE);
  let hit = await cache.match(request, { ignoreSearch: true });
  if (!hit && request.mode === 'navigate') hit = await cache.match('index.html');
  if (hit) return hit;

  // "Test offline" adds ?offline-test=1 so that a missing file fails loudly
  // instead of quietly being fetched from the network.
  if (url.searchParams.has('offline-test')) {
    return new Response('Not in the offline store', { status: 504, statusText: 'Not cached' });
  }
  try {
    return await fetch(request);
  } catch (e) {
    return new Response('Offline, and this file is not in the offline store.', {
      status: 503, statusText: 'Offline', headers: { 'Content-Type': 'text/plain' }
    });
  }
}
