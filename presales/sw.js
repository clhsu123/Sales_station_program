import { PACK_VERSION } from './offline.js';

const scope = self.registration.scope;
const prefix = 'presales:' + scope + ':';
const cacheName = prefix + PACK_VERSION;
const assets = new Map([
  ['index.html', 'text/html'],
  ['editor.css', 'text/css'],
  ['mark.svg', 'image/svg+xml'],
  ...['app', 'deck', 'artwork', 'pdf', 'offline'].map(file => [file + '.js', 'javascript'])
].map(([path, mime]) => [new URL(path, scope).href, mime]));

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  await self.clients.claim();
  const names = await caches.keys();
  await Promise.all(names.filter(n => n.startsWith(prefix) && n !== cacheName).map(n => caches.delete(n)));
})()));

async function verify(download) {
  if (!download && !(await caches.has(cacheName))) return false;
  const pack = await caches.open(cacheName);
  if (download) {
    // addAll commits the entire allowlist atomically. Refuse sign-in redirects.
    await pack.addAll(Array.from(assets.keys(), url => new Request(url, {
      cache: 'no-store', redirect: 'error', credentials: 'same-origin'
    })));
  }
  const checks = await Promise.all(Array.from(assets, async ([url, mime]) => {
    const file = await pack.match(url);
    if (file?.status !== 200 || !file.headers.get('content-type')?.includes(mime)) return false;
    // The server may have changed releases since this tab was opened.
    if (url === new URL('offline.js', scope).href) {
      return (await file.text()).match(/export const PACK_VERSION\s*=\s*['"]([^'"]+)['"]/)?.[1] === PACK_VERSION;
    }
    return (await file.blob()).size > 0;
  }));
  if (checks.every(Boolean)) return true;
  await caches.delete(cacheName);
  return false;
}

self.addEventListener('message', event => {
  const { action, version } = event.data || {};
  const port = event.ports[0];
  if (!port || !['download', 'check'].includes(action)) return;
  event.waitUntil((async () => {
    const ready = version === PACK_VERSION && await verify(action === 'download').catch(() => false);
    port.postMessage({ version: PACK_VERSION, ready });
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = url.hash = '';
  const key = url.href === scope ? new URL('index.html', scope).href : url.href;
  if (!assets.has(key)) return;
  event.respondWith(caches.match(key, { cacheName }).catch(() => null)
    .then(file => file || fetch(event.request)));
});
