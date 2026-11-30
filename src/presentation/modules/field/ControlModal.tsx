import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ChevronLeft, ChevronRight, ChevronsRight, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'
import { hasPendingFor, queuePatch } from '@/lib/fieldSync'
import { COMPLETENESS, fmtDate, PRIORITY_COLOR, RATING } from '@/lib/format'
import { MODE_LABEL, type Control, type Evidence, type PriorityCode, type Rating, type VerificationMode, type Zone } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input, Select, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { EvidencePanel } from './EvidencePanel'
import { MeasurementsEditor } from './MeasurementsEditor'
import { optimistic, writeOrQueue } from '@/lib/offlineWrites'
import { ActionFormModal } from '../actions/ActionFormModal'
import { ActionDetailModal } from '../actions/ActionDetailModal'
import { useUser } from '@/lib/auth'
import { useQuery } from '@tanstack/react-query'
import { ACTION_STATUS } from '@/lib/format'
import type { Action } from '@/lib/types'

const PRIORITIES: { v: PriorityCode; label: string }[] = [
  { v: 'P1', label: 'P1 · rouge — jour même' }, { v: 'P2', label: 'P2 · orange — 30 jours' }, { v: 'P3', label: 'P3 · jaune — 90 jours' }, { v: 'P4', label: 'P4 · bleu — 180 jours' },
]
const RATINGS = Object.keys(RATING) as Rating[]
const TEXT_FIELDS = new Set(['finding', 'na_reason', 'asset_ref'])

export function ControlModal({ control, controls, evidences, zones, readOnly, onClose, onOpen }: {
  control: Control; controls: Control[]; evidences: Evidence[]; zones: Zone[]; readOnly: boolean; onClose: () => void; onOpen: (id: string) => void
}) {
  const toast = useToast()
  const qc = useQueryClient()
  const [local, setLocal] = useState<Record<string, unknown>>({})
  const me = useUser()
  const [newZone, setNewZone] = useState('')
  const [actionForm, setActionForm] = useState(false)
  const [openAction, setOpenAction] = useState<string | null>(null)
  const [linkId, setLinkId] = useState('')
  const siteActions = useQuery({ queryKey: ['actions', 'site', control.mission_site], queryFn: () => api.get<{ results: Action[] }>('/actions/', { mission_site: control.mission_site, page_size: 200 }) })
  const link = useMutation({ mutationFn: (a: Action) => api.patch(`/actions/${a.id}/`, { controls: [...a.controls.map(c => c.id), control.id] }),
    onSuccess: () => { setLinkId(''); toast.success('Constat rattaché à l’action.'); ['actions', 'controls', 'summary'].forEach(k => qc.invalidateQueries({ queryKey: [k] })) }, onError: e => toast.error(e) })
  const timer = useRef<number | undefined>(undefined)
  const pending = useRef<Record<string, unknown>>({})
  const latest = useRef(control)
  latest.current = control
  const v = { ...control, ...local } as Control & Record<string, unknown>

  const commit = () => {
    window.clearTimeout(timer.current)
    if (Object.keys(pending.current).length) { queuePatch(latest.current, pending.current); pending.current = {} }
  }
  const change = (fields: Record<string, unknown>) => {
    setLocal(l => ({ ...l, ...fields }))
    pending.current = { ...pending.current, ...fields }
    window.clearTimeout(timer.current)
    if (Object.keys(fields).every(k => TEXT_FIELDS.has(k))) timer.current = window.setTimeout(commit, 700)   // texte : enregistrement différé
    else commit()
  }
  useEffect(() => () => commit(), [])                                                                          // fermeture / changement de fiche : rien n'est perdu
  useEffect(() => { if (!hasPendingFor(control.id) && !Object.keys(pending.current).length) setLocal({}) }, [control.version])

  const addZone = useMutation({     // fonctionne hors connexion : la zone porte son id avant d'exister sur le serveur
    mutationFn: async () => {
      const z: Zone = { id: crypto.randomUUID(), mission_site: control.mission_site, name: newZone.trim(), kind: 'ZONE' }
      await writeOrQueue({ phase: 1, method: 'POST', path: '/inspection/zones/', body: { id: z.id, mission_site: z.mission_site, name: z.name }, siteId: z.mission_site, label: `Zone « ${z.name} »` }, optimistic.zone(z))
      return z
    },
    onSuccess: z => { setNewZone(''); change({ zone: z.id }) }, onError: e => toast.error(e),
  })

  const idx = controls.findIndex(c => c.id === control.id)
  const go = (i: number) => { commit(); if (controls[i]) onOpen(controls[i].id) }
  const nextPending = () => { const i = controls.findIndex((c, k) => k > idx && ['PENDING', 'INCOMPLETE', 'NA_ANOMALY'].includes(c.completeness.status)); if (i >= 0) go(i); else toast.info('Aucun autre contrôle en attente.') }
  const comp = COMPLETENESS[control.completeness.status]
  const rating = v.rating as Rating
  const needsAction = rating === 'TO_IMPROVE' || rating === 'INSUFFICIENT'
  const mode = v.verification_mode as VerificationMode | ''

  return (
    <Modal open onClose={() => { commit(); onClose() }} size="xl" title={`${control.code} — ${control.theme_label}`} description={control.module_label ? `Module : ${control.module_label}` : 'Question commune'}
      footer={<div className="flex w-full items-center justify-between gap-2">
        <Button variant="secondary" size="sm" icon={<ChevronLeft className="size-4" />} disabled={idx <= 0} onClick={() => go(idx - 1)}>Précédent</Button>
        <span className="text-xs text-muted">{idx + 1} / {controls.length}</span>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" icon={<ChevronsRight className="size-4" />} onClick={nextPending}>Suivant en attente</Button>
          <Button size="sm" icon={<ChevronRight className="size-4" />} disabled={idx >= controls.length - 1} onClick={() => go(idx + 1)}>Suivant</Button>
        </div></div>}>
      <div className="space-y-5">
        <div>
          <h3 className="text-base font-semibold leading-snug">{control.question_label}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2"><Badge tone={comp.tone} dot>{comp.label}</Badge>{readOnly && <Badge>Lecture seule</Badge>}</div>
        </div>
        {(control.guidance || control.expected_checks) && (
          <div className="space-y-1.5 rounded-xl border border-info/25 bg-info-soft p-3.5 text-sm">
            {control.guidance && <p><b>Consigne : </b>{control.guidance}</p>}
            {control.expected_checks && <p><b>À vérifier : </b>{control.expected_checks}</p>}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Select label="Zone ou actif" value={(v.zone as string) ?? ''} disabled={readOnly} onChange={e => change({ zone: e.target.value || null })}>
              <option value="">— Tout le site —</option>{zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
            </Select>
            {!readOnly && <div className="mt-2 flex gap-2"><input value={newZone} onChange={e => setNewZone(e.target.value)} placeholder="Nouvelle zone…" aria-label="Nouvelle zone" className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm focus:border-brand focus:outline-none" />
              <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" />} disabled={!newZone.trim()} loading={addZone.isPending} onClick={() => addZone.mutate()}>Ajouter</Button></div>}
          </div>
          <Input label="Référence de l’actif" value={(v.asset_ref as string) ?? ''} disabled={readOnly} onChange={e => change({ asset_ref: e.target.value })} placeholder="N° de série, repère…" />
        </div>

        <div>
          <div className="mb-1.5 text-[13px] font-medium">Mode de vérification</div>
          <div className="flex flex-wrap gap-2">{(control.allowed_modes.length ? control.allowed_modes : (Object.keys(MODE_LABEL) as VerificationMode[])).map(k => (
            <button key={k} type="button" disabled={readOnly} aria-pressed={mode === k} onClick={() => change({ verification_mode: mode === k ? '' : k })}
              className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-60 ${mode === k ? 'border-brand bg-brand-soft text-brand' : 'border-line text-muted hover:bg-surface-2'}`}>{MODE_LABEL[k]}</button>))}</div>
        </div>

        <div>
          <div className="mb-1.5 text-[13px] font-medium">Appréciation</div>
          <div role="radiogroup" aria-label="Appréciation" className="grid grid-cols-2 gap-2 sm:grid-cols-5">{RATINGS.map(r => (
            <button key={r} role="radio" aria-checked={rating === r} type="button" disabled={readOnly} onClick={() => change({ rating: r })}
              className="rounded-xl border-2 px-2 py-2.5 text-xs font-bold transition-all disabled:opacity-60"
              style={rating === r ? { borderColor: RATING[r].color, background: `color-mix(in srgb, ${RATING[r].color} 14%, transparent)`, color: RATING[r].color } : { borderColor: 'var(--line)', color: 'var(--muted)' }}>{RATING[r].label}</button>))}</div>
        </div>

        {rating === 'NOT_APPLICABLE' && <Textarea label="Motif de non-applicabilité (obligatoire)" value={(v.na_reason as string) ?? ''} disabled={readOnly} onChange={e => change({ na_reason: e.target.value })} />}
        <Textarea label="Constat" value={(v.finding as string) ?? ''} disabled={readOnly} onChange={e => change({ finding: e.target.value })} placeholder="Ce que vous avez observé, mesuré ou recueilli…" />

        {needsAction && (
          <div className="space-y-3 rounded-xl border border-line p-3.5">
            <Select label="Priorité" value={(v.priority as string) ?? ''} disabled={readOnly} onChange={e => change({ priority: e.target.value })}>
              <option value="">— Choisir —</option>{PRIORITIES.map(p => <option key={p.v} value={p.v}>{p.label}</option>)}
            </Select>
            {v.priority === 'P1' && <div role="alert" className="flex items-start gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-white" style={{ background: PRIORITY_COLOR.P1 }}><AlertTriangle className="mt-0.5 size-4 shrink-0" />Alerte P1 : mesure conservatoire, destinataire et heure à consigner dans l’action liée (échéance : jour même).</div>}
            <div className="space-y-2">
              <div className="text-[13px] font-medium">Actions liées ({control.actions.length}) <span className="font-normal text-muted">— exigée pour ce niveau d’appréciation</span></div>
              {control.actions.map(x => <button key={x.id} type="button" onClick={() => setOpenAction(x.id)} className="flex w-full items-center gap-2 rounded-xl border border-line px-3 py-2 text-left text-sm hover:bg-surface-2"><Badge tone="brand">{x.code}</Badge><span className="text-xs font-bold" style={{ color: `var(--${x.priority.toLowerCase()})` }}>{x.priority}</span><span className="text-muted">{ACTION_STATUS[x.status].label}</span></button>)}
              {!readOnly && <div className="flex flex-wrap items-end gap-2">
                <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setActionForm(true)}>Créer une action</Button>
                {(() => { const free = (siteActions.data?.results ?? []).filter(x => !control.actions.some(c => c.id === x.id) && ['OPEN', 'IN_PROGRESS', 'BLOCKED'].includes(x.status)); return free.length > 0 && (
                  <div className="flex min-w-[220px] flex-1 items-end gap-2"><div className="flex-1"><Select value={linkId} onChange={e => setLinkId(e.target.value)} aria-label="Action existante"><option value="">Lier à une action existante…</option>{free.map(x => <option key={x.id} value={x.id}>{x.code} — {x.expected_result.slice(0, 50)}</option>)}</Select></div>
                    <Button size="sm" variant="secondary" disabled={!linkId} loading={link.isPending} onClick={() => link.mutate(free.find(x => x.id === linkId)!)}>Lier</Button></div>) })()}
              </div>}
            </div>
          </div>
        )}

        {mode === 'DOCUMENTED_TEST' && <MeasurementsEditor control={control} readOnly={readOnly} />}
        <EvidencePanel control={control} siteControls={controls} evidences={evidences} readOnly={readOnly} />

        <div className="rounded-xl bg-surface-2 p-3.5 text-sm">
          {control.completeness.missing.length ? (
            <div><div className="mb-1 font-semibold text-warn">Éléments manquants</div><ul className="list-inside list-disc text-muted">{control.completeness.missing.map(m => <li key={m.code}>{m.label}</li>)}</ul></div>
          ) : <div className="font-semibold text-ok">{control.completeness.status === 'PENDING' ? 'Non vérifié : renseignez une appréciation.' : 'Fiche complète.'}</div>}
          <div className="mt-2 text-xs text-muted">Auteur : {control.engineer_name ?? '—'} · Date : {control.assessed_on ? fmtDate(control.assessed_on) : '—'}</div>
        </div>
      </div>
      {actionForm && <ActionFormModal siteId={control.mission_site} siteControls={controls} initialControls={[control.id]} isManager={me?.role === 'REVIEWER'} onClose={() => setActionForm(false)} />}
      {openAction && <ActionDetailModal id={openAction} siteControls={controls} onClose={() => setOpenAction(null)} />}
    </Modal>
  )
}
