// Service worker: deixa o app abrir e funcionar sem internet.
// Ao mudar algum arquivo do app, aumente a versão do cache abaixo.
const VERSAO = 'tempo-v2';
const ARQUIVOS = [
  './',
  './index.html',
  './app.js',
  './sync.js',
  './manifest.webmanifest',
  './icon.svg',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(chaves => Promise.all(chaves.filter(k => k !== VERSAO).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function deveCachear(url){
  if(url.origin === self.location.origin) return true;
  // SDK do Firebase, carregado pelo CDN do Google: também fica disponível offline.
  return url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/');
}

self.addEventListener('fetch', e => {
  if(e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if(!deveCachear(url)) return;
  // Primeiro o cache (funciona sem internet); a rede atualiza em segundo plano.
  e.respondWith(
    caches.match(e.request).then(enc => {
      const rede = fetch(e.request).then(resp => {
        if(resp && resp.ok){
          const copia = resp.clone();
          caches.open(VERSAO).then(c => c.put(e.request, copia));
        }
        return resp;
      }).catch(() => enc);
      return enc || rede;
    })
  );
});
