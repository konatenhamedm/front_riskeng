import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { api, type Page } from '@/lib/api'
import { fmtDate } from '@/lib/format'
import type { AcceptedLimit, Report } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Input, Select, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { ReportStatusBadge } from './ReportStatusBadge'

const SCOPES: [string, string][] = [['GENERAL', 'Général'], ['CONTROL', 'Contrôle'], ['CAPITAL', 'Capitaux'], ['SCENARIO', 'Scénario'], ['ACTION', 'Action']]

/** Limites acceptées : consignées par le relecteur avant validation ; elles figurent dans le rapport et ne valident rien à la place des données. */
export function AcceptedLimitsCard({ siteId, canEdit }: { siteId: string; canEdit: boolean }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ scope: 'GENERAL', reference: '', description: '', reason: '' })
  const q = useQuery({ queryKey: ['accepted-limits', siteId], queryFn: () => api.get<AcceptedLimit[]>('/inspection/accepted-limits/', { mission_site: siteId }) })
  const add = useMutation({ mutationFn: () => api.post('/inspection/accepted-limits/', { mission_site: siteId, ...f }), onSuccess: () => { toast.success('Limite consignée.'); setOpen(false); setF({ scope: 'GENERAL', reference: '', description: '', reason: '' }); qc.invalidateQueries({ queryKey: ['accepted-limits'] }) }, onError: e => toast.error(e) })
  const del = useMutation({ mutationFn: (l: AcceptedLimit) => api.del(`/inspection/accepted-limits/${l.id}/`), onSuccess: () => qc.invalidateQueries({ queryKey: ['accepted-limits'] }), onError: e => toast.error(e) })
  if (!canEdit && !q.data?.length) return null
  return (
    <Card>
      <CardHeader title="Limites acceptées" subtitle="Points incomplets ou restrictions reconnus et motivés par le relecteur ; reprises dans « Périmètre et limites de visite »."
        action={canEdit && <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>Consigner</Button>} />
      <ul className="divide-y divide-line">{q.data?.map(l => (
        <li key={l.id} className="flex items-start gap-3 px-5 py-3 text-sm"><Badge>{SCOPES.find(s => s[0] === l.scope)?.[1] ?? l.scope}{l.reference ? ` · ${l.reference}` : ''}</Badge>
          <div className="min-w-0 flex-1"><div className="font-medium">{l.description}</div><div className="text-xs text-muted">Motif : {l.reason} — {l.accepted_by_name}, {fmtDate(l.created_at)}</div></div>
          {canEdit && <button aria-label="Retirer" onClick={() => del.mutate(l)} className="rounded-lg p-1.5 text-muted hover:bg-bad-soft hover:text-bad"><Trash2 className="size-4" /></button>}</li>))}
        {q.data?.length === 0 && <li className="px-5 py-4 text-sm text-muted">Aucune limite consignée.</li>}</ul>
      {open && (
        <Modal open onClose={() => setOpen(false)} title="Consigner une limite acceptée" description="Le motif est obligatoire."
          footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Annuler</Button><Button loading={add.isPending} disabled={!f.description.trim() || !f.reason.trim()} onClick={() => add.mutate()}>Consigner</Button></>}>
          <div className="space-y-4"><div className="grid grid-cols-2 gap-3"><Select label="Portée" value={f.scope} onChange={e => setF({ ...f, scope: e.target.value })}>{SCOPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
            <Input label="Référence" value={f.reference} onChange={e => setF({ ...f, reference: e.target.value })} placeholder="INC-04, Stocks, Scénario 1…" /></div>
            <Textarea label="Limite" value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /><Textarea label="Motif de l’acceptation" value={f.reason} onChange={e => setF({ ...f, reason: e.target.value })} /></div>
        </Modal>)}
    </Card>
  )
}

export function DossierReportsCard({ siteId }: { siteId: string }) {
  const q = useQuery({ queryKey: ['reports', 'site', siteId], queryFn: async () => (await api.get<Page<Report>>('/reporting/reports/', { mission_site: siteId, page_size: 20 })).results })
  if (!q.data?.length) return null
  return (
    <Card><CardHeader title="Rapports du dossier" subtitle="Brouillon et éditions publiées" />
      <ul className="divide-y divide-line">{q.data.map(r => <li key={r.id}><Link to="/rapports/$id" params={{ id: r.id }} className="flex flex-wrap items-center gap-2 px-5 py-3 text-sm hover:bg-surface-2"><span className="font-semibold">{r.version_no ? `Édition ${r.version_no}` : 'Brouillon'}</span><ReportStatusBadge status={r.status} /><span className="text-muted">arrêté {fmtDate(r.cutoff_date)}</span></Link></li>)}</ul></Card>
  )
}
