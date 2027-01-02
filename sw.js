// Global City Health & Disease Monitor: service worker
// Pages, styles and scripts are network-first: always fresh online, last saved copy offline.
// The two big data files open from the saved copy at once and are renewed behind the scenes (see savedFirst).
// Pinned library versions and globe pictures never change, so they are cache-first.
const VERSION = 'cache-v2'; // change this to clear every visitor's saved copy
const CACHE = 'ghm-' + VERSION;

const CORE = [
  '/', '/index.html', '/styles.css', '/data.js', '/features.js',
  '/app.js', '/bottom-bar.js', '/world.json', '/manifest.json', '/icon.svg',
  '/guides.html', '/glossary.html', '/about.html', '/contact.html', '/privacy.html'
];

// The app cannot start offline without these. Keep them the same as in index.html and app.js.
const NPM = 'https://cdn.jsdelivr.net/npm/';
const GLOBE = 'https://unpkg.com/three-globe@2.45.7/example/img/';
const LIBS = [
  NPM + 'react@18.3.1/umd/react.production.min.js',
  NPM + 'react-dom@18.3.1/umd/react-dom.production.min.js',
  NPM + 'prop-types@15.8.1/prop-types.min.js',
  NPM + 'recharts@2.15.4/umd/Recharts.js',
  NPM + 'd3@7.9.0/dist/d3.min.js',
  NPM + 'topojson-client@3.1.0/dist/topojson-client.min.js',
  NPM + 'htm@3.1.1/dist/htm.umd.js',
  'https://unpkg.com/globe.gl@2.46.2/dist/globe.gl.min.js',
  GLOBE + 'earth-blue-marble.jpg',
  GLOBE + 'earth-topology.png',
  GLOBE + 'earth-night.jpg',
  GLOBE + 'night-sky.png'
];
const LIB_HOSTS = ['cdn.jsdelivr.net', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

const getLib = url => fetch(url, { mode: 'cors', credentials: 'omit' });

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE.map(url => new Request(url, { cache: 'reload' })));
    // one slow or failed library must not stop the install; it is saved the next time it loads
    await Promise.allSettled(LIBS.map(async url => {
      const res = await getLib(url);
      if (res.ok) await cache.put(url, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('ghm-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function networkFirst(event) {
  const { request } = event;
  const page = request.mode === 'navigate';
  const path = new URL(request.url).pathname;
  const key = path === '/index.html' && page ? '/' : path; // share links (/?city=...) all use the same page; others, such as /privacy.html, are kept apart
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(page ? request : new Request(request, { cache: 'no-cache' }));
    if (res.ok && !res.redirected) event.waitUntil(cache.put(key, res.clone()));
    if (res.status < 500) return res;
    return (await cache.match(key)) || res;
  } catch (err) {
    const saved = (await cache.match(key)) || (page && (await cache.match('/')));
    if (saved) return saved;
    throw err;
  }
}

// data.js and world.json: the saved copy at once, and a fresh one for the next visit. data.js carries the daily headlines, so a copy
// older than DAY is not used while online.
const SAVED = ['/data.js', '/world.json'], DAY = 24 * 3600 * 1000;
async function savedFirst(event, path) {
  const cache = await caches.open(CACHE), saved = await cache.match(path);
  const fresh = fetch(new Request(path, { cache: 'no-cache' })).then(async res => { if (res.ok) await cache.put(path, res.clone()); return res; });
  const age = saved ? Date.now() - Date.parse(saved.headers.get('date') || 0) : Infinity;
  if (saved && (path === '/world.json' || age < DAY)) { event.waitUntil(fresh.catch(() => {})); return saved; }
  try { const res = await fresh; return res.ok || !saved ? res : saved; } catch (err) { if (saved) return saved; throw err; }
}

async function cacheFirst(event) {
  const { url } = event.request;
  const cache = await caches.open(CACHE);
  const saved = await cache.match(url);
  if (saved) return saved;
  const res = await getLib(url);
  if (res.ok) event.waitUntil(cache.put(url, res.clone()));
  return res;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // files for search engines and ad networks always come straight from the server, never from a saved copy
  if (url.pathname === '/ads.txt' || url.pathname === '/robots.txt' || url.pathname === '/sitemap.xml') return;
  if (url.origin === self.location.origin) event.respondWith(SAVED.includes(url.pathname) ? savedFirst(event, url.pathname) : networkFirst(event));
  else if (LIB_HOSTS.includes(url.hostname)) event.respondWith(cacheFirst(event));
  // anything else goes straight to the network
});
