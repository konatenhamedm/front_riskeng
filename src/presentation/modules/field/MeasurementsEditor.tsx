import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { optimistic, writeOrQueue } from '@/lib/offlineWrites'
import type { Control, Measurement } from '@/lib/types'
import { Button } from '../../components/ui/Button'
import { useToast } from '../../components/ui/Toast'

const cell = 'w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-sm focus:border-brand focus:outline-none disabled:opacity-60'

/** Essai documenté : valeurs requises et mesurées, unité, référence de l'instrument. Un 0 saisi est une valeur. */
export function MeasurementsEditor({ control, readOnly }: { control: Control; readOnly: boolean }) {
  const qc = useQueryClient()
  const toast = useToast()
  const refresh = () => { qc.invalidateQueries({ queryKey: ['controls', control.mission_site] }); qc.invalidateQueries({ queryKey: ['summary', control.mission_site] }) }
  const site = control.mission_site
  // Hors connexion : la mesure porte son id avant d'exister sur le serveur, puis est éditable/supprimable immédiatement.
  const add = useMutation({
    mutationFn: () => { const m: Measurement = { id: crypto.randomUUID(), control: control.id, label: 'Mesure', required_value: null, measured_value: null, unit: '', instrument_ref: '' }
      return writeOrQueue({ phase: 1, method: 'POST', path: `/inspection/controls/${control.id}/measurements/`, body: { id: m.id, label: m.label }, siteId: site, label: `Mesure de ${control.code}` }, optimistic.addMeasurement(site, m)) },
    onError: e => toast.error(e),
  })
  const save = useMutation({
    mutationFn: ({ m, f }: { m: Measurement; f: Partial<Measurement> }) => writeOrQueue({ phase: 1, method: 'PATCH', path: `/inspection/measurements/${m.id}/`, body: f, siteId: site, label: `Mesure « ${m.label} »` }, optimistic.editMeasurement(site, m.id, f)),
    onSuccess: refresh, onError: e => toast.error(e),
  })
  const del = useMutation({ mutationFn: (m: Measurement) => writeOrQueue({ phase: 1, method: 'DELETE', path: `/inspection/measurements/${m.id}/`, siteId: site, label: `Suppression de « ${m.label} »` }, optimistic.removeMeasurement(site, m.id)), onError: e => toast.error(e) })
  const field = (m: Measurement, k: keyof Measurement, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input className={cell} disabled={readOnly} defaultValue={(m[k] as string | null) ?? ''} aria-label={String(k)} {...props}
      onBlur={e => { const v = e.target.value; if (v !== ((m[k] as string | null) ?? '')) save.mutate({ m, f: { [k]: v === '' && (k === 'required_value' || k === 'measured_value') ? null : v } }) }} />
  )
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between"><span className="text-[13px] font-medium">Mesures de l’essai</span>
        {!readOnly && <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" />} loading={add.isPending} onClick={() => add.mutate()}>Ajouter</Button>}</div>
      {control.measurements.length === 0 && <p className="text-xs text-muted">Aucune mesure. Un essai documenté conserve valeurs requise et mesurée, unité et instrument.</p>}
      {control.measurements.map(m => (
        <div key={m.id} className="grid grid-cols-2 gap-2 rounded-xl border border-line p-2.5 sm:grid-cols-[1.4fr_1fr_1fr_0.7fr_1.2fr_auto]">
          <div className="col-span-2 sm:col-span-1"><label className="text-[10px] font-bold uppercase text-muted">Libellé</label>{field(m, 'label')}</div>
          <div><label className="text-[10px] font-bold uppercase text-muted">Requis</label>{field(m, 'required_value', { inputMode: 'decimal' })}</div>
          <div><label className="text-[10px] font-bold uppercase text-muted">Mesuré</label>{field(m, 'measured_value', { inputMode: 'decimal' })}</div>
          <div><label className="text-[10px] font-bold uppercase text-muted">Unité</label>{field(m, 'unit')}</div>
          <div><label className="text-[10px] font-bold uppercase text-muted">Instrument</label>{field(m, 'instrument_ref', { placeholder: 'Réf. / n° de série' })}</div>
          {!readOnly && <button onClick={() => del.mutate(m)} aria-label="Supprimer la mesure" className="self-end rounded-lg p-2 text-muted hover:bg-bad-soft hover:text-bad"><Trash2 className="size-4" /></button>}
        </div>
      ))}
    </div>
  )
}
