/** Enregistrement du service worker (production uniquement) et état « nouvelle version prête ». */
type Listener = () => void
let waiting: ServiceWorker | null = null
const listeners = new Set<Listener>()
const emit = () => listeners.forEach((l) => l())

export const pwa = {
  hasUpdate: () => waiting !== null,
  subscribe(l: Listener) { listeners.add(l); return () => { listeners.delete(l) } },
  applyUpdate() { waiting?.postMessage('SKIP_WAITING') },
}

export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js')
      const track = (w: ServiceWorker | null) => w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) { waiting = w; emit() }
      })
      if (reg.waiting && navigator.serviceWorker.controller) { waiting = reg.waiting; emit() }
      reg.addEventListener('updatefound', () => track(reg.installing))
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000)
      let reloaded = false
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload() } })
    } catch { /* l'app reste utilisable sans service worker */ }
  })
}
