const CACHE = 'uniesco-conecta-v147';
const CACHE_PREFIX = 'uniesco-conecta-';
const SHELL_PATHS = new Set(['/', '/index.html']);
// A query precisa de bater com a que o index.html pede (?v=12 / ?v=2): caches.match compara a URL
// inteira, e um PRECACHE desalinhado só se nota no fallback offline, porque o fetch é network-first.
const PRECACHE_PATHS = ['/', '/manifest.json', '/uniesco-app-logo.png', '/lia-avatar.svg', '/lia-avatar.png', '/uniesco-responsive-presentation.js?v=14', '/uniesco-teacher-arrivals.js?v=2', '/uniesco-icon-192.png', '/uniesco-icon-180.png', '/uniesco-icon-512.png'];
const PUBLIC_ASSETS = new Set([
  '/manifest.json', '/uniesco-app-logo.png', '/uniesco-icon-192.png', '/uniesco-icon-180.png', '/uniesco-icon-512.png', '/lia-avatar.svg', '/lia-avatar.png',
  '/calendario-letivo-2026.pdf', '/horario-matutino-2026.pdf',
  '/horario-vespertino-2026.pdf', '/horario-matutino-2026.png',
  '/horario-vespertino-2026.png'
]);

function isPublicAsset(url) {
  return PUBLIC_ASSETS.has(url.pathname) || /^\/uniesco-[a-z0-9-]+\.js$/i.test(url.pathname);
}

function cacheable(request, url, response) {
  if (url.origin !== self.location.origin || request.method !== 'GET' || request.headers.has('range') || !response.ok || response.type !== 'basic') return false;
  if (SHELL_PATHS.has(url.pathname)) return request.mode === 'navigate';
  return isPublicAsset(url);
}

self.addEventListener('install', event => event.waitUntil((async () => {
  // Limpar TODOS os caches antigos imediatamente no install
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX)).map(k => caches.delete(k)));
  const cache = await caches.open(CACHE);
  try { await cache.addAll(PRECACHE_PATHS); } catch {
    try {
      const response = await fetch('/', { cache: 'no-store' });
      if (response.ok) await cache.put('/', response);
    } catch {}
  }
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim())
    .then(() => {
      // Forçar reload em todos os clientes abertos
      return self.clients.matchAll({ type: 'window' }).then(clients => {
        clients.forEach(client => client.navigate(client.url));
      });
    })
));

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (SHELL_PATHS.has(url.pathname) && event.request.mode === 'navigate') {
    // Sempre buscar network primeiro para o shell, cache apenas como fallback
    event.respondWith((async () => {
      try {
        const response = await fetch(event.request, { cache: 'no-store' });
        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(event.request, response.clone());
          return response;
        }
      } catch {}
      return (await caches.match(event.request)) || (await caches.match('/')) || Response.error();
    })());
    return;
  }
  event.respondWith((async () => {
    try {
      const response = await fetch(event.request);
      if (cacheable(event.request, url, response)) {
        try {
          const cache = await caches.open(CACHE);
          await cache.put(event.request, response.clone());
        } catch {}
      }
      return response;
    } catch {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      if (event.request.mode === 'navigate') return (await caches.match('/')) || Response.error();
      return Response.error();
    }
  })());
});


// RM-1.5: ouvintes push/notificationclick escritos a mao, sem importScripts (a CSP worker-src
// fica intacta e o gstatic nao entra no SW). O cliente ja passa a registration do proprio
// /sw-v4.js ao getToken, por isso e este ficheiro que recebe o evento push.
// Payload FCM (webpush): { notification:{title,body,icon}, data:{...}, fcm_options:{link} }.
self.addEventListener('push', (event) => {
  let dados = {};
  try { dados = event.data && event.data.json ? event.data.json() : {}; } catch (e) { dados = {}; }
  if (!dados || typeof dados !== 'object') dados = {};
  const nota = dados.notification || {};
  const titulo = nota.title || dados.title || 'UNIESCO';
  const link = (dados.fcm_options && dados.fcm_options.link) || nota.click_action || dados.click_action || '/';
  event.waitUntil(self.registration.showNotification(titulo, {
    body: nota.body || dados.body || '',
    icon: nota.icon || dados.icon || '/uniesco-app-logo.png',
    badge: '/uniesco-app-logo.png',
    data: { url: link }
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const alvo = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil((async () => {
    const todas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of todas) {
      try { await c.navigate(alvo); await c.focus(); return; } catch (e) {}
    }
    return self.clients.openWindow(alvo);
  })());
});
