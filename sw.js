/* ARRAIGO y JJ Carbon System: trabajo sin conexión. La página se pide primero a la red (para tener siempre la
   versión vigente) y, si no hay señal, se sirve la última guardada. Funciona en el dominio propio de ARRAIGO y
   dentro de Origen (/arraigo-app/): la base sale del alcance con que se registró el trabajador.
   Las fotos y los datos capturados viven en el equipo y se sincronizan al volver la conexión;
   las funciones del servidor (/api) nunca se guardan en caché. */
const CACHE = 'arraigo-v171';
const BASE = new URL(self.registration.scope).pathname; // '/' o '/arraigo-app/'
const INDEX = BASE, CARBON = BASE + 'carbon.html';
const PRECARGA = [INDEX, CARBON, BASE + 'carbon.webmanifest', BASE + 'manifest.webmanifest',
  BASE + 'icons/icono-192.png', BASE + 'icons/icono-512.png', BASE + 'icons/icono.svg',
  BASE + 'icons/jjcs-180.png', BASE + 'icons/jjcs-192.png', BASE + 'icons/jjcs-512.png',
  BASE + 'vendor/pdf.min.js', BASE + 'vendor/pdf.worker.min.js', BASE + 'datos/pasos-img.js',
  BASE + 'vendor/leaflet/leaflet.js', BASE + 'vendor/leaflet/leaflet.css', BASE + 'vendor/leaflet/images/layers.png', BASE + 'vendor/leaflet/images/layers-2x.png'];
self.addEventListener('install', (e) => {
  // Cada archivo por separado: si uno falla (p. ej. la página principal sin sesión), los demás quedan guardados
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(PRECARGA.map((u) =>
    fetch(u, { credentials: 'same-origin' }).then((r) => (r.ok && !r.redirected ? c.put(u, r) : null)).catch(() => null))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
const clave = (u, esPagina) => {
  if (!esPagina) return null;
  // Un documento abierto en otra pestaña (PDF, Word) no es la página: se guarda con su propia dirección
  if (/\.(pdf|docx?|xlsx?|png|jpe?g)$/i.test(u.pathname)) return null;
  return /\/carbon\.html$/.test(u.pathname) ? CARBON : INDEX;
};
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(BASE)) return;
  if (u.pathname.startsWith(BASE + 'api/') || u.pathname.startsWith('/api/')) return;
  const esPagina = e.request.mode === 'navigate', k = clave(u, esPagina);
  e.respondWith(
    fetch(e.request).then((r) => {
      // Solo se guarda una respuesta buena y sin redirección (sin sesión, la página redirige al ingreso y no se guarda)
      if (r.ok && !r.redirected) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(k || e.request, copia)); }
      return r;
    }).catch(() => caches.match(k || e.request, { ignoreSearch: true }).then((r) => r || (esPagina ? caches.match(INDEX) : undefined)))
  );
});
