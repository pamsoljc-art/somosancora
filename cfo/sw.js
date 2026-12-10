/* Mi CFO · funciona sin internet. Cambia VERSION en cada actualización. */
const VERSION = 'mi-cfo-v1.1.1';
const ARCHIVOS = ['./', 'index.html', 'app.css', 'vistas.css', 'manifest.webmanifest',
  'js/boveda.js', 'js/licencia.js', 'js/base.js', 'js/motor.js', 'js/vistas.js', 'js/herramientas.js',
  'vendor/xlsx.full.min.js', 'vendor/pdf.min.js', 'vendor/pdf.worker.min.js',
  'fonts/lora-latin-400-normal.woff2', 'fonts/lora-latin-500-normal.woff2', 'fonts/lora-latin-400-italic.woff2', 'fonts/lora-latin-500-italic.woff2',
  'fonts/source-sans-3-latin-400-normal.woff2', 'fonts/source-sans-3-latin-500-normal.woff2', 'fonts/source-sans-3-latin-600-normal.woff2',
  'icons/icono-192.png', 'icons/icono-512.png', 'icons/icono-maskable-512.png', 'icons/apple-touch-icon.png'];
/* Al instalar se baja cada archivo saltándose cualquier copia guardada (del navegador o del servidor),
   para que una versión nueva nunca quede mezclada con archivos de la anterior. */
const fresco = u => fetch(new Request((u === './' ? './' : u) + '?v=' + VERSION, { cache: 'reload' })).then(r => { if (!r.ok) throw new Error('No se pudo bajar ' + u); return r; });
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => Promise.all(ARCHIVOS.map(u => fresco(u).then(r => c.put(u, r))))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(hit => hit || fetch(r).then(res => {
    if (res.ok) { const copia = res.clone(); caches.open(VERSION).then(c => c.put(r, copia)); }
    return res;
  }).catch(() => r.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
