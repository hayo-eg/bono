// BONO service worker. Bump VERSION on every release (cache-buster).
const VERSION = 'bono-v5';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('bono-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Add cross-origin isolation headers so wllama can use several CPU threads.
function iso(r){
  if(!r || r.status===0 || r.type==='opaque') return r;
  const h=new Headers(r.headers); h.set('Cross-Origin-Opener-Policy','same-origin'); h.set('Cross-Origin-Embedder-Policy','credentialless');
  return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h});
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;           // huggingface etc: leave to the page / WebLLM cache
  if (url.pathname.includes('/m/')) return;             // model weights: cached by WebLLM itself, do not double-store
  if (req.headers.has('range')) return;
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/');
  if (isPage) {                                          // network first so updates arrive, cache fallback offline
    e.respondWith(fetch(req).then(r => { const cp = r.clone(); caches.open(VERSION).then(c => c.put('./index.html', cp)); return iso(r); }).catch(() => caches.match('./index.html').then(iso)));
    return;
  }
  e.respondWith(caches.match(req, {ignoreSearch: false}).then(hit => hit || fetch(req).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); }
    return r;
  })));
});
