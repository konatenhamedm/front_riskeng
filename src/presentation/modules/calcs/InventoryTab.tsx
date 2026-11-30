import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/api'
import { fmtDate } from '@/lib/format'
import type { BuildingLine, EquipmentLine, InventoryBase, StockLine, Zone } from '@/lib/types'
import { ActionButtons } from '@/components/ui/page-components'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { CalcCell } from '../../components/ui/CalcCell'
import { Card, CardHeader } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { Input, Select, Textarea, Toggle } from '../../components/ui/Field'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'

export type Kind = 'buildings' | 'equipment' | 'stocks'
type Field = { key: string; label: string; type: 'text' | 'number' | 'date' | 'select' | 'bool' | 'area'; options?: [string, string][]; hint?: string; wide?: boolean }
const OWNERSHIP: [string, string][] = [['OWN', 'Propre'], ['THIRD_PARTY', 'Bien de tiers']]
const COMMON: Field[] = [
  { key: 'name', label: 'Désignation', type: 'text', wide: true }, { key: 'ownership', label: 'Propriété', type: 'select', options: OWNERSHIP },
]
const TAIL: Field[] = [
  { key: 'source', label: 'Source du chiffre', type: 'text', wide: true, hint: 'Devis, facture, expert, déclaration du client…' }, { key: 'price_date', label: 'Date du prix', type: 'date' },
  { key: 'assumptions', label: 'Hypothèses', type: 'area', wide: true }, { key: 'included_in_capital', label: 'Inclus dans le capital', type: 'bool', wide: true },
]
const CONFIG: Record<Kind, { title: string; subtitle: string; fields: Field[]; formula: string }> = {
  buildings: { title: 'Bâtiments', formula: 'Surface retenue × coût unitaire de reconstruction + coûts annexes', subtitle: 'Valeur de reconstruction ; précisez la base, la TVA et les exclusions.', fields: [...COMMON,
    { key: 'retained_surface_m2', label: 'Surface retenue (m²)', type: 'number' }, { key: 'unit_rebuild_cost', label: 'Coût unitaire de reconstruction (FCFA/m²)', type: 'number' },
    { key: 'ancillary_costs', label: 'Coûts annexes (FCFA)', type: 'number', hint: 'Vide = 0. Zéro est une valeur.' }, { key: 'basis', label: 'Base', type: 'text', hint: 'Ex. reconstruction à neuf' },
    { key: 'vat_included', label: 'TVA incluse', type: 'select', options: [['', 'Non précisé'], ['true', 'Oui (TTC)'], ['false', 'Non (HT)']] }, { key: 'exclusions', label: 'Exclusions', type: 'area', wide: true }, ...TAIL] },
  equipment: { title: 'Équipements', formula: 'Quantité × prix unitaire en devise × FCFA par unité de devise + frais annexes', subtitle: 'Documentez la source et la date du change.', fields: [...COMMON,
    { key: 'quantity', label: 'Quantité', type: 'number' }, { key: 'unit_price_fx', label: 'Prix unitaire (devise)', type: 'number' }, { key: 'currency', label: 'Devise', type: 'text', hint: 'XOF = FCFA (change 1 implicite)' },
    { key: 'fx_rate', label: 'FCFA pour 1 unité de devise', type: 'number' }, { key: 'fx_source', label: 'Source du change', type: 'text' }, { key: 'fx_date', label: 'Date du change', type: 'date' },
    { key: 'ancillary_fcfa', label: 'Frais annexes totaux (FCFA)', type: 'number' }, ...TAIL] },
  stocks: { title: 'Stocks', formula: 'Quantité × coût unitaire (jour de visite et pointe calculés séparément, une seule base retenue)', subtitle: 'Distinguez stocks propres et biens de tiers.', fields: [...COMMON,
    { key: 'quantity', label: 'Quantité', type: 'number' }, { key: 'unit_cost_visit', label: 'Coût unitaire au jour de visite (FCFA)', type: 'number' }, { key: 'unit_cost_peak', label: 'Coût unitaire en pointe (FCFA)', type: 'number' },
    { key: 'retained_basis', label: 'Base retenue', type: 'select', options: [['VISIT_DAY', 'Jour de visite'], ['PEAK', 'Pointe']] }, ...TAIL] },
}
const DEFAULTS: Record<string, unknown> = { ownership: 'OWN', included_in_capital: true, currency: 'XOF', retained_basis: 'VISIT_DAY' }

type Line = BuildingLine | EquipmentLine | StockLine

function LineModal({ kind, siteId, line, zones, onClose }: { kind: Kind; siteId: string; line: Line | null; zones: Zone[]; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const cfg = CONFIG[kind]
  const init: Record<string, unknown> = {}
  for (const f of cfg.fields) { const v = (line as unknown as Record<string, unknown> | null)?.[f.key] ?? DEFAULTS[f.key] ?? (f.type === 'bool' ? false : ''); init[f.key] = f.key === 'vat_included' ? (v === null || v === '' ? '' : String(v)) : v ?? '' }
  const [f, setF] = useState<Record<string, unknown>>({ ...init, zone: line?.zone ?? '' })
  const m = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = {}
      for (const fld of cfg.fields) {
        const v = f[fld.key]
        body[fld.key] = fld.type === 'number' || fld.type === 'date' ? (v === '' ? null : v) : fld.key === 'vat_included' ? (v === '' ? null : v === 'true') : v
      }
      body.zone = f.zone || null
      return line ? api.patch(`/valuation/${kind}/${line.id}/`, body) : api.post(`/valuation/${kind}/`, { mission_site: siteId, ...body })
    },
    onSuccess: () => { toast.success('Ligne enregistrée.'); ['inventory', 'capitals'].forEach(k => qc.invalidateQueries({ queryKey: [k] })); onClose() }, onError: e => toast.error(e),
  })
  const set = (k: string, v: unknown) => setF(x => ({ ...x, [k]: v }))
  return (
    <Modal open onClose={onClose} size="lg" title={line ? `Modifier ${line.name}` : `Nouvelle ligne — ${cfg.title}`} description={`Calcul : ${cfg.formula}.`}
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!String(f.name ?? '').trim()} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        {cfg.fields.map(fld => {
          const wrap = fld.wide ? 'sm:col-span-2' : ''
          if (fld.type === 'bool') return <div key={fld.key} className={wrap}><Toggle checked={!!f[fld.key]} onChange={v => set(fld.key, v)} label={fld.label} hint="Une ligne non incluse n’entre pas dans l’agrégat du capital." /></div>
          if (fld.type === 'select') return <div key={fld.key} className={wrap}><Select label={fld.label} value={String(f[fld.key] ?? '')} onChange={e => set(fld.key, e.target.value)}>{fld.options!.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></div>
          if (fld.type === 'area') return <div key={fld.key} className={wrap}><Textarea label={fld.label} value={String(f[fld.key] ?? '')} onChange={e => set(fld.key, e.target.value)} /></div>
          return <div key={fld.key} className={wrap}><Input label={fld.label} hint={fld.hint} type={fld.type === 'date' ? 'date' : 'text'} inputMode={fld.type === 'number' ? 'decimal' : undefined}
            value={String(f[fld.key] ?? '')} onChange={e => set(fld.key, e.target.value.replace(fld.type === 'number' ? ',' : '', fld.type === 'number' ? '.' : ''))} /></div>
        })}
        <div className="sm:col-span-2"><Select label="Zone ou actif" value={String(f.zone ?? '')} onChange={e => set('zone', e.target.value)}><option value="">— Non rattaché —</option>{zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}</Select></div>
      </div>
    </Modal>
  )
}

export function InventoryTab({ kind, siteId, readOnly }: { kind: Kind; siteId: string; readOnly: boolean }) {
  const toast = useToast()
  const qc = useQueryClient()
  const cfg = CONFIG[kind]
  const [editing, setEditing] = useState<Line | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Line | null>(null)
  const q = useQuery({ queryKey: ['inventory', kind, siteId], queryFn: () => api.get<Line[]>(`/valuation/${kind}/`, { mission_site: siteId }) })
  const zones = useQuery({ queryKey: ['zones', siteId], queryFn: () => api.get<Zone[]>('/inspection/zones/', { mission_site: siteId }) })
  const del = useMutation({ mutationFn: (l: Line) => api.del(`/valuation/${kind}/${l.id}/`), onSuccess: () => { toast.success('Ligne supprimée.'); setDeleting(null); ['inventory', 'capitals'].forEach(k => qc.invalidateQueries({ queryKey: [k] })) }, onError: e => { toast.error(e); setDeleting(null) } })
  const num = (v: string | null) => v == null ? <span className="text-xs font-semibold text-warn">À compléter</span> : Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 4 })
  const own = (l: InventoryBase) => <div className="flex flex-wrap gap-1">{l.ownership === 'THIRD_PARTY' && <Badge tone="warn">Tiers</Badge>}{!l.included_in_capital && <Badge>Hors capital</Badge>}</div>

  const base: Column<Line>[] = [{ key: 'n', header: 'Désignation', cell: l => <div><div className="font-semibold">{l.name}</div><div className="text-xs text-muted">{[l.zone_name, l.source, l.price_date ? fmtDate(l.price_date) : null].filter(Boolean).join(' · ') || '—'}</div>{own(l)}</div> }]
  const specific: Column<Line>[] = kind === 'buildings' ? [
    { key: 's', header: 'Surface', cell: l => num((l as BuildingLine).retained_surface_m2) }, { key: 'c', header: 'Coût unitaire', className: 'hidden md:table-cell', cell: l => num((l as BuildingLine).unit_rebuild_cost) },
    { key: 'a', header: 'Annexes', className: 'hidden lg:table-cell', cell: l => num((l as BuildingLine).ancillary_costs) }] : kind === 'equipment' ? [
    { key: 'q', header: 'Quantité × prix', cell: l => <span>{num((l as EquipmentLine).quantity)} × {num((l as EquipmentLine).unit_price_fx)} {(l as EquipmentLine).currency}</span> },
    { key: 'f', header: 'Change', className: 'hidden md:table-cell', cell: l => (l as EquipmentLine).fx_rate ? num((l as EquipmentLine).fx_rate) : (l as EquipmentLine).currency.toUpperCase() === 'XOF' ? '1 (FCFA)' : <span className="text-xs font-semibold text-warn">À compléter</span> }] : [
    { key: 'q', header: 'Quantité', cell: l => num((l as StockLine).quantity) },
    { key: 'b', header: 'Bases', className: 'hidden md:table-cell', cell: l => { const s = l as StockLine; return <div className="text-xs"><div className={s.retained_basis === 'VISIT_DAY' ? 'font-bold' : 'text-muted'}>Visite : <CalcCell calc={s.calc.visit_day} tone="plain" /></div><div className={s.retained_basis === 'PEAK' ? 'font-bold' : 'text-muted'}>Pointe : <CalcCell calc={s.calc.peak} tone="plain" /></div></div> } }]
  const columns: Column<Line>[] = [...base, ...specific, { key: 'v', header: kind === 'stocks' ? 'Valeur retenue' : 'Valeur', cell: l => <CalcCell calc={l.calc} /> },
    ...(readOnly ? [] : [{ key: 'x', header: 'Actions', align: 'right' as const, cell: (l: Line) => <ActionButtons onEdit={() => setEditing(l)} onDelete={() => setDeleting(l)} /> }])]
  return (
    <Card>
      <CardHeader title={cfg.title} subtitle={cfg.subtitle} action={!readOnly && <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>Ajouter</Button>} />
      <p className="border-b border-line bg-surface-2 px-5 py-2 text-xs text-muted">Formule en vigueur : {cfg.formula}. Modifiable par l’administrateur (Formules et barèmes).</p>
      <DataTable columns={columns} rows={q.data} rowKey={l => l.id} loading={q.isLoading} empty="Aucune ligne." />
      {editing && <LineModal key={editing === 'new' ? 'new' : editing.id} kind={kind} siteId={siteId} line={editing === 'new' ? null : editing} zones={zones.data ?? []} onClose={() => setEditing(null)} />}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} danger title="Supprimer cette ligne ?" confirmLabel="Supprimer" loading={del.isPending} message={<>{deleting?.name} sera retirée de l’inventaire ; la validation de la catégorie sera retirée.</>} onConfirm={() => deleting && del.mutate(deleting)} />
    </Card>
  )
}
