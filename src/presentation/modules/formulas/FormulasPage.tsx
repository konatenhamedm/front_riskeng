import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Calculator, Plus, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/api'
import { hasRole, useUser } from '@/lib/auth'
import { PRIORITY_COLOR } from '@/lib/format'
import type { Formula, Parameter, PriorityScale } from '@/lib/types'
import { ActionButtons } from '@/components/ui/page-components'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { Input } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { ErrorState, PageHeader, Segmented } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'
import { FormulaEditorModal } from './FormulaEditorModal'

function ParameterModal({ param, onClose }: { param: Partial<Parameter> | null; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [f, setF] = useState({ code: param?.code ?? 'p_', label: param?.label ?? '', value: param?.value ? String(Number(param.value)) : '', unit: param?.unit ?? '', description: param?.description ?? '' })
  const m = useMutation({
    mutationFn: () => param?.id ? api.patch(`/formulas/parameters/${param.id}/`, f) : api.post('/formulas/parameters/', f),
    onSuccess: () => { toast.success('Paramètre enregistré : il s’applique immédiatement aux calculs.'); ['parameters', 'formulas'].forEach(k => qc.invalidateQueries({ queryKey: [k] })); onClose() }, onError: e => toast.error(e),
  })
  return (
    <Modal open onClose={onClose} title={param?.id ? `Modifier ${param.code}` : 'Nouveau paramètre'} description="Constante nommée utilisable dans toutes les formules (ex. p_tva, p_coef_regional)."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!f.code || !f.label || f.value === ''} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <Input label="Code" value={f.code} disabled={!!param?.id} onChange={e => setF({ ...f, code: e.target.value.toLowerCase() })} hint="Commence par « p_ » : minuscules, chiffres et _." />
        <Input label="Libellé" value={f.label} onChange={e => setF({ ...f, label: e.target.value })} />
        <div className="grid grid-cols-2 gap-3"><Input label="Valeur" type="number" step="any" value={f.value} onChange={e => setF({ ...f, value: e.target.value })} /><Input label="Unité" value={f.unit} onChange={e => setF({ ...f, unit: e.target.value })} /></div>
        <Input label="Description" value={f.description} onChange={e => setF({ ...f, description: e.target.value })} />
      </div>
    </Modal>
  )
}

function ScaleModal({ scale, onClose }: { scale: PriorityScale | null; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const base = scale?.levels ?? (['P1', 'P2', 'P3', 'P4'] as const).map((p, i) => ({ priority: p, label: `${p} · ${['rouge', 'orange', 'jaune', 'bleu'][i]}`, color: PRIORITY_COLOR[p], target_days: [0, 30, 90, 180][i], requires_same_day_alert: i === 0 }))
  const [name, setName] = useState(scale?.name ?? '')
  const [isDefault, setDefault] = useState(scale?.is_default ?? false)
  const [levels, setLevels] = useState(base.map(l => ({ ...l, color: l.color.startsWith('var') ? '#888888' : l.color })))
  const m = useMutation({
    mutationFn: () => scale ? api.patch(`/priority-scales/${scale.id}/`, { name, is_default: isDefault, levels }) : api.post('/priority-scales/', { name, is_default: isDefault, levels }),
    onSuccess: () => { toast.success('Barème enregistré. Il s’applique aux nouvelles actions ; les échéances déjà émises ne changent pas.'); qc.invalidateQueries({ queryKey: ['scales'] }); onClose() }, onError: e => toast.error(e),
  })
  const set = (i: number, f: Partial<(typeof levels)[number]>) => setLevels(ls => ls.map((l, j) => j === i ? { ...l, ...f } : l))
  return (
    <Modal open onClose={onClose} size="lg" title={scale ? `Barème « ${scale.name} »` : 'Nouveau barème'} description="Délai cible initial de chaque priorité, en jours depuis la date d’émission (P1 : 0 = jour même)."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!name.trim()} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <Input label="Nom du barème" value={name} onChange={e => setName(e.target.value)} />
        <div className="overflow-x-auto rounded-xl border border-line"><table className="w-full text-sm"><thead className="bg-surface-2 text-[11px] uppercase text-muted"><tr><th className="px-3 py-2 text-left">Priorité</th><th className="px-3 py-2 text-left">Libellé</th><th className="px-3 py-2 text-left">Couleur</th><th className="px-3 py-2 text-left">Délai (jours)</th></tr></thead>
          <tbody>{levels.map((l, i) => <tr key={l.priority} className="border-t border-line"><td className="px-3 py-2 font-bold">{l.priority}</td>
            <td className="px-3 py-1.5"><input className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-sm" aria-label={`Libellé ${l.priority}`} value={l.label} onChange={e => set(i, { label: e.target.value })} /></td>
            <td className="px-3 py-1.5"><input type="color" aria-label={`Couleur ${l.priority}`} value={l.color} onChange={e => set(i, { color: e.target.value })} className="h-9 w-14 rounded-lg border border-line" /></td>
            <td className="px-3 py-1.5"><input type="number" min={0} aria-label={`Délai ${l.priority}`} className="w-24 rounded-lg border border-line bg-surface px-2 py-1.5 text-sm" value={l.target_days} onChange={e => set(i, { target_days: Number(e.target.value) })} /></td></tr>)}</tbody></table></div>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-4 accent-[var(--brand)]" checked={isDefault} onChange={e => setDefault(e.target.checked)} />Barème par défaut des nouvelles missions</label>
      </div>
    </Modal>
  )
}

export function FormulasPage() {
  const me = useUser()
  const canEdit = hasRole(me, 'ADMIN')
  const [tab, setTab] = useState<'formulas' | 'params' | 'scales'>('formulas')
  const [editing, setEditing] = useState<Formula | 'new' | null>(null)
  const [param, setParam] = useState<Partial<Parameter> | null>(null)
  const [scale, setScale] = useState<PriorityScale | 'new' | null>(null)
  const qc = useQueryClient()
  const toast = useToast()
  const formulas = useQuery({ queryKey: ['formulas'], queryFn: () => api.get<Formula[]>('/formulas/formulas/') })
  const params = useQuery({ queryKey: ['parameters'], queryFn: () => api.get<Parameter[]>('/formulas/parameters/') })
  const scales = useQuery({ queryKey: ['scales'], queryFn: () => api.get<PriorityScale[]>('/priority-scales/') })
  const delParam = useMutation({ mutationFn: (p: Parameter) => api.del(`/formulas/parameters/${p.id}/`), onSuccess: () => { toast.success('Paramètre supprimé.'); qc.invalidateQueries({ queryKey: ['parameters'] }) }, onError: e => toast.error(e) })

  const groups = (formulas.data ?? []).reduce<Record<string, Formula[]>>((acc, f) => { (acc[f.category_label] ??= []).push(f); return acc }, {})
  const paramCols: Column<Parameter>[] = [
    { key: 'c', header: 'Code', cell: p => <code className="rounded bg-info-soft px-1.5 py-0.5 text-xs font-semibold">{p.code}</code> },
    { key: 'l', header: 'Libellé', cell: p => <div><div className="font-semibold">{p.label}</div>{p.description && <div className="text-xs text-muted">{p.description}</div>}</div> },
    { key: 'v', header: 'Valeur', cell: p => <span className="font-semibold tabular-nums">{Number(p.value).toLocaleString('fr-FR', { maximumFractionDigits: 8 })} {p.unit}</span> },
    ...(canEdit ? [{ key: 'a', header: 'Actions', align: 'right' as const, cell: (p: Parameter) => <ActionButtons onEdit={() => setParam(p)} onDelete={() => delParam.mutate(p)} /> }] : []),
  ]

  return (
    <div className="space-y-4">
      <PageHeader icon={<Calculator className="size-5" />} title="Formules et barèmes" subtitle="Les calculs du logiciel sont paramétrables : modifiez une formule, un paramètre ou un barème, testez-le, et il s’applique aux prochains calculs. Chaque changement est versionné et journalisé."
        actions={canEdit && tab === 'formulas' ? <Button icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>Nouvelle formule libre</Button> : canEdit && tab === 'params' ? <Button icon={<Plus className="size-4" />} onClick={() => setParam({})}>Nouveau paramètre</Button> : canEdit && tab === 'scales' ? <Button icon={<Plus className="size-4" />} onClick={() => setScale('new')}>Nouveau barème</Button> : undefined} />
      <Segmented label="Section" value={tab} onChange={setTab} options={[{ value: 'formulas', label: 'Formules' }, { value: 'params', label: 'Paramètres' }, { value: 'scales', label: 'Barèmes de priorité' }]} />
      {(formulas.error || params.error || scales.error) && <ErrorState error={formulas.error ?? params.error ?? scales.error} onRetry={() => { formulas.refetch(); params.refetch(); scales.refetch() }} />}
      {!canEdit && <p className="rounded-xl bg-info-soft px-4 py-2.5 text-sm text-info">Lecture seule : seul l’administrateur du cabinet modifie les formules. Vous pouvez les consulter et les essayer.</p>}

      {tab === 'formulas' && Object.entries(groups).map(([cat, list]) => (
        <Card key={cat}><CardHeader title={cat} subtitle={`${list.length} formule(s)`} />
          <ul className="divide-y divide-line">{list.map(f => (
            <li key={f.id}><button type="button" onClick={() => setEditing(f)} className="flex w-full flex-col gap-1.5 px-5 py-3.5 text-left hover:bg-surface-2">
              <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{f.label}</span><Badge tone="brand">v{f.current.version_no}</Badge>{f.version_count > 1 && <Badge tone="info">modifiée</Badge>}{!f.is_builtin && <Badge tone="pending">libre</Badge>}<span className="font-mono text-[11px] text-subtle">{f.code}</span></div>
              <code className="break-words text-sm text-muted">{f.current.expression}</code>
            </button></li>))}</ul></Card>))}
      {tab === 'formulas' && formulas.isLoading && <p className="text-sm text-muted">Chargement…</p>}

      {tab === 'params' && <Card><CardHeader title="Paramètres" subtitle="Constantes nommées réutilisables dans les formules" /><DataTable columns={paramCols} rows={params.data} rowKey={p => p.id} loading={params.isLoading} empty="Aucun paramètre. Exemple : p_tva = 18 (%), à utiliser dans une formule par « p_tva »." /></Card>}

      {tab === 'scales' && (scales.data ?? []).map(s => (
        <Card key={s.id}><CardHeader title={s.name} subtitle={s.is_default ? 'Barème par défaut' : undefined} action={canEdit && <Button size="sm" variant="secondary" icon={<SlidersHorizontal className="size-4" />} onClick={() => setScale(s)}>Modifier</Button>} />
          <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-4">{s.levels.map(l => <div key={l.priority} className="rounded-xl border border-line p-3.5" style={{ borderLeft: `4px solid ${l.color}` }}><div className="font-bold">{l.label}</div><div className="mt-1 text-2xl font-bold tabular-nums">{l.target_days === 0 ? 'Jour même' : `${l.target_days} j`}</div>{l.requires_same_day_alert && <div className="mt-1 text-xs font-semibold text-bad">Alerte dès la saisie</div>}</div>)}</div></Card>))}

      {editing && <FormulaEditorModal key={editing === 'new' ? 'new' : `${editing.code}-${editing.current.version_no}`} formula={editing === 'new' ? null : editing} canEdit={canEdit} onClose={() => setEditing(null)} />}
      {param && <ParameterModal key={param.id ?? 'new'} param={param.id ? param : null} onClose={() => setParam(null)} />}
      {scale && <ScaleModal key={scale === 'new' ? 'new' : scale.id} scale={scale === 'new' ? null : scale} onClose={() => setScale(null)} />}
    </div>
  )
}
