/* Service worker RISE'ING — coque applicative hors connexion.
   Règle absolue : l'API (/api/) n'est JAMAIS mise en cache (données privées) ; la reprise de saisie est gérée par la file d'envoi de l'app. */
const BUILD = '__BUILD__'                 // remplacé au build : un nouveau build = un nouveau service worker
const VERSION = 'rg-v2'
const SHELL = `${VERSION}-shell`
const ASSETS = `${VERSION}-assets`
const PRECACHE = ['/', '/offline.html', '/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png', '/icons/icon-512.png']

self.addEventListener('install', (e) => {
  // Coque + TOUS les fichiers de l'app (liste générée au build) : l'application s'ouvre entièrement hors connexion.
  // Pas de skipWaiting : l'utilisateur choisit quand actualiser.
  e.waitUntil((async () => {
    await (await caches.open(SHELL)).addAll(PRECACHE)
    try {
      const list = await (await fetch('/precache.json', { cache: 'no-store' })).json()
      const assets = await caches.open(ASSETS)
      await Promise.all(list.map((u) => assets.match(u).then((hit) => hit || assets.add(u).catch(() => {}))))
    } catch { /* développement : pas de liste */ }
  })())
})
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (!k.startsWith(VERSION)) await caches.delete(k)
    await self.clients.claim()
  })())
})
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting() })

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin) return
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/') || url.pathname.startsWith('/private')) return   // réseau uniquement

  if (req.mode === 'navigate') {   // réseau d'abord, coque en secours (SPA)
    e.respondWith((async () => {
      try {
        const res = await fetch(req)
        if (res.ok) (await caches.open(SHELL)).put('/', res.clone())
        return res
      } catch {
        return (await caches.match('/')) || (await caches.match('/offline.html'))
      }
    })())
    return
  }
  if (url.pathname.startsWith('/assets/') || /\.(?:png|svg|woff2?|webmanifest)$/.test(url.pathname)) {   // fichiers à empreinte : cache d'abord
    e.respondWith((async () => {
      const hit = await caches.match(req)
      if (hit) return hit
      const res = await fetch(req)
      if (res.ok) (await caches.open(ASSETS)).put(req, res.clone())
      return res
    })())
  }
})
