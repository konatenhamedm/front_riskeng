import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { api } from '@/lib/api'
import { fmtDate } from '@/lib/format'
import type { Claim, Interview, ProtectionCheck } from '@/lib/types'
import { ActionButtons } from '@/components/ui/page-components'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { Input, Select, Textarea, Toggle } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'

const dec = (v: string) => (v.trim() === '' ? null : v.replace(',', '.'))
const num = (v: string | null) => (v == null ? '' : String(Number(v)))
const money = (v: string | null) => (v == null ? <b className="text-warn">À compléter</b> : `${Number(v).toLocaleString('fr-FR')} FCFA`)

/** Onglet générique : liste + modale de saisie d'un relevé rattaché au dossier. */
function RecordTab<T extends { id: string }>({ resource, siteId, readOnly, title, subtitle, addLabel, columns, empty, modal }: {
  resource: string; siteId: string; readOnly: boolean; title: string; subtitle: string; addLabel: string; empty: string
  columns: (actions: ReactNode | ((r: T) => ReactNode)) => Column<T>[]
  modal: (p: { item: T | null; save: (body: Record<string, unknown>) => void; saving: boolean; onClose: () => void }) => ReactNode
}) {
  const toast = useToast()
  const qc = useQueryClient()
  const [edit, setEdit] = useState<T | 'new' | null>(null)
  const key = [resource, siteId]
  const q = useQuery({ queryKey: key, queryFn: () => api.get<T[]>(`/protection/${resource}/`, { mission_site: siteId }) })
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => edit && edit !== 'new' ? api.patch(`/protection/${resource}/${edit.id}/`, body) : api.post(`/protection/${resource}/`, { mission_site: siteId, ...body }),
    onSuccess: () => { toast.success('Enregistré.'); qc.invalidateQueries({ queryKey: key }); setEdit(null) }, onError: e => toast.error(e),
  })
  const del = useMutation({ mutationFn: (r: T) => api.del(`/protection/${resource}/${r.id}/`), onSuccess: () => { toast.success('Supprimé.'); qc.invalidateQueries({ queryKey: key }) }, onError: e => toast.error(e) })
  const cols = columns((r: T) => <ActionButtons onEdit={() => setEdit(r)} onDelete={() => del.mutate(r)} />)
  return (
    <Card><CardHeader title={title} subtitle={subtitle} action={!readOnly && <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setEdit('new')}>{addLabel}</Button>} />
      <DataTable columns={readOnly ? cols.filter(c => c.key !== 'x') : cols} rows={q.data} rowKey={r => r.id} loading={q.isLoading} empty={empty} />
      {edit && modal({ item: edit === 'new' ? null : edit, save: b => save.mutate(b), saving: save.isPending, onClose: () => setEdit(null) })}
    </Card>
  )
}
const actionCol = <T,>(a: ReactNode | ((r: T) => ReactNode)): Column<T> => ({ key: 'x', header: 'Actions', align: 'right', cell: (r: T) => (typeof a === 'function' ? (a as (r: T) => ReactNode)(r) : a) })

/* ───────── Relevés de protection ───────── */
const KINDS = [['EXTINGUISHERS', 'Extincteurs'], ['SPRINKLERS', 'Sprinklers'], ['DETECTION', 'Détection incendie'], ['WATER', 'Réseau d’eau incendie'], ['ELECTRICAL', 'Installations électriques'], ['OTHER', 'Autre']]
const RESULT_TONE = { CONFORM: 'ok', NON_CONFORM: 'bad', NOT_ASSESSED: 'warn' } as const

function CheckModal({ item, save, saving, onClose }: { item: ProtectionCheck | null; save: (b: Record<string, unknown>) => void; saving: boolean; onClose: () => void }) {
  const [f, setF] = useState({ kind: item?.kind ?? 'EXTINGUISHERS', criterion: item?.criterion ?? '', compare: item?.compare ?? 'GTE', required: num(item?.required_value ?? null), measured: num(item?.measured_value ?? null), unit: item?.unit ?? '', instrument_ref: item?.instrument_ref ?? '', measured_on: item?.measured_on ?? '', result: item?.result ?? 'NOT_ASSESSED', comment: item?.comment ?? '' })
  const numeric = f.required.trim() !== '' && f.measured.trim() !== ''
  return (
    <Modal open onClose={onClose} title={item ? 'Modifier le relevé' : 'Nouveau relevé de protection'} description="Si la valeur exigée et la valeur mesurée sont renseignées, le résultat est calculé automatiquement."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={saving} disabled={!f.criterion.trim()} onClick={() => save({ kind: f.kind, criterion: f.criterion, compare: f.compare, required_value: dec(f.required), measured_value: dec(f.measured), unit: f.unit, instrument_ref: f.instrument_ref, measured_on: f.measured_on || null, result: f.result, comment: f.comment })}>Enregistrer</Button></>}>
      <div className="space-y-3">
        <Select label="Moyen de protection" value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        <Input label="Critère vérifié" value={f.criterion} onChange={e => setF({ ...f, criterion: e.target.value })} placeholder="Pression statique RIA, nombre d’extincteurs, délai de détection…" />
        <div className="grid grid-cols-3 gap-3"><Input label="Valeur exigée" inputMode="decimal" value={f.required} onChange={e => setF({ ...f, required: e.target.value })} /><Input label="Valeur mesurée" inputMode="decimal" value={f.measured} onChange={e => setF({ ...f, measured: e.target.value })} /><Input label="Unité" value={f.unit} onChange={e => setF({ ...f, unit: e.target.value })} /></div>
        <Select label="Règle de comparaison" value={f.compare} onChange={e => setF({ ...f, compare: e.target.value as typeof f.compare })}><option value="GTE">Mesuré ≥ exigé</option><option value="LTE">Mesuré ≤ exigé</option><option value="EQ">Mesuré = exigé</option></Select>
        {numeric ? <p className="rounded-lg bg-brand-soft p-2.5 text-xs text-brand">Résultat calculé automatiquement à l’enregistrement.</p>
          : <Select label="Résultat (saisi : pas de valeurs chiffrées)" value={f.result} onChange={e => setF({ ...f, result: e.target.value as typeof f.result })}><option value="NOT_ASSESSED">À compléter</option><option value="CONFORM">Conforme</option><option value="NON_CONFORM">Non conforme</option></Select>}
        <div className="grid grid-cols-2 gap-3"><Input label="Instrument" value={f.instrument_ref} onChange={e => setF({ ...f, instrument_ref: e.target.value })} /><Input label="Date" type="date" value={f.measured_on} onChange={e => setF({ ...f, measured_on: e.target.value })} /></div>
        <Textarea label="Commentaire" value={f.comment} onChange={e => setF({ ...f, comment: e.target.value })} />
      </div>
    </Modal>
  )
}
export const ProtectionTab = ({ siteId, readOnly }: { siteId: string; readOnly: boolean }) => (
  <RecordTab<ProtectionCheck> resource="checks" siteId={siteId} readOnly={readOnly} title="Relevés de protection" subtitle="Valeur exigée et valeur mesurée par moyen de protection." addLabel="Nouveau relevé" empty="Aucun relevé de protection."
    columns={a => [
      { key: 'k', header: 'Moyen · critère', cell: c => <div><div className="font-semibold">{c.criterion}</div><div className="text-xs text-muted">{c.kind_label}{c.instrument_ref ? ` · ${c.instrument_ref}` : ''}{c.measured_on ? ` · ${fmtDate(c.measured_on)}` : ''}</div></div> },
      { key: 'v', header: 'Exigé · mesuré', cell: c => <span className="tabular-nums">{c.required_value != null ? `${Number(c.required_value).toLocaleString('fr-FR')} ${c.unit}` : '—'} · {c.measured_value != null ? `${Number(c.measured_value).toLocaleString('fr-FR')} ${c.unit}` : <b className="text-warn">À compléter</b>}</span> },
      { key: 'r', header: 'Résultat', cell: c => <Badge tone={RESULT_TONE[c.result]}>{c.result_label}{c.derived ? '' : ' (saisi)'}</Badge> },
      actionCol<ProtectionCheck>(a)]}
    modal={p => <CheckModal key={p.item?.id ?? 'new'} {...p} />} />
)

/* ───────── Sinistres ───────── */
function ClaimModal({ item, save, saving, onClose }: { item: Claim | null; save: (b: Record<string, unknown>) => void; saving: boolean; onClose: () => void }) {
  const [f, setF] = useState({ occurred_on: item?.occurred_on ?? '', cause: item?.cause ?? '', amount: num(item?.amount_fcfa ?? null), consequences: item?.consequences ?? '', follow_up: item?.follow_up ?? '', source: item?.source ?? 'DECLARED', to_confirm: item?.to_confirm ?? true })
  return (
    <Modal open onClose={onClose} title={item ? 'Modifier le sinistre' : 'Nouveau sinistre'} description="L’historique appartient à l’établissement : il suit le site d’une mission à l’autre."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={saving} disabled={!f.cause.trim()} onClick={() => save({ occurred_on: f.occurred_on || null, cause: f.cause, amount_fcfa: dec(f.amount), consequences: f.consequences, follow_up: f.follow_up, source: f.source, to_confirm: f.to_confirm })}>Enregistrer</Button></>}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3"><Input label="Date" type="date" value={f.occurred_on} onChange={e => setF({ ...f, occurred_on: e.target.value })} /><Input label="Montant (FCFA)" inputMode="decimal" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} /></div>
        <Input label="Cause" value={f.cause} onChange={e => setF({ ...f, cause: e.target.value })} />
        <Textarea label="Conséquences" value={f.consequences} onChange={e => setF({ ...f, consequences: e.target.value })} />
        <Textarea label="Suites données" value={f.follow_up} onChange={e => setF({ ...f, follow_up: e.target.value })} />
        <Select label="Source" value={f.source} onChange={e => setF({ ...f, source: e.target.value })}><option value="DECLARED">Déclaré par l’assuré</option><option value="DOCUMENT">Document</option><option value="PREVIOUS">Mission précédente</option></Select>
        <Toggle label="À confirmer" hint="Décochez quand l’ingénieur a vérifié l’information." checked={f.to_confirm} onChange={v => setF({ ...f, to_confirm: v })} />
      </div>
    </Modal>
  )
}
export const ClaimsTab = ({ siteId, readOnly }: { siteId: string; readOnly: boolean }) => (
  <RecordTab<Claim> resource="claims" siteId={siteId} readOnly={readOnly} title="Sinistralité" subtitle="Historique des sinistres de l’établissement ; l’information reprise reste « à confirmer » jusqu’à vérification." addLabel="Nouveau sinistre" empty="Aucun sinistre enregistré."
    columns={a => [
      { key: 'd', header: 'Date · cause', cell: c => <div><div className="font-semibold">{c.cause}</div><div className="text-xs text-muted">{c.occurred_on ? fmtDate(c.occurred_on) : 'Date inconnue'}</div></div> },
      { key: 'm', header: 'Montant', className: 'tabular-nums', cell: c => money(c.amount_fcfa) },
      { key: 's', header: 'Suites', className: 'hidden md:table-cell', cell: c => <span className="text-muted">{[c.consequences, c.follow_up].filter(Boolean).join(' — ') || '—'}</span> },
      { key: 'c', header: 'Statut', cell: c => <Badge tone={c.to_confirm ? 'warn' : 'ok'}>{c.to_confirm ? 'À confirmer' : 'Confirmé'}</Badge> },
      actionCol<Claim>(a)]}
    modal={p => <ClaimModal key={p.item?.id ?? 'new'} {...p} />} />
)

/* ───────── Entretiens ───────── */
const CORR_TONE = { CORROBORATED: 'ok', UNCORROBORATED: 'warn', CONTRADICTED: 'bad' } as const
function InterviewModal({ item, save, saving, onClose }: { item: Interview | null; save: (b: Record<string, unknown>) => void; saving: boolean; onClose: () => void }) {
  const [f, setF] = useState({ interviewee: item?.interviewee ?? '', function: item?.function ?? '', held_on: item?.held_on ?? '', statement: item?.statement ?? '', corroboration: item?.corroboration ?? 'UNCORROBORATED' })
  return (
    <Modal open onClose={onClose} title={item ? 'Modifier l’entretien' : 'Nouvel entretien'} description="Une déclaration non corroborée par la visite ne constitue pas un constat."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={saving} disabled={!f.interviewee.trim() || !f.statement.trim()} onClick={() => save({ ...f, held_on: f.held_on || null })}>Enregistrer</Button></>}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3"><Input label="Interlocuteur" value={f.interviewee} onChange={e => setF({ ...f, interviewee: e.target.value })} /><Input label="Fonction" value={f.function} onChange={e => setF({ ...f, function: e.target.value })} /></div>
        <Input label="Date" type="date" value={f.held_on} onChange={e => setF({ ...f, held_on: e.target.value })} />
        <Textarea label="Déclaration" value={f.statement} onChange={e => setF({ ...f, statement: e.target.value })} />
        <Select label="Corroboration" value={f.corroboration} onChange={e => setF({ ...f, corroboration: e.target.value as typeof f.corroboration })}><option value="UNCORROBORATED">Non corroboré</option><option value="CORROBORATED">Corroboré par la visite</option><option value="CONTRADICTED">Contredit par la visite</option></Select>
      </div>
    </Modal>
  )
}
export const InterviewsTab = ({ siteId, readOnly }: { siteId: string; readOnly: boolean }) => (
  <RecordTab<Interview> resource="interviews" siteId={siteId} readOnly={readOnly} title="Entretiens" subtitle="Déclarations recueillies, avec leur statut de corroboration." addLabel="Nouvel entretien" empty="Aucun entretien."
    columns={a => [
      { key: 'w', header: 'Interlocuteur', cell: i => <div><div className="font-semibold">{i.interviewee}</div><div className="text-xs text-muted">{[i.function, i.held_on ? fmtDate(i.held_on) : null].filter(Boolean).join(' · ') || '—'}</div></div> },
      { key: 's', header: 'Déclaration', cell: i => <span className="line-clamp-2">{i.statement}</span> },
      { key: 'c', header: 'Statut', cell: i => <Badge tone={CORR_TONE[i.corroboration]}>{i.corroboration_label}</Badge> },
      actionCol<Interview>(a)]}
    modal={p => <InterviewModal key={p.item?.id ?? 'new'} {...p} />} />
)
