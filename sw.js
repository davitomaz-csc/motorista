/* Service worker do app do motorista. GERADO por scripts/build.js a partir de src/motorista/sw.js.
   Cuida só da pasta do app e dos caches que começam com rsm-. Mudou o app: suba a versão (o cache leva o número dela).
   Versão nova fica esperando: quem manda ativar é o app, parado e sem turno aberto. */
'use strict';
const VERSAO = '1.1.0', CASCA_CACHE = 'rsm-' + VERSAO, MAPA_CACHE = 'rsm-mapa';
const CASCA = ['index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const LIB = ['https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/4.7.1/maplibre-gl.js', 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap'], LETRA = 'https://fonts.gstatic.com/';
const OFM = 'tiles.openfreemap.org';
const pasta = () => new URL(self.registration.scope);
/* bloco do mapa guardado sem a data da edição: o mapa baixado vale mesmo depois que o servidor publica outra */
function chaveMapa(u) { const m = /^\/planet\/[^/]+\/(\d+)\/(\d+)\/(\d+)\.pbf$/.exec(u.pathname); return m ? 'https://' + OFM + '/bloco/' + m[1] + '/' + m[2] + '/' + m[3] : u.href; }

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CASCA_CACHE); await c.addAll(CASCA.map(u => new Request(u, { cache: 'reload' })));
  /* sem a biblioteca do mapa o app abre do mesmo jeito (HUD); ela é guardada no próximo uso com internet */
  await Promise.all(LIB.map(u => fetch(u, { mode: 'cors', credentials: 'omit' }).then(r => r.ok && c.put(u, r)).catch(() => {})));
  /* as letras do alfabeto latino, para o app abrir igual sem internet; sem elas vale a letra do aparelho */
  const f = await c.match(LIB[1]), t = f ? await f.text() : '', L = new Set([...t.matchAll(/\/\* latin \*\/[^}]*url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m => m[1]));
  await Promise.all([...L].map(u => fetch(u, { mode: 'cors', credentials: 'omit' }).then(r => r.ok && c.put(u, r)).catch(() => {})));
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('rsm-') && k !== CASCA_CACHE && k !== MAPA_CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data && e.data.tipo === 'ativar') self.skipWaiting(); });

async function guardado(req, chave) {
  const c = await caches.open(CASCA_CACHE), h = await c.match(chave || req); if (h) return h;
  const r = await fetch(req); if (r.ok && (LIB.includes(req.url) || req.url.startsWith(LETRA))) c.put(req.url, r.clone()); return r;
}
async function mapa(req) {
  const u = new URL(req.url), k = chaveMapa(u), c = await caches.open(MAPA_CACHE);
  if (k !== u.href) return (await c.match(k)) || fetch(req);   // bloco: o que a pessoa baixou vem antes da rede; nada é guardado sozinho
  try { const r = await fetch(req); if (r.ok) return r; return (await c.match(k)) || r; } catch (x) { const h = await c.match(k); if (h) return h; throw x; }
}
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url), p = pasta();
  if (/\/exec$/.test(u.pathname)) return;   // servidor: sempre pela rede
  if (LIB.includes(r.url) || r.url.startsWith(LETRA)) { e.respondWith(guardado(r)); return; }
  if (u.hostname === OFM) { e.respondWith(mapa(r)); return; }
  if (u.origin !== p.origin || !u.pathname.startsWith(p.pathname)) return;
  if (r.mode === 'navigate') { e.respondWith(guardado(r, 'index.html')); return; }
  e.respondWith(guardado(r, new URL(u.pathname, u.origin).href));
});
