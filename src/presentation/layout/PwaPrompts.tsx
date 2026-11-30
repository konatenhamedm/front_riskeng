import { useEffect, useState, useSyncExternalStore } from 'react'
import { Download, RefreshCw, WifiOff, X } from 'lucide-react'
import { pwa } from '@/lib/pwa'

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
const DISMISS = 'rg_install_dismissed'
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** Bandeaux PWA : installation, nouvelle version, hors connexion. */
export function PwaPrompts() {
  const update = useSyncExternalStore(pwa.subscribe, pwa.hasUpdate)
  const [evt, setEvt] = useState<InstallEvent | null>(null)
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(DISMISS) === '1' } catch { return false } })
  const [online, setOnline] = useState(navigator.onLine)

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as InstallEvent) }
    const on = () => setOnline(true), off = () => setOnline(false)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('online', on); window.addEventListener('offline', off)
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  const dismiss = () => { setHidden(true); try { localStorage.setItem(DISMISS, '1') } catch { /* ignoré */ } }
  const showInstall = !hidden && !isStandalone() && (evt || isIos())

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[70] flex flex-col items-center gap-2 p-3 pb-safe">
      {!online && (
        <div role="status" className="pointer-events-auto flex items-center gap-2 rounded-xl bg-warn px-3.5 py-2 text-sm font-medium text-white shadow-lg">
          <WifiOff className="size-4" /> Hors connexion — vos saisies sont gardées et renvoyées au retour du réseau.
        </div>
      )}
      {update && (
        <div role="status" className="pointer-events-auto flex items-center gap-3 rounded-xl bg-brand px-3.5 py-2 text-sm font-medium text-brand-fg shadow-lg">
          <RefreshCw className="size-4" /> Une nouvelle version est disponible.
          <button onClick={() => pwa.applyUpdate()} className="rounded-lg bg-white/20 px-2.5 py-1 font-semibold hover:bg-white/30">Actualiser</button>
        </div>
      )}
      {showInstall && (
        <div className="pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm shadow-lg">
          <Download className="size-5 shrink-0 text-brand" />
          <span className="text-fg">
            {evt ? 'Installez RISE’ING sur cet appareil pour y accéder comme une application.' : 'Pour installer : touchez Partager puis « Sur l’écran d’accueil ».'}
          </span>
          {evt && <button onClick={async () => { await evt.prompt(); await evt.userChoice; setEvt(null) }} className="rounded-lg bg-brand px-3 py-1.5 font-semibold text-brand-fg hover:bg-brand-hover">Installer</button>}
          <button onClick={dismiss} aria-label="Fermer" className="rounded-md p-1 text-muted hover:bg-surface-2"><X className="size-4" /></button>
        </div>
      )}
    </div>
  )
}
