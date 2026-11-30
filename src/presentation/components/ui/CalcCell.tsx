import { fmtFCFA } from '@/lib/format'
import type { Calc } from '@/lib/types'

/** Affiche un résultat de calcul : valeur arrondie à l'affichage, « À compléter » avec les entrées manquantes, motif de blocage, erreur de formule. */
export function CalcCell({ calc, unit, tone }: { calc: Calc | null | undefined; unit?: string; tone?: 'plain' }) {
  if (!calc) return <span className="text-muted">—</span>
  const u = unit ?? calc.unit
  const tag = <span className="ml-1 text-[10px] font-normal text-subtle" title={`Formule ${calc.formula}, version ${calc.version}`}>v{calc.version}</span>
  if (calc.status === 'OK') {
    const text = u === 'FCFA' ? fmtFCFA(calc.value) : `${(calc.display ?? calc.value ?? '').toString().replace('.', ',')} ${u}`.trim()
    return <span className={tone === 'plain' ? '' : 'font-semibold tabular-nums'}>{text}{tag}</span>
  }
  if (calc.status === 'INCOMPLETE') return <span className="font-semibold text-warn" title={calc.message}>À compléter{calc.missing_labels.length ? <span className="block text-[11px] font-normal">{calc.missing_labels.join(', ')}</span> : null}</span>
  if (calc.status === 'BLOCKED') return <span className="text-xs font-semibold text-bad">{calc.message}</span>
  return <span className="text-xs font-semibold text-bad" title={calc.message}>Erreur de formule</span>
}
