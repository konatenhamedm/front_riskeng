import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, BadgeCheck, CalendarPlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/api'
import { fmtDate, fmtFCFA } from '@/lib/format'
import type { Margin, Period, Scenario } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { CalcCell } from '../../components/ui/CalcCell'
import { Card, CardHeader } from '../../components/ui/Card'
import { Input, Select, Textarea, Toggle } from '../../components/ui/Field'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { ErrorState } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'

const num = (v: string | null | undefined) => v ?? ''
const toNum = (v: string) => (v === '' ? null : v.replace(',', '.'))
const refreshAll = (qc: ReturnType<typeof useQueryClient>) => ['scenarios', 'margin'].forEach(k => qc.invalidateQueries({ queryKey: [k] }))

// ───────── Marge d'assurance ─────────
export function MarginCard({ siteId, readOnly, isManager }: { siteId: string; readOnly: boolean; isManager: boolean }) {
  const toast = useToast()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['margin', siteId], queryFn: () => api.get<Margin>('/pe/margin/', { mission_site: siteId }) })
  const m = q.data
  const [f, setF] = useState<Record<string, string> | null>(null)
  const v = f ?? { ca_reference: num(m?.ca_reference), charges_deductibles: num(m?.charges_deductibles), adjustments: num(m?.adjustments), adjustments_doc: m?.adjustments_doc ?? '', indemnity_period_months: String(m?.indemnity_period_months ?? ''), seasonality: m?.seasonality ?? '', source: m?.source ?? '' }
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<Margin>('/pe/margin/', { mission_site: siteId, ...body }),
    onSuccess: () => { toast.success('Marge enregistrée.'); setF(null); qc.invalidateQueries({ queryKey: ['margin'] }) }, onError: e => toast.error(e),
  })
  const set = (k: string, val: string) => setF({ ...v, [k]: val })
  const submit = () => save.mutate({ ca_reference: toNum(v.ca_reference), charges_deductibles: toNum(v.charges_deductibles), adjustments: toNum(v.adjustments), adjustments_doc: v.adjustments_doc,
    indemnity_period_months: v.indemnity_period_months === '' ? null : Number(v.indemnity_period_months), seasonality: v.seasonality, source: v.source })
  return (
    <Card>
      <CardHeader title="Marge d’assurance" subtitle="CA de référence − charges déductibles + ajustements documentés. Le taux n’est calculé que sur une base validée, pour un CA positif et une marge comprise entre zéro et le CA." />
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      <div className="grid gap-3 p-5 sm:grid-cols-3">
        <Input label="CA de référence (FCFA)" inputMode="decimal" disabled={readOnly} value={v.ca_reference} onChange={e => set('ca_reference', e.target.value)} />
        <Input label="Charges déductibles (FCFA)" inputMode="decimal" disabled={readOnly} value={v.charges_deductibles} onChange={e => set('charges_deductibles', e.target.value)} />
        <Input label="Ajustements documentés (FCFA)" inputMode="decimal" disabled={readOnly} value={v.adjustments} onChange={e => set('adjustments', e.target.value)} hint="Vide = 0" />
        <div className="sm:col-span-3"><Textarea label="Justification des ajustements" disabled={readOnly} value={v.adjustments_doc} onChange={e => set('adjustments_doc', e.target.value)} /></div>
        <Input label="Durée d’indemnisation (mois)" type="number" min={0} disabled={readOnly} value={v.indemnity_period_months} onChange={e => set('indemnity_period_months', e.target.value)} />
        <Input label="Source" disabled={readOnly} value={v.source} onChange={e => set('source', e.target.value)} placeholder="Comptes 2026 certifiés…" />
        <Input label="Saisonnalité" disabled={readOnly} value={v.seasonality} onChange={e => set('seasonality', e.target.value)} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4">
        <div className="flex flex-wrap items-center gap-6 text-sm">
          <div><div className="text-xs text-muted">Marge assurance</div><div className="text-lg"><CalcCell calc={m?.report.margin} /></div></div>
          <div><div className="text-xs text-muted">Taux de marge</div><div className="text-lg"><CalcCell calc={m?.report.rate} unit="%" /></div></div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isManager && !readOnly && <Toggle checked={!!m?.base_validated} onChange={val => save.mutate({ base_validated: val })} label="Base validée" />}
          {!isManager && <Badge tone={m?.base_validated ? 'ok' : 'neutral'} dot>{m?.base_validated ? 'Base validée' : 'Base à valider par le responsable'}</Badge>}
          {!readOnly && <Button loading={save.isPending} disabled={!f} onClick={submit}>Enregistrer</Button>}
        </div>
      </div>
    </Card>
  )
}

// ───────── Scénarios et périodes ─────────
const DAMAGES: [string, string][] = [['damage_buildings', 'Dommages bâtiments'], ['damage_equipment', 'Dommages matériels'], ['damage_stock_own', 'Dommages stocks propres'], ['third_party_goods', 'Biens de tiers'], ['extra_costs', 'Frais'], ['salvage', 'Sauvetage']]

function ScenarioModal({ scenario, scope, sites, onClose }: { scenario: Scenario | null; scope: { siteId?: string; missionId?: string }; sites: { id: string; name: string }[]; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const common = !!scope.missionId
  const [f, setF] = useState<Record<string, string>>({ kind: scenario?.kind ?? (common ? 'COMMON' : 'MAIN'), name: scenario?.name ?? '', event: scenario?.event ?? '', hypotheses: scenario?.hypotheses ?? '',
    dependency_assumptions: scenario?.dependency_assumptions ?? '', recovery_horizon_months: String(scenario?.recovery_horizon_months ?? ''), ...Object.fromEntries(DAMAGES.map(([k]) => [k, num((scenario as unknown as Record<string, string | null>)?.[k])])) })
  const [perimeter, setPerimeter] = useState<string[]>(scenario?.sites ?? [])
  const m = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = { ...f, recovery_horizon_months: f.recovery_horizon_months === '' ? null : Number(f.recovery_horizon_months), ...Object.fromEntries(DAMAGES.map(([k]) => [k, toNum(f[k])])) }
      if (common) body.sites = perimeter
      return scenario ? api.patch(`/pe/scenarios/${scenario.id}/`, body) : api.post('/pe/scenarios/', { ...body, ...(common ? { mission: scope.missionId } : { mission_site: scope.siteId }) })
    },
    onSuccess: () => { toast.success('Scénario enregistré.'); refreshAll(qc); onClose() }, onError: e => toast.error(e),
  })
  const set = (k: string, v: string) => setF(x => ({ ...x, [k]: v }))
  return (
    <Modal open onClose={onClose} size="lg" title={scenario ? `Modifier « ${scenario.name} »` : 'Nouveau scénario'} description={common ? 'Scénario commun : événement, périmètre et hypothèses de dépendance obligatoires.' : 'Scénario individualisé pour ce site.'}
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!f.name.trim()} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3"><div className="sm:col-span-2"><Input label="Nom du scénario" value={f.name} onChange={e => set('name', e.target.value)} /></div>
          {!common && !scenario && <Select label="Type" value={f.kind} onChange={e => set('kind', e.target.value)}><option value="MAIN">Principal</option><option value="ALTERNATIVE">Alternatif</option></Select>}</div>
        <Textarea label="Événement" value={f.event} onChange={e => set('event', e.target.value)} placeholder="Ex. Incendie du bâtiment de production" />
        <Textarea label="Hypothèses de dommages et d’interruption" value={f.hypotheses} onChange={e => set('hypotheses', e.target.value)} />
        {common && <Textarea label="Hypothèses de dépendance" value={f.dependency_assumptions} onChange={e => set('dependency_assumptions', e.target.value)} />}
        {common && <div><div className="mb-1.5 text-[13px] font-medium">Périmètre ({perimeter.length} site(s))</div><div className="space-y-1.5 rounded-xl border border-line p-3">{sites.map(s => <label key={s.id} className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-[var(--brand)]" checked={perimeter.includes(s.id)} onChange={() => setPerimeter(p => p.includes(s.id) ? p.filter(x => x !== s.id) : [...p, s.id])} />{s.name}</label>)}</div></div>}
        <Input label="Horizon de reprise (mois)" type="number" min={1} value={f.recovery_horizon_months} onChange={e => set('recovery_horizon_months', e.target.value)} hint="Les périodes de PE doivent le couvrir exactement." />
        <div className="grid gap-3 sm:grid-cols-3">{DAMAGES.map(([k, l]) => <Input key={k} label={`${l} (FCFA)`} inputMode="decimal" value={f[k]} onChange={e => set(k, e.target.value)} hint={['third_party_goods', 'extra_costs', 'salvage'].includes(k) ? 'Vide = 0' : undefined} />)}</div>
      </div>
    </Modal>
  )
}

function PeriodModal({ scenario, period, onClose }: { scenario: Scenario; period: Period | null; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [f, setF] = useState({ label: period?.label ?? `Période ${scenario.periods.length + 1}`, start_date: period?.start_date ?? '', end_date: period?.end_date ?? '', expected_revenue: num(period?.expected_revenue), residual_revenue: num(period?.residual_revenue),
    margin_rate: num(period?.margin_rate), fixed_charge_savings: num(period?.fixed_charge_savings), extra_costs: num(period?.extra_costs), source: period?.source ?? '', rate_validated: period?.rate_validated ?? false })
  const m = useMutation({
    mutationFn: () => {
      const body = { ...f, start_date: f.start_date || null, end_date: f.end_date || null, expected_revenue: toNum(f.expected_revenue), residual_revenue: toNum(f.residual_revenue), margin_rate: toNum(f.margin_rate),
        fixed_charge_savings: toNum(f.fixed_charge_savings), extra_costs: toNum(f.extra_costs) }
      return period ? api.patch(`/pe/periods/${period.id}/`, body) : api.post(`/pe/scenarios/${scenario.id}/periods/`, body)
    },
    onSuccess: () => { toast.success('Période enregistrée.'); refreshAll(qc); onClose() }, onError: e => toast.error(e),
  })
  const set = (k: keyof typeof f, v: string | boolean) => setF(x => ({ ...x, [k]: v }))
  return (
    <Modal open onClose={onClose} size="lg" title={period ? `Modifier ${period.label}` : 'Nouvelle période'} description="PE = (CA attendu − CA résiduel) × taux de marge − économies de charges fixes + frais supplémentaires."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!f.label.trim()} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><Input label="Libellé" value={f.label} onChange={e => set('label', e.target.value)} /></div>
        <Input label="Début" type="date" value={f.start_date} onChange={e => set('start_date', e.target.value)} /><Input label="Fin" type="date" value={f.end_date} onChange={e => set('end_date', e.target.value)} />
        <Input label="CA attendu (FCFA)" inputMode="decimal" value={f.expected_revenue} onChange={e => set('expected_revenue', e.target.value)} /><Input label="CA résiduel (FCFA)" inputMode="decimal" value={f.residual_revenue} onChange={e => set('residual_revenue', e.target.value)} />
        <Input label="Taux de marge (%)" inputMode="decimal" value={f.margin_rate} onChange={e => set('margin_rate', e.target.value)} />
        <Input label="Source" value={f.source} onChange={e => set('source', e.target.value)} />
        <Input label="Économies de charges fixes (FCFA)" inputMode="decimal" value={f.fixed_charge_savings} onChange={e => set('fixed_charge_savings', e.target.value)} hint="Vide = 0 ; entre 0 et la perte de marge." />
        <Input label="Frais supplémentaires (FCFA)" inputMode="decimal" value={f.extra_costs} onChange={e => set('extra_costs', e.target.value)} hint="Vide = 0" />
        <div className="sm:col-span-2"><Toggle checked={f.rate_validated} onChange={v => set('rate_validated', v)} label="Taux de marge validé" /></div>
      </div>
    </Modal>
  )
}

function ScenarioCard({ sc, readOnly, isManager, sites, scope }: { sc: Scenario; readOnly: boolean; isManager: boolean; sites: { id: string; name: string }[]; scope: { siteId?: string; missionId?: string } }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [edit, setEdit] = useState(false)
  const [period, setPeriod] = useState<Period | 'new' | null>(null)
  const [del, setDel] = useState<'sc' | Period | null>(null)
  const r = sc.report
  const validate = useMutation({ mutationFn: () => api.post(`/pe/scenarios/${sc.id}/validate/`), onSuccess: () => { toast.success('Total validé : instantané figé avec les versions de formules.'); refreshAll(qc) }, onError: e => toast.error(e) })
  const remove = useMutation({ mutationFn: () => del === 'sc' ? api.del(`/pe/scenarios/${sc.id}/`) : api.del(`/pe/periods/${(del as Period).id}/`), onSuccess: () => { toast.success('Supprimé.'); setDel(null); refreshAll(qc) }, onError: e => { toast.error(e); setDel(null) } })
  const kindLabel = { MAIN: 'Principal', ALTERNATIVE: 'Alternatif', COMMON: 'Commun' }[sc.kind]
  return (
    <Card>
      <CardHeader title={`${sc.name} · ${kindLabel}${sc.is_validated ? ' · validé' : ''}`} subtitle={sc.event || 'Événement à documenter'}
        action={!readOnly && <div className="flex gap-2"><Button size="sm" variant="secondary" icon={<Pencil className="size-4" />} onClick={() => setEdit(true)}>Modifier</Button><Button size="sm" variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => setDel('sc')} aria-label="Supprimer le scénario" /></div>} />
      <div className="grid gap-3 border-b border-line p-5 sm:grid-cols-4">
        <div><div className="text-xs text-muted">DM nets</div><div className="text-lg"><CalcCell calc={r.dm_nets} /></div></div>
        <div><div className="text-xs text-muted">PE des périodes complètes ({r.complete_periods}/{r.total_periods})</div><div className="text-lg font-semibold tabular-nums">{fmtFCFA(r.pe_total)}</div></div>
        <div><div className="text-xs text-muted">Total économique {r.partial && <Badge tone="warn">partiel</Badge>}</div><div className="text-lg">{r.total ? <CalcCell calc={r.total} /> : <span className="text-sm font-semibold text-warn">À compléter</span>}</div></div>
        <div><div className="text-xs text-muted">Horizon · couverture</div><div className="text-lg font-semibold">{sc.recovery_horizon_months ?? '—'} mois · {r.months_covered} mois</div></div>
      </div>
      <div className="p-5">
        <div className="mb-2 flex items-center justify-between"><div className="text-[13px] font-semibold">Périodes de perte d’exploitation</div>{!readOnly && <Button size="sm" variant="secondary" icon={<CalendarPlus className="size-4" />} onClick={() => setPeriod('new')}>Ajouter une période</Button>}</div>
        {sc.periods.length === 0 && <p className="text-sm text-muted">Aucune période : le total ne peut pas être validé.</p>}
        <div className="space-y-2">{sc.periods.map((p, i) => { const pr = r.periods[i]; return (
          <div key={p.id} className="rounded-xl border border-line p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><span className="font-semibold">{p.label}</span> <span className="text-xs text-muted">{p.start_date ? fmtDate(p.start_date) : '—'} → {p.end_date ? fmtDate(p.end_date) : '—'}{pr?.months != null ? ` · ${pr.months} mois` : ''}</span></div>
              <div className="flex items-center gap-2">{pr?.complete ? <Badge tone="ok" dot>Complète</Badge> : <Badge tone="warn">Incomplète</Badge>}<span className="text-base"><CalcCell calc={pr?.calc} /></span>
                {!readOnly && <><button aria-label="Modifier la période" onClick={() => setPeriod(p)} className="rounded-lg p-1.5 text-muted hover:bg-surface-2"><Pencil className="size-4" /></button><button aria-label="Supprimer la période" onClick={() => setDel(p)} className="rounded-lg p-1.5 text-muted hover:bg-bad-soft hover:text-bad"><Trash2 className="size-4" /></button></>}</div></div>
            {pr && pr.issues.length > 0 && <ul className="mt-1.5 list-inside list-disc text-xs text-warn">{pr.issues.map(x => <li key={x}>{x}</li>)}</ul>}
          </div>) })}</div>
        {r.blockers.length > 0 && <div role="alert" className="mt-4 space-y-1 rounded-xl bg-warn-soft p-3.5 text-sm text-warn"><div className="flex items-center gap-2 font-semibold"><AlertTriangle className="size-4" />Le total ne peut pas être validé</div><ul className="list-inside list-disc">{r.blockers.map(b => <li key={b}>{b}</li>)}</ul></div>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          {sc.is_validated ? <p className="text-sm text-muted">Validé par {sc.validated_by_name ?? '—'} · total {fmtFCFA(sc.validated_total)} · {Object.entries(sc.validated_formulas).map(([k, v]) => `${k} v${v}`).join(' · ')}</p> : <span />}
          {isManager && !readOnly && !sc.is_validated && <Button icon={<BadgeCheck className="size-4" />} disabled={!r.can_validate} loading={validate.isPending} onClick={() => validate.mutate()}>Valider le total</Button>}
        </div>
      </div>
      {edit && <ScenarioModal scenario={sc} scope={scope} sites={sites} onClose={() => setEdit(false)} />}
      {period && <PeriodModal key={period === 'new' ? 'new' : period.id} scenario={sc} period={period === 'new' ? null : period} onClose={() => setPeriod(null)} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} danger title="Supprimer ?" confirmLabel="Supprimer" loading={remove.isPending} message={del === 'sc' ? 'Le scénario et ses périodes seront supprimés.' : 'La période sera supprimée ; la validation du total sera retirée.'} onConfirm={() => remove.mutate()} />
    </Card>
  )
}

export function ScenariosSection({ scope, readOnly, isManager, sites = [] }: { scope: { siteId?: string; missionId?: string }; readOnly: boolean; isManager: boolean; sites?: { id: string; name: string }[] }) {
  const [creating, setCreating] = useState(false)
  const q = useQuery({ queryKey: ['scenarios', scope], queryFn: () => api.get<Scenario[]>('/pe/scenarios/', scope.missionId ? { mission: scope.missionId } : { mission_site: scope.siteId }) })
  const common = !!scope.missionId
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-base font-semibold">{common ? 'Scénarios communs à plusieurs sites' : 'Scénarios de sinistre'}</h3>
        <p className="text-xs text-muted">{common ? 'Un événement, un périmètre et des hypothèses de dépendance documentés. Les scénarios alternatifs restent individualisés par site.' : 'Dommages matériels nets, puis perte d’exploitation par période ; le total ne se valide que si toutes les périodes sont complètes.'}</p></div>
        {!readOnly && <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>Nouveau scénario</Button>}</div>
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data?.length === 0 && <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">Aucun scénario.</p>}
      {q.data?.map(sc => <ScenarioCard key={`${sc.id}-${sc.periods.length}`} sc={sc} readOnly={readOnly} isManager={isManager} sites={sites} scope={scope} />)}
      {creating && <ScenarioModal scenario={null} scope={scope} sites={sites} onClose={() => setCreating(false)} />}
    </div>
  )
}
