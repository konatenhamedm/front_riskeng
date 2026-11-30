import { PRIORITY_LABEL } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Pastille de priorité aux couleurs du barème (P1 rouge · P2 orange · P3 jaune · P4 bleu) — toujours accompagnée de son libellé. */
export function PriorityBadge({ priority, className }: { priority: string; className?: string }) {
  if (!priority) return <span className="text-xs text-muted">—</span>
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold', className)}
      style={{ background: `color-mix(in srgb, var(--${priority.toLowerCase()}) 16%, transparent)`, color: `color-mix(in srgb, var(--${priority.toLowerCase()}) 78%, var(--fg))` }}>
      <span className="size-2 rounded-full" style={{ background: `var(--${priority.toLowerCase()})` }} />{PRIORITY_LABEL[priority] ?? priority}
    </span>
  )
}
