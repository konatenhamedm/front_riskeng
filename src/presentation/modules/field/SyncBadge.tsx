import { CloudOff, Loader2, RefreshCw, CheckCircle2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { flush, useSyncState } from '@/lib/fieldSync'
import { cn } from '@/lib/utils'

/** « Enregistré » · « En cours » · « À renvoyer » (CdC §2). */
export function SyncBadge() {
  const state = useSyncState()
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false)
    window.addEventListener('online', on); window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  const cfg = {
    saved: { label: 'Enregistré', icon: <CheckCircle2 className="size-4" />, cls: 'bg-ok-soft text-ok' },
    saving: { label: 'En cours', icon: <Loader2 className="size-4 animate-spin" />, cls: 'bg-info-soft text-info' },
    resend: { label: 'À renvoyer', icon: <CloudOff className="size-4" />, cls: 'bg-warn-soft text-warn' },
  }[state]
  return (
    <div className="flex items-center gap-2">
      {!online && <span className="rounded-full bg-bad-soft px-2.5 py-1 text-[11px] font-bold text-bad">Hors connexion</span>}
      <span role="status" aria-live="polite" className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold', cfg.cls)}>{cfg.icon}{cfg.label}</span>
      {state === 'resend' && <button onClick={() => void flush()} className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs font-bold text-brand hover:bg-surface-2"><RefreshCw className="size-3.5" />Renvoyer</button>}
    </div>
  )
}
