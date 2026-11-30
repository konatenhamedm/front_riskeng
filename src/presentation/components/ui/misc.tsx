import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { initials } from '@/lib/format'
import { mediaUrl } from '@/lib/media'
import { SubHeader } from '@/components/ui/page-components'

export function PageHeader({ title, subtitle, description, actions, icon, count }: { title: string; subtitle?: ReactNode; description?: string; actions?: ReactNode; icon?: ReactNode; count?: number }) {
  // SubHeader (front-web) attend une description texte ; un ReactNode (ex. indicateur « en direct ») est rendu dessous.
  return (
    <>
      <SubHeader title={title} icon={icon} count={count} description={description ?? (typeof subtitle === 'string' ? subtitle : undefined)} action={actions} />
      {typeof subtitle !== 'string' && subtitle && <div className="-mt-3 mb-4 px-1 text-xs font-medium text-gray-500">{subtitle}</div>}
    </>
  )
}

export function Avatar({ name, size = 'md', src }: { name: string; size?: 'sm' | 'md' | 'lg' | 'xl'; src?: string | null }) {
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360
  return (
    <span aria-hidden className={cn('inline-flex shrink-0 items-center justify-center rounded-xl font-bold text-white shadow-sm', size === 'sm' && 'size-7 text-[10px]', size === 'md' && 'size-9 text-xs', size === 'lg' && 'size-12 text-base', size === 'xl' && 'size-24 text-2xl')}
      style={{ background: `linear-gradient(135deg, hsl(${200 + (hue % 40)} 75% 45%), hsl(${215 + (hue % 30)} 70% 28%))` }}>
      {src ? <img src={mediaUrl(src)} alt="" loading="lazy" className="size-full rounded-[inherit] object-cover" /> : initials(name)}
    </span>
  )
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-xl border border-line bg-surface-2 p-1">
      {options.map(o => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={cn('rounded-lg px-3 py-1.5 text-xs font-bold transition-all', value === o.value ? 'bg-[#0b5f83] text-white shadow-sm' : 'text-muted hover:text-fg')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <span role="status" aria-label="Chargement" className={cn('inline-block size-5 animate-spin rounded-full border-2 border-line border-t-[#2a7791]', className)} />
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-bad/30 bg-bad-soft p-4 text-sm text-bad">
      {error instanceof Error ? error.message : 'Erreur de chargement.'}
      {onRetry && <button onClick={onRetry} className="ml-2 font-bold underline">Réessayer</button>}
    </div>
  )
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-end gap-3 border-b border-emerald-900/10 bg-surface-2 px-5 py-3.5">{children}</div>
}
