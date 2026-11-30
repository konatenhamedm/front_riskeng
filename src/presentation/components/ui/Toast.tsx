import { CheckCircle2, Info, XCircle } from 'lucide-react'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Kind = 'success' | 'error' | 'info'
interface Toast { id: number; kind: Kind; message: string }
const Ctx = createContext<{ push: (kind: Kind, message: string) => void }>({ push: () => {} })

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([])
  const push = useCallback((kind: Kind, message: string) => {
    const id = Date.now() + Math.random()
    setItems(i => [...i, { id, kind, message }])
    setTimeout(() => setItems(i => i.filter(t => t.id !== id)), kind === 'error' ? 6000 : 3500)
  }, [])
  const value = useMemo(() => ({ push }), [push])
  const Icon = { success: CheckCircle2, error: XCircle, info: Info }
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-[calc(6.5rem+env(safe-area-inset-bottom))] right-4 z-[100] lg:bottom-4 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2" role="status" aria-live="polite">
        {items.map(t => {
          const I = Icon[t.kind]
          return (
            <div key={t.id} className="pointer-events-auto flex items-start gap-3 rounded-xl border border-line bg-surface p-3.5 shadow-xl animate-rise">
              <I className={cn('mt-0.5 size-5 shrink-0', t.kind === 'success' && 'text-ok', t.kind === 'error' && 'text-bad', t.kind === 'info' && 'text-info')} />
              <p className="text-sm font-medium">{t.message}</p>
            </div>
          )
        })}
      </div>
    </Ctx.Provider>
  )
}

export function useToast() {
  const { push } = useContext(Ctx)
  return useMemo(() => ({
    success: (m: string) => push('success', m),
    error: (e: unknown) => push('error', e instanceof Error ? e.message : String(e)),
    info: (m: string) => push('info', m),
  }), [push])
}
