import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, BadgeCheck, Scale } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/api'
import { fmtDate, fmtFCFA } from '@/lib/format'
import type { CapitalCategory, CapitalsResponse } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { CalcCell } from '../../components/ui/CalcCell'
import { Card, CardHeader, KpiCard } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { ErrorState } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'

function Declared({ cat, siteId, disabled }: { cat: CapitalCategory; siteId: string; disabled: boolean }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [v, setV] = useState(cat.declared == null ? '' : String(Number(cat.declared)))
  const save = useMutation({ mutationFn: (declared: string | null) => api.patch(`/valuation/capitals/${cat.category}/?mission_site=${siteId}`, { declared }), onSuccess: () => qc.invalidateQueries({ queryKey: ['capitals'] }), onError: e => toast.error(e) })
  return <input inputMode="decimal" aria-label={`Valeur déclarée — ${cat.label}`} disabled={disabled} value={v} placeholder="À compléter" className="w-36 rounded-lg border border-line bg-surface px-2 py-1.5 text-right text-sm tabular-nums focus:border-brand focus:outline-none disabled:opacity-60"
    onChange={e => setV(e.target.value.replace(',', '.'))} onBlur={() => { if (v !== (cat.declared == null ? '' : String(Number(cat.declared)))) save.mutate(v === '' ? null : v) }} />
}

export function CapitalsTab({ siteId, readOnly, isManager }: { siteId: string; readOnly: boolean; isManager: boolean }) {
  const toast = useToast()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['capitals', siteId], queryFn: () => api.get<CapitalsResponse>('/valuation/capitals/', { mission_site: siteId }) })
  const patch = useMutation({ mutationFn: ({ c, body }: { c: CapitalCategory; body: Record<string, unknown> }) => api.patch(`/valuation/capitals/${c.category}/?mission_site=${siteId}`, body), onSuccess: () => qc.invalidateQueries({ queryKey: ['capitals'] }), onError: e => toast.error(e) })
  const validate = useMutation({ mutationFn: (c: CapitalCategory) => api.post(`/valuation/capitals/${c.category}/validate/?mission_site=${siteId}`), onSuccess: () => { toast.success('Valeur validée : instantané figé avec les versions de formules utilisées.'); qc.invalidateQueries({ queryKey: ['capitals'] }) }, onError: e => toast.error(e) })
  const t = q.data?.totals

  const columns: Column<CapitalCategory>[] = [
    { key: 'c', header: 'Catégorie', cell: c => <div><div className="font-semibold">{c.label}</div><div className="text-xs text-muted">{c.included_count}/{c.line_count} ligne(s) incluse(s){c.incomplete_count > 0 && <span className="font-semibold text-warn"> · {c.incomplete_count} à compléter</span>}</div></div> },
    { key: 's', header: 'Sous-total disponible', className: 'hidden md:table-cell', cell: c => <span className="tabular-nums">{fmtFCFA(c.subtotal_available)}</span> },
    { key: 'e', header: 'Évalué', cell: c => c.evaluation_status === 'COMPLETE' ? <span className="font-semibold tabular-nums">{fmtFCFA(c.evaluated)}</span> : c.evaluation_status === 'EMPTY' ? <span className="text-xs text-muted">Aucune ligne</span> : <Badge tone="warn">Évaluation incomplète</Badge> },
    { key: 'd', header: 'Déclaré', cell: c => <Declared key={`${c.category}-${c.declared}`} cat={c} siteId={siteId} disabled={readOnly} /> },
    { key: 'g', header: 'Écart (déclaré − évalué)', cell: c => c.gap ? <CalcCell calc={c.gap} /> : <span className="text-xs text-muted">—</span> },
    { key: 'p', header: 'Écart relatif', cell: c => c.gap_pct ? <CalcCell calc={c.gap_pct} unit="%" /> : <span className="text-xs text-muted">—</span> },
    { key: 'k', header: 'Contrôles', cell: c => (
      <div className="space-y-1 text-xs">
        <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-[var(--brand)]" disabled={readOnly || !isManager} checked={c.is_reviewed} onChange={e => patch.mutate({ c, body: { is_reviewed: e.target.checked } })} />Inventaire revu</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-[var(--brand)]" disabled={readOnly} checked={c.bases_comparable === true} onChange={e => patch.mutate({ c, body: { bases_comparable: e.target.checked } })} />Bases comparables</label>
      </div>) },
    { key: 'v', header: 'Valeur validée', cell: c => c.validated_value != null ? (
      <div><div className="flex items-center gap-1 font-semibold text-ok"><BadgeCheck className="size-4" />{fmtFCFA(c.validated_value)}</div>
        <div className="text-[11px] text-muted" title="Versions de formules utilisées à la validation">{Object.entries(c.validated_formulas).map(([k, v]) => `${k} v${v}`).join(' · ')}</div>
        {c.stale && <Badge tone="warn">Formule modifiée depuis</Badge>}</div>) : (
      <div className="space-y-1">{isManager && !readOnly && <Button size="sm" variant="secondary" disabled={!c.can_validate} loading={validate.isPending} onClick={() => validate.mutate(c)}>Valider</Button>}
        {c.blockers.length > 0 && <ul className="max-w-[220px] list-inside list-disc text-[11px] text-muted">{c.blockers.map(b => <li key={b}>{b}</li>)}</ul>}</div>) },
  ]
  return (
    <div className="space-y-4">
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Sous-total disponible" value={t ? fmtFCFA(t.subtotal_available) : '…'} hint="lignes incluses et chiffrées" icon={<Scale className="size-5" />} />
        <KpiCard label="Évalué" value={t ? (t.evaluated != null ? fmtFCFA(t.evaluated) : 'Incomplet') : '…'} hint={t?.incomplete_categories.length ? `${t.incomplete_categories.length} catégorie(s) à compléter` : 'toutes catégories chiffrées'} icon={<AlertTriangle className="size-5" />} tone={t?.is_complete ? 'ok' : 'warn'} />
        <KpiCard label="Déclaré" value={t ? (t.declared != null ? fmtFCFA(t.declared) : 'À compléter') : '…'} hint="par le client" icon={<Scale className="size-5" />} tone="info" />
        <KpiCard label="Écart global" value={t?.gap?.status === 'OK' ? fmtFCFA(t.gap.value) : t?.gap ? 'À compléter' : '—'} hint={t?.gap_pct?.display ? `${t.gap_pct.display.replace('.', ',')} %` : undefined} icon={<BadgeCheck className="size-5" />} tone="brand" />
      </div>
      <Card><CardHeader title="Rapprochement déclaré / évalué" subtitle="Écart = déclaré − évalué ; écart relatif = écart / évalué (si évalué > 0). Seules les lignes incluses sont agrégées ; une valeur n’est validée que si l’inventaire est complet, chiffré et revu." />
        <DataTable columns={columns} rows={q.data?.categories} rowKey={c => c.category} loading={q.isLoading} />
        {t && t.validated !== '0' && <p className="px-5 py-3 text-sm text-muted">Total des valeurs validées : <b className="text-fg">{fmtFCFA(t.validated)}</b></p>}</Card>
    </div>
  )
}
