/* Service Worker de la PWA atacante: estrategia Network-First para reflejar cambios inmediatos */
const NOMBRE_CACHE = 'techloop-atacante-v4';

self.addEventListener('install', evento => {
  self.skipWaiting();
});

self.addEventListener('activate', evento => {
  evento.waitUntil(
    caches.keys()
      .then(claves => Promise.all(
        claves.map(clave => caches.delete(clave))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', evento => {
  const url = new URL(evento.request.url);
  const esShell = evento.request.method === 'GET' &&
    url.origin === self.location.origin &&
    !url.pathname.startsWith('/api');

  if (!esShell) return;

  // Network-First: Siempre intenta la red primero
  evento.respondWith(
    fetch(evento.request)
      .then(respuesta => {
        const copia = respuesta.clone();
        caches.open(NOMBRE_CACHE).then(cache => cache.put(evento.request, copia));
        return respuesta;
      })
      .catch(() => caches.match(evento.request))
  );
});
