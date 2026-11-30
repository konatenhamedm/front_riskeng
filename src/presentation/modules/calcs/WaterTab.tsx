import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Droplets, Plus } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/api'
import { fmtDate } from '@/lib/format'
import type { WaterCheck } from '@/lib/types'
import { ActionButtons } from '@/components/ui/page-components'
import { Button } from '../../components/ui/Button'
import { CalcCell } from '../../components/ui/CalcCell'
import { Card, CardHeader } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { Input, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'

function WaterModal({ siteId, item, onClose }: { siteId: string; item: WaterCheck | null; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [f, setF] = useState({ measure_point: item?.measure_point ?? '', usable_volume_m3: item?.usable_volume_m3 ? String(Number(item.usable_volume_m3)) : '', flow_m3h: item?.flow_m3h != null ? String(Number(item.flow_m3h)) : '', limits: item?.limits ?? '', instrument_ref: item?.instrument_ref ?? '', measured_on: item?.measured_on ?? '' })
  const m = useMutation({
    mutationFn: () => { const body = { ...f, usable_volume_m3: f.usable_volume_m3 === '' ? null : f.usable_volume_m3, flow_m3h: f.flow_m3h === '' ? null : f.flow_m3h, measured_on: f.measured_on || null }; return item ? api.patch(`/protection/water/${item.id}/`, body) : api.post('/protection/water/', { mission_site: siteId, ...body }) },
    onSuccess: () => { toast.success('Relevé enregistré.'); qc.invalidateQueries({ queryKey: ['water'] }); onClose() }, onError: e => toast.error(e),
  })
  const set = (k: keyof typeof f, v: string) => setF(x => ({ ...x, [k]: v.replace(',', '.') }))
  return (
    <Modal open onClose={onClose} title={item ? 'Modifier le relevé' : 'Nouveau relevé d’autonomie en eau'} description="Autonomie (min) = 60 × volume utile (m³) / débit relevé (m³/h). Calcul bloqué si le débit est nul ou absent."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!f.measure_point.trim()} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <Input label="Point de mesure" value={f.measure_point} onChange={e => setF({ ...f, measure_point: e.target.value })} placeholder="Bassin incendie nord, poteau n°2…" />
        <div className="grid grid-cols-2 gap-3"><Input label="Volume utile (m³)" inputMode="decimal" value={f.usable_volume_m3} onChange={e => set('usable_volume_m3', e.target.value)} /><Input label="Débit relevé (m³/h)" inputMode="decimal" value={f.flow_m3h} onChange={e => set('flow_m3h', e.target.value)} /></div>
        <Textarea label="Limites de la mesure" value={f.limits} onChange={e => setF({ ...f, limits: e.target.value })} />
        <div className="grid grid-cols-2 gap-3"><Input label="Instrument" value={f.instrument_ref} onChange={e => setF({ ...f, instrument_ref: e.target.value })} /><Input label="Date" type="date" value={f.measured_on} onChange={e => setF({ ...f, measured_on: e.target.value })} /></div>
      </div>
    </Modal>
  )
}

export function WaterTab({ siteId, readOnly }: { siteId: string; readOnly: boolean }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [edit, setEdit] = useState<WaterCheck | 'new' | null>(null)
  const q = useQuery({ queryKey: ['water', siteId], queryFn: () => api.get<WaterCheck[]>('/protection/water/', { mission_site: siteId }) })
  const del = useMutation({ mutationFn: (w: WaterCheck) => api.del(`/protection/water/${w.id}/`), onSuccess: () => { toast.success('Relevé supprimé.'); qc.invalidateQueries({ queryKey: ['water'] }) }, onError: e => toast.error(e) })
  const cols: Column<WaterCheck>[] = [
    { key: 'p', header: 'Point de mesure', cell: w => <div><div className="font-semibold">{w.measure_point}</div>{w.limits && <div className="text-xs text-muted">Limites : {w.limits}</div>}</div> },
    { key: 'v', header: 'Volume · débit', cell: w => <span className="tabular-nums">{w.usable_volume_m3 != null ? `${Number(w.usable_volume_m3).toLocaleString('fr-FR')} m³` : <b className="text-warn">À compléter</b>} · {w.flow_m3h != null ? `${Number(w.flow_m3h).toLocaleString('fr-FR')} m³/h` : <b className="text-warn">À compléter</b>}</span> },
    { key: 'i', header: 'Instrument', className: 'hidden md:table-cell', cell: w => <span className="text-muted">{[w.instrument_ref, w.measured_on ? fmtDate(w.measured_on) : null].filter(Boolean).join(' · ') || '—'}</span> },
    { key: 'a', header: 'Autonomie', cell: w => <CalcCell calc={w.calc} /> },
    ...(readOnly ? [] : [{ key: 'x', header: 'Actions', align: 'right' as const, cell: (w: WaterCheck) => <ActionButtons onEdit={() => setEdit(w)} onDelete={() => del.mutate(w)} /> }]),
  ]
  return (
    <Card><CardHeader title="Autonomie en eau d’extinction" subtitle="Le point de mesure et ses limites accompagnent toujours le résultat." action={!readOnly && <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setEdit('new')}>Nouveau relevé</Button>} />
      <DataTable columns={cols} rows={q.data} rowKey={w => w.id} loading={q.isLoading} empty="Aucun relevé." />
      {edit && <WaterModal key={edit === 'new' ? 'new' : edit.id} siteId={siteId} item={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
      <p className="flex items-center gap-1.5 border-t border-line px-5 py-3 text-xs text-muted"><Droplets className="size-3.5" />Formule WATER_AUTONOMY modifiable par l’administrateur.</p></Card>
  )
}
