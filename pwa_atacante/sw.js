/* Service Worker de la PWA atacante: sólo cachea el shell de /atacante/.
   Las peticiones a /api/ NEVER se cachean ( siempre van a la red ). */
const NOMBRE_CACHE = 'techloop-atacante-v1';
const ARCHIVOS_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', evento => {
  evento.waitUntil(
    caches.open(NOMBRE_CACHE)
      .then(cache => cache.addAll(ARCHIVOS_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', evento => {
  evento.waitUntil(
    caches.keys()
      .then(claves => Promise.all(
        claves.filter(clave => clave !== NOMBRE_CACHE).map(clave => caches.delete(clave))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', evento => {
  const url = new URL(evento.request.url);
  const esShell = evento.request.method === 'GET' &&
    url.origin === self.location.origin &&
    !url.pathname.startsWith('/api');

  if (!esShell) return; // /api/* y objetivos externos: siempre a la red

  evento.respondWith(
    caches.match(evento.request).then(cached => {
      if (cached) return cached;
      return fetch(evento.request)
        .then(respuesta => {
          const copia = respuesta.clone();
          caches.open(NOMBRE_CACHE).then(cache => cache.put(evento.request, copia));
          return respuesta;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
