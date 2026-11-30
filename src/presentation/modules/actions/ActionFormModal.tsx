import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle } from 'lucide-react'
import { useState } from 'react'
import { optimistic, writeOrQueue } from '@/lib/offlineWrites'
import { api } from '@/lib/api'
import { PRIORITY_COLOR, PRIORITY_LABEL } from '@/lib/format'
import type { Action, Control, PriorityCode } from '@/lib/types'
import { Button } from '../../components/ui/Button'
import { Input, Select, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'

const URGENCY = (p: string) => Number(p.slice(1))
const mostUrgent = (ps: string[]) => ps.filter(Boolean).sort((a, b) => URGENCY(a) - URGENCY(b))[0] as PriorityCode | undefined

/** Création / modification d'une action depuis un constat. Les champs de l'échéance convenue sont réservés au responsable. */
export function ActionFormModal({ siteId, siteControls, action, initialControls = [], isManager, onClose, onSaved }: {
  siteId: string; siteControls: Control[]; action?: Action | null; initialControls?: string[]; isManager: boolean; onClose: () => void; onSaved?: (a: Action) => void
}) {
  const toast = useToast()
  const qc = useQueryClient()
  const first = siteControls.find(c => c.id === initialControls[0])
  const [f, setF] = useState({
    expected_result: action?.expected_result ?? (first ? `Corriger : ${first.question_label}` : ''), responsible: action?.responsible ?? '',
    priority: (action?.priority ?? mostUrgent(initialControls.map(id => siteControls.find(c => c.id === id)?.priority ?? '')) ?? '') as string,
    budget_fcfa: action?.budget_fcfa != null ? String(Number(action.budget_fcfa)) : '', obstacle: action?.obstacle ?? '',
    p1_measure: action?.p1_measure ?? '', p1_recipient: action?.p1_recipient ?? '', p1_notified_at: action?.p1_notified_at?.slice(0, 16) ?? '',
    agreed_due: action?.agreed_due ?? '', issued_on: action?.issued_on ?? '', reviewed_on: action?.reviewed_on ?? '',
  })
  const [controls, setControls] = useState<string[]>(action?.controls.map(c => c.id) ?? initialControls)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(v => ({ ...v, [k]: e.target.value }))
  const linked = controls.map(id => siteControls.find(c => c.id === id)).filter(Boolean) as Control[]
  const proposed = mostUrgent(linked.map(c => c.priority))
  const differs = new Set([...linked.map(c => c.priority).filter(Boolean), f.priority].filter(Boolean)).size > 1

  const m = useMutation({
    mutationFn: async () => {
      const body: Record<string, unknown> = {
        expected_result: f.expected_result, responsible: f.responsible, ...(f.priority ? { priority: f.priority } : {}), obstacle: f.obstacle, controls,
        budget_fcfa: f.budget_fcfa === '' ? null : f.budget_fcfa,          // « 0 » est une donnée ; vide = à chiffrer
        ...(f.priority === 'P1' || f.p1_measure ? { p1_measure: f.p1_measure, p1_recipient: f.p1_recipient, p1_notified_at: f.p1_notified_at ? new Date(f.p1_notified_at).toISOString() : null } : {}),
        ...(isManager ? { agreed_due: f.agreed_due || null, reviewed_on: f.reviewed_on || null, ...(f.issued_on ? { issued_on: f.issued_on } : {}) } : (f.issued_on && !action ? { issued_on: f.issued_on } : {})),
      }
      if (action) return api.patch<Action>(`/actions/${action.id}/`, body)
      // Création : l'action porte son id avant d'exister sur le serveur (saisie possible hors connexion ; le code ACT-xxx est attribué à la synchronisation).
      const id = crypto.randomUUID()
      const pseudo = { id, code: 'En attente de synchronisation', mission_site: siteId, expected_result: f.expected_result, responsible: f.responsible, priority: (f.priority || proposed || 'P3') as Action['priority'], status: 'OPEN', controls: [], can_edit: true } as unknown as Action
      const r = await writeOrQueue<Action>({ phase: 3, method: 'POST', path: '/actions/', body: { id, mission_site: siteId, ...body }, siteId, label: 'Action' }, optimistic.action(siteId, pseudo))
      return r.sent && r.data ? r.data : pseudo
    },
    onSuccess: a => {
      const queued = !action && a.code.startsWith('En attente')
      toast.success(action ? 'Action mise à jour.' : queued ? 'Action enregistrée sur l’appareil : elle sera envoyée (et codée) au retour du réseau.' : `Action ${a.code} créée.`)
      ;['actions', 'action-alerts', 'controls', 'summary', 'action-summary'].forEach(k => qc.invalidateQueries({ queryKey: [k] }))
      onSaved?.(a); onClose()
    },
    onError: e => toast.error(e),
  })
  const toggle = (id: string) => setControls(c => c.includes(id) ? c.filter(x => x !== id) : [...c, id])
  const candidates = siteControls.filter(c => ['TO_IMPROVE', 'INSUFFICIENT'].includes(c.rating) || controls.includes(c.id))

  return (
    <Modal open onClose={onClose} size="lg" title={action ? `Modifier ${action.code}` : 'Nouvelle action'} description="Recommandation issue d’un ou plusieurs constats. Le budget est compté une seule fois, même si l’action traite plusieurs constats."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!f.expected_result.trim() || (!f.priority && !proposed)} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="space-y-4">
        {!action && !navigator.onLine && <p role="status" className="rounded-lg bg-warn-soft p-2.5 text-xs text-warn">Hors connexion : l’action sera enregistrée sur l’appareil et envoyée au retour du réseau. Pour une priorité P1, prévenez immédiatement le contact : l’alerte du système ne partira qu’à la synchronisation.</p>}
        <Textarea label="Résultat attendu" required value={f.expected_result} onChange={set('expected_result')} placeholder="Ce qui doit être réalisé pour lever le constat" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Priorité" value={f.priority} onChange={set('priority')} hint={proposed && !f.priority ? `Proposée : ${PRIORITY_LABEL[proposed]}` : undefined}>
            <option value="">{proposed ? `Par défaut : ${PRIORITY_LABEL[proposed]}` : '— Choisir —'}</option>
            {Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Input label="Responsable (client)" value={f.responsible} onChange={set('responsible')} placeholder="Qui réalisera l’action" />
          <Input label="Budget indicatif (FCFA)" type="number" min={0} inputMode="decimal" value={f.budget_fcfa} onChange={set('budget_fcfa')} hint="Laisser vide si non chiffré (« À compléter »). 0 est une valeur." />
          <Input label="Date d’émission" type="date" value={f.issued_on} onChange={set('issued_on')} hint="Par défaut : aujourd’hui. L’échéance cible en découle selon le barème de la mission." />
        </div>
        {differs && <p role="status" className="rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">Les priorités diffèrent{proposed ? ` : la plus urgente (${proposed}) est proposée` : ''}. Le relecteur tranchera et sa décision sera tracée.</p>}
        {f.priority === 'P1' && (
          <div className="space-y-3 rounded-xl border-2 p-3.5" style={{ borderColor: PRIORITY_COLOR.P1 }}>
            <div className="flex items-start gap-2 text-sm font-semibold" style={{ color: PRIORITY_COLOR.P1 }}><AlertTriangle className="mt-0.5 size-4 shrink-0" />Alerte P1 : échéance le jour même. Le responsable de la mission est prévenu dès l’enregistrement.</div>
            <Textarea label="Mesure conservatoire" value={f.p1_measure} onChange={set('p1_measure')} />
            <div className="grid gap-3 sm:grid-cols-2"><Input label="Destinataire informé" value={f.p1_recipient} onChange={set('p1_recipient')} /><Input label="Date et heure" type="datetime-local" value={f.p1_notified_at} onChange={set('p1_notified_at')} /></div>
          </div>
        )}
        <Textarea label="Obstacle éventuel" value={f.obstacle} onChange={set('obstacle')} />
        {isManager && (
          <div className="grid gap-3 sm:grid-cols-2"><Input label="Échéance convenue" type="date" value={f.agreed_due} onChange={set('agreed_due')} hint="À défaut, le retard est calculé sur la cible (base signalée)." /><Input label="Revue datée" type="date" value={f.reviewed_on} onChange={set('reviewed_on')} /></div>
        )}
        <div>
          <div className="mb-1.5 text-[13px] font-medium">Constats traités ({controls.length})</div>
          <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-line p-2.5">
            {candidates.length === 0 && <p className="text-xs text-muted">Aucun constat « À améliorer » ou « Insuffisant » dans ce dossier.</p>}
            {candidates.map(c => (
              <label key={c.id} className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-[var(--brand)]" checked={controls.includes(c.id)} onChange={() => toggle(c.id)} />
                <span><b>{c.code}</b> {c.question_label}{c.priority && <span className="ml-1.5 text-xs font-bold" style={{ color: `var(--${c.priority.toLowerCase()})` }}>{c.priority}</span>}</span></label>))}
          </div>
        </div>
      </div>
    </Modal>
  )
}
