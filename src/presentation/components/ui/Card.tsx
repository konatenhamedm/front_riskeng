import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { KpiCard as FrontWebKpiCard } from '@/components/ui/page-components'

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('overflow-hidden rounded-2xl border border-line bg-surface shadow-card', className)} {...rest} />
}

export function CardHeader({ title, subtitle, action, className }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4', className)}>
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-semibold text-fg">{title}</h2>
        {subtitle && <p className="mt-0.5 truncate text-xs text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

const ACCENT = { brand: 'var(--brand)', ok: 'var(--ok)', warn: 'var(--warn)', bad: 'var(--bad)', info: 'var(--info)', pending: 'var(--pending)' }

/** Délègue au KpiCard du front-web. */
export function KpiCard({ label, value, hint, icon, tone = 'brand', loading }: {
  label: string; value: ReactNode; hint?: ReactNode; icon: ReactNode; tone?: keyof typeof ACCENT; loading?: boolean
}) {
  return <FrontWebKpiCard title={label} value={(loading ? '…' : value) as string | number} subtitle={typeof hint === 'string' ? hint : undefined} icon={icon} accent={ACCENT[tone]} />
}
