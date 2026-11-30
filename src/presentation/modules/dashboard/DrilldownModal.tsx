import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { ExternalLink } from 'lucide-react'
import { api } from '@/lib/api'
import { fmtDate, fmtFCFA } from '@/lib/format'
import type { DrillResult } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { PriorityBadge } from '../../components/ui/PriorityBadge'
import { ErrorState } from '../../components/ui/misc'

/** Un clic sur un indicateur ouvre les lignes qui le composent, chacune avec un lien vers sa fiche. */
export function DrilldownModal({ indicator, params, onClose }: { indicator: string; params: Record<string, string>; onClose: () => void }) {
  const nav = useNavigate()
  const q = useQuery({ queryKey: ['drilldown', indicator, params], queryFn: () => api.get<DrillResult>('/quality/drilldown/', { indicator, ...params }) })
  const d = q.data
  const go = (fn: () => void) => { onClose(); fn() }
  const open = (r: Record<string, any>) => {
    if (d?.kind === 'controls') go(() => nav({ to: '/dossiers/$id/saisie', params: { id: r.site_id }, search: { control: r.id } }))
    else if (d?.kind === 'actions') go(() => nav({ to: '/actions', search: { mission_site: r.site_id, priority: undefined, status: undefined, overdue: undefined } }))
    else go(() => nav({ to: '/dossiers/$id/calculs', params: { id: r.site_id } }))
  }
  return (
    <Modal open onClose={onClose} size="4xl" title={d ? `${d.label} (${d.count})` : 'Détail de l’indicateur'} description="Chaque ligne ouvre sa fiche."
      footer={<Button variant="secondary" onClick={onClose}>Fermer</Button>}>
      {q.isLoading && <p className="text-sm text-muted">Chargement…</p>}
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {d && d.count === 0 && <p className="text-sm text-muted">Aucune ligne.</p>}
      {d && d.count > 0 && (
        <div className="max-h-[60vh] overflow-auto rounded-xl border border-line">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface-2 text-[11px] uppercase text-muted"><tr>
              <th className="px-3 py-2 text-left">Site</th>
              {d.kind === 'controls' && <><th className="px-3 py-2 text-left">Contrôle</th><th className="px-3 py-2 text-left">Appréciation</th><th className="px-3 py-2 text-left">État</th><th className="px-3 py-2 text-left">Priorité</th></>}
              {d.kind === 'actions' && <><th className="px-3 py-2 text-left">Action</th><th className="px-3 py-2 text-left">Priorité</th><th className="px-3 py-2 text-left">État</th><th className="px-3 py-2 text-left">Échéance</th></>}
              {d.kind === 'capitals' && <><th className="px-3 py-2 text-left">Ligne</th><th className="px-3 py-2 text-left">Catégorie</th><th className="px-3 py-2 text-right">Valeur</th></>}
              {d.kind === 'scenarios' && <><th className="px-3 py-2 text-left">Scénario</th><th className="px-3 py-2 text-right">DM nets</th><th className="px-3 py-2 text-right">PE</th><th className="px-3 py-2 text-right">Total</th></>}
              <th /></tr></thead>
            <tbody>{d.rows.map((r, i) => (
              <tr key={r.id ?? i} className="border-t border-line align-top">
                <td className="px-3 py-2 font-medium">{r.site}</td>
                {d.kind === 'controls' && <><td className="px-3 py-2"><Badge tone="brand">{r.code}</Badge><div className="mt-1 text-xs text-muted">{r.question}</div></td><td className="px-3 py-2">{r.rating_label}</td>
                  <td className="px-3 py-2">{r.status_label}{r.missing.length > 0 && <div className="text-[11px] text-warn">manque : {r.missing.join(', ')}</div>}</td><td className="px-3 py-2">{r.priority ? <PriorityBadge priority={r.priority} /> : '—'}</td></>}
                {d.kind === 'actions' && <><td className="px-3 py-2"><Badge tone="brand">{r.code}</Badge><div className="mt-1 text-xs text-muted">{r.expected_result}</div></td><td className="px-3 py-2"><PriorityBadge priority={r.priority} /></td>
                  <td className="px-3 py-2">{r.status_label}{r.closed_after_visit && <div className="text-[11px] text-info">clôturée après la visite</div>}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{fmtDate(r.due)}<div className="text-[11px] text-muted">{r.due_basis === 'AGREED' ? 'convenue' : 'cible'}</div>{r.overdue && <Badge tone="bad">+{r.days_late} j</Badge>}</td></>}
                {d.kind === 'capitals' && <><td className="px-3 py-2">{r.name}{!r.included && <Badge className="ml-2">Hors capital</Badge>}</td><td className="px-3 py-2 text-muted">{r.category}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.status === 'OK' ? fmtFCFA(r.value) : <span className="text-warn">À compléter</span>}</td></>}
                {d.kind === 'scenarios' && <><td className="px-3 py-2">{r.name}{r.validated ? <Badge className="ml-2" tone="ok">Validé</Badge> : <Badge className="ml-2" tone="warn">Non validé</Badge>}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{fmtFCFA(r.dm_nets)}</td><td className="px-3 py-2 text-right tabular-nums">{fmtFCFA(r.pe_total)}</td><td className="px-3 py-2 text-right font-semibold tabular-nums">{fmtFCFA(r.total)}</td></>}
                <td className="px-3 py-2 text-right"><button onClick={() => open(r)} aria-label="Ouvrir la fiche" className="rounded-lg p-1.5 text-brand hover:bg-brand-soft"><ExternalLink className="size-4" /></button></td></tr>))}</tbody>
          </table>
        </div>
      )}
    </Modal>
  )
}
