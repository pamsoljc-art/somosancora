// Guarda el lector y las guías cifradas en este computador para leer sin internet.
const CACHE = 'ancora-guias-v3';
const ARCHIVOS = ['./', 'index.html', 'lector.css', 'js/licencia.js', 'js/lector.js',
  'contenido/catalogo.json', 'contenido/impresion.css',
  'fonts/lora-latin-400-normal.woff2', 'fonts/lora-latin-400-italic.woff2', 'fonts/lora-latin-500-normal.woff2',
  'fonts/source-sans-3-latin-400-normal.woff2', 'fonts/source-sans-3-latin-600-normal.woff2', 'icons/icono-192.png'];
// Además guarda todas las guías del catálogo (siguen cifradas; solo se abren con su llave).
const guiasDelCatalogo = () => fetch('contenido/catalogo.json').then((r) => r.json()).then((d) => (d.guias || []).map((g) => `contenido/${g.id}.json`)).catch(() => []);
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then(async (c) => {
  const todos = ARCHIVOS.concat(await guiasDelCatalogo());
  await Promise.all(todos.map((a) => c.add(a).catch(() => null)));
})));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))));
// Primero internet (para tener la versión nueva); si no hay, lo guardado.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
