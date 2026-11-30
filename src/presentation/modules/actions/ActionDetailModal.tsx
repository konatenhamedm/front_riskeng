import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CalendarClock, CheckCircle2, Gavel, Pencil, XCircle } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/api'
import { ACTION_STATUS, fmtDate, fmtDateTime, fmtFCFA, P1_MISSING_LABEL, PRIORITY_LABEL } from '@/lib/format'
import type { Action, ActionStatus, Control, Evidence } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input, Select, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { PriorityBadge } from '../../components/ui/PriorityBadge'
import { useToast } from '../../components/ui/Toast'
import { ActionFormModal } from './ActionFormModal'

type Mode = null | 'postpone' | 'close' | 'cancel' | 'decide'

export function ActionDetailModal({ id, siteControls, onClose }: { id: string; siteControls?: Control[]; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['action', id], queryFn: () => api.get<Action>(`/actions/${id}/`) })
  const a = q.data
  const evidences = useQuery({ queryKey: ['evidence', a?.mission_site], enabled: !!a && a.can_manage, queryFn: () => api.get<Evidence[]>('/evidence/', { mission_site: a!.mission_site }) })
  const controls = useQuery({ queryKey: ['controls', a?.mission_site], enabled: !!a && !siteControls, queryFn: () => api.get<Control[]>('/inspection/controls/', { mission_site: a!.mission_site }) })
  const [mode, setMode] = useState<Mode>(null)
  const [editing, setEditing] = useState(false)
  const [f, setF] = useState({ new_due: '', reason: '', evidence: '', closed_on: new Date().toISOString().slice(0, 10), priority: '' })
  const done = () => { setMode(null); ['action', 'actions', 'action-alerts', 'action-summary', 'controls', 'summary'].forEach(k => qc.invalidateQueries({ queryKey: [k] })) }
  const run = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown }) => api.post<Action>(`/actions/${id}/${path}/`, body),
    onSuccess: () => { toast.success('Action mise à jour.'); done() }, onError: e => toast.error(e),
  })
  if (!a) return <Modal open onClose={onClose} title="Action"><p className="text-sm text-muted">Chargement…</p></Modal>
  const st = ACTION_STATUS[a.status]
  const active = ['OPEN', 'IN_PROGRESS', 'BLOCKED'].includes(a.status)
  const row = (label: string, value: React.ReactNode) => <div><dt className="text-xs text-muted">{label}</dt><dd className="font-medium">{value || '—'}</dd></div>

  if (editing) return <ActionFormModal siteId={a.mission_site} siteControls={siteControls ?? controls.data ?? []} action={a} isManager={a.can_manage} onClose={() => { setEditing(false); done() }} />

  return (
    <Modal open onClose={onClose} size="lg" title={`${a.code} — ${a.site_name}`} description={a.mission_reference}
      footer={<div className="flex w-full flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {a.can_edit && <Button size="sm" variant="secondary" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>Modifier</Button>}
          {a.can_edit && (['OPEN', 'IN_PROGRESS', 'BLOCKED'] as ActionStatus[]).filter(s => s !== a.status).map(s => <Button key={s} size="sm" variant="ghost" loading={run.isPending} onClick={() => run.mutate({ path: 'track', body: { status: s } })}>Passer à « {ACTION_STATUS[s].label} »</Button>)}
        </div>
        {a.can_manage && <div className="flex flex-wrap gap-2">
          {a.priority_conflict && <Button size="sm" variant="secondary" icon={<Gavel className="size-4" />} onClick={() => { setF(v => ({ ...v, priority: a.proposed_priority ?? a.priority })); setMode('decide') }}>Trancher la priorité</Button>}
          <Button size="sm" variant="secondary" icon={<CalendarClock className="size-4" />} onClick={() => setMode('postpone')}>Reporter</Button>
          <Button size="sm" icon={<CheckCircle2 className="size-4" />} onClick={() => setMode('close')}>Clôturer</Button>
          <Button size="sm" variant="danger" icon={<XCircle className="size-4" />} onClick={() => setMode('cancel')}>Annuler</Button>
        </div>}
      </div>}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <PriorityBadge priority={a.priority} /><Badge tone={st.tone} dot>{st.label}</Badge>
          {a.is_overdue && <Badge tone="bad">En retard de {a.days_late} j · base : {a.due_basis === 'AGREED' ? 'échéance convenue' : 'échéance cible'}</Badge>}
          {active && !a.is_overdue && a.due_basis === 'TARGET' && <Badge tone="neutral">Échéance : cible (non convenue)</Badge>}
          {a.priority_conflict && <Badge tone="warn">Priorités à trancher</Badge>}
          {a.closed_after_visit && <Badge tone="info">Clôture postérieure à la visite</Badge>}
        </div>
        <p className="text-base font-semibold leading-snug">{a.expected_result}</p>

        {a.p1_alert && (
          <div role="alert" className="space-y-1 rounded-xl border-2 p-3.5 text-sm" style={{ borderColor: 'var(--p1)' }}>
            <div className="flex items-center gap-2 font-bold" style={{ color: 'var(--p1)' }}><AlertTriangle className="size-4" />Alerte P1 — échéance le jour même</div>
            {a.p1_missing.length > 0 ? <p className="text-bad">À consigner : {a.p1_missing.map(k => P1_MISSING_LABEL[k]).join(', ')}.</p>
              : <p>Mesure : {a.p1_measure} · Destinataire : {a.p1_recipient} · {fmtDateTime(a.p1_notified_at)}</p>}
          </div>
        )}

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
          {row('Responsable', a.responsible)}{row('Émission', fmtDate(a.issued_on))}{row('Échéance cible', fmtDate(a.target_due))}
          {row('Échéance convenue', a.agreed_due ? fmtDate(a.agreed_due) : null)}{row('Budget indicatif', fmtFCFA(a.budget_fcfa))}{row('Revue datée', a.reviewed_on ? fmtDate(a.reviewed_on) : null)}
        </dl>
        {a.obstacle && <p className="text-sm"><b>Obstacle : </b>{a.obstacle}</p>}
        <div><div className="mb-1.5 text-[13px] font-medium">Constats traités</div><div className="flex flex-wrap gap-1.5">{a.controls.length ? a.controls.map(c => <Badge key={c.id} tone="brand">{c.code}{c.priority ? ` · ${c.priority}` : ''}</Badge>) : <span className="text-sm text-muted">Aucun constat lié.</span>}</div></div>

        {(a.postponements.length > 0 || a.decisions.length > 0 || a.status === 'CLOSED_VERIFIED' || a.status === 'CANCELLED') && (
          <div><div className="mb-1.5 text-[13px] font-medium">Historique</div>
            <ul className="space-y-2 text-sm">
              {a.postponements.map(p => <li key={p.id} className="rounded-xl bg-surface-2 p-2.5"><b>Report</b> {fmtDate(p.old_due)} → {fmtDate(p.new_due)} — {p.reason} <span className="text-xs text-muted">({p.author_name}, {fmtDateTime(p.created_at)})</span></li>)}
              {a.decisions.map(d => <li key={d.id} className="rounded-xl bg-surface-2 p-2.5"><b>Décision de priorité</b> {d.proposed_priority} proposée → {d.retained_priority} retenue{d.reason && ` — ${d.reason}`} <span className="text-xs text-muted">({d.decided_by_name}, {fmtDateTime(d.created_at)})</span></li>)}
              {a.status === 'CLOSED_VERIFIED' && <li className="rounded-xl bg-ok-soft p-2.5 text-ok"><b>Clôture vérifiée</b> le {a.closed_on ? fmtDate(a.closed_on) : '—'} par {a.verified_by_name}</li>}
              {a.status === 'CANCELLED' && <li className="rounded-xl bg-surface-2 p-2.5"><b>Annulée</b> — {a.cancel_reason}</li>}
            </ul></div>
        )}

        {mode === 'postpone' && (
          <div className="space-y-3 rounded-xl border border-brand/30 bg-brand-soft/40 p-3.5">
            <div className="font-semibold">Reporter l’échéance</div>
            <Input label="Nouvelle échéance convenue" type="date" value={f.new_due} onChange={e => setF({ ...f, new_due: e.target.value })} />
            <Textarea label="Motif (obligatoire)" value={f.reason} onChange={e => setF({ ...f, reason: e.target.value })} />
            <div className="flex justify-end gap-2"><Button size="sm" variant="secondary" onClick={() => setMode(null)}>Annuler</Button><Button size="sm" loading={run.isPending} disabled={!f.new_due || !f.reason.trim()} onClick={() => run.mutate({ path: 'postpone', body: { new_due: f.new_due, reason: f.reason } })}>Enregistrer le report</Button></div>
          </div>)}
        {mode === 'close' && (
          <div className="space-y-3 rounded-xl border border-ok/30 bg-ok-soft/40 p-3.5">
            <div className="font-semibold">Clôture vérifiée — preuve, date et vérificateur</div>
            <Select label="Preuve de réalisation" value={f.evidence} onChange={e => setF({ ...f, evidence: e.target.value })} hint="Pièce déjà déposée dans le dossier (photo, document).">
              <option value="">— Choisir une pièce —</option>
              {evidences.data?.map(ev => <option key={ev.id} value={ev.id}>{ev.caption || ev.original_name} · {fmtDate(ev.created_at)}</option>)}
            </Select>
            <Input label="Date de clôture" type="date" value={f.closed_on} onChange={e => setF({ ...f, closed_on: e.target.value })} />
            <p className="text-xs text-muted">Vérificateur : vous (compte connecté).</p>
            <div className="flex justify-end gap-2"><Button size="sm" variant="secondary" onClick={() => setMode(null)}>Annuler</Button><Button size="sm" loading={run.isPending} disabled={!f.evidence || !f.closed_on} onClick={() => run.mutate({ path: 'close', body: { evidence: f.evidence, closed_on: f.closed_on } })}>Clôturer l’action</Button></div>
          </div>)}
        {mode === 'cancel' && (
          <div className="space-y-3 rounded-xl border border-bad/30 bg-bad-soft/40 p-3.5">
            <div className="font-semibold">Annuler l’action</div>
            <Textarea label="Motif (obligatoire)" value={f.reason} onChange={e => setF({ ...f, reason: e.target.value })} />
            <div className="flex justify-end gap-2"><Button size="sm" variant="secondary" onClick={() => setMode(null)}>Retour</Button><Button size="sm" variant="danger" loading={run.isPending} disabled={!f.reason.trim()} onClick={() => run.mutate({ path: 'cancel', body: { reason: f.reason } })}>Confirmer l’annulation</Button></div>
          </div>)}
        {mode === 'decide' && (
          <div className="space-y-3 rounded-xl border border-warn/30 bg-warn-soft/40 p-3.5">
            <div className="font-semibold">Trancher la priorité</div>
            <p className="text-sm text-muted">Priorité proposée (la plus urgente des constats) : <b>{a.proposed_priority ? PRIORITY_LABEL[a.proposed_priority] : '—'}</b>. Votre décision est tracée.</p>
            <Select label="Priorité retenue" value={f.priority} onChange={e => setF({ ...f, priority: e.target.value })}>{Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            <Textarea label="Justification" value={f.reason} onChange={e => setF({ ...f, reason: e.target.value })} />
            <div className="flex justify-end gap-2"><Button size="sm" variant="secondary" onClick={() => setMode(null)}>Annuler</Button><Button size="sm" loading={run.isPending} disabled={!f.priority} onClick={() => run.mutate({ path: 'decide-priority', body: { priority: f.priority, reason: f.reason } })}>Enregistrer la décision</Button></div>
          </div>)}
      </div>
    </Modal>
  )
}
