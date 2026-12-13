// Cache only this editor. No drafts, review pages, attachments, or other workspaces.
const scope = self.registration.scope;
const name = 'andes-field-v1:' + scope;
const files = new Map([
  ['index.html', 'text/html'], ['field.css', 'text/css'],
  ['transfer.js', 'javascript'], ['capture.js', 'javascript']
].map(([path, type]) => [new URL(path, scope).href, type]));

self.addEventListener('install', event => event.waitUntil((async () => {
  const entries = await Promise.all([...files].map(async ([url, type]) => {
    const response = await fetch(url, { cache: 'no-store', redirect: 'error' });
    if (!response.ok || !response.headers.get('content-type')?.includes(type)) throw Error('Missing editor asset');
    return [url, response];
  }));
  const cache = await caches.open(name);
  await Promise.all(entries.map(([url, response]) => cache.put(url, response)));
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const url = event.request.url === scope ? scope + 'index.html' : event.request.url;
  if (event.request.method !== 'GET' || !files.has(url)) return;
  event.respondWith(caches.match(url, { cacheName: name }).then(response => response || fetch(event.request)));
});
