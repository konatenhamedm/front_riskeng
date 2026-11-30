import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { AlertTriangle, ClipboardCheck, Clock, LayoutDashboard, ListChecks, ListTodo, ShieldAlert, Wallet } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '@/lib/api'
import { useUser } from '@/lib/auth'
import { fmtFCFA, fmtPct } from '@/lib/format'
import type { Dashboard, Rating } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Card, CardHeader } from '../../components/ui/Card'
import { ErrorState, PageHeader } from '../../components/ui/misc'
import { DrilldownModal } from './DrilldownModal'
import { ScopeFilters, useScopeFilters } from './ScopeFilters'

const C = { ok: '#1E8E5A', warn: '#E08A00', bad: '#C9374A', info: '#2C7DA0', neutral: '#8C96A0', brand: '#1D6079', amber: '#E0A526', p1: '#D92D20' }
const RATING_COLOR: Record<Rating, string> = { SATISFACTORY: C.ok, TO_IMPROVE: C.warn, INSUFFICIENT: C.bad, NOT_APPLICABLE: C.info, NOT_VERIFIED: C.neutral }
const M = (v: number) => `${(v / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M`

/** Tuile d'indicateur : valeur, dénominateur et « comment c'est calculé » ; un clic ouvre les lignes qui la composent. */
function Tile({ label, value, sub, icon, tone, onClick }: { label: string; value: ReactNode; sub?: ReactNode; icon: ReactNode; tone?: 'ok' | 'warn' | 'bad' | 'info'; onClick?: () => void }) {
  const color = { ok: C.ok, warn: C.warn, bad: C.bad, info: C.info }[tone ?? 'info'] ?? C.brand
  const inner = (<><span className="flex size-9 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: color }} aria-hidden>{icon}</span>
    <span className="min-w-0 text-left"><span className="block text-xs font-bold uppercase tracking-wider text-muted">{label}</span><span className="block text-2xl font-bold leading-tight tabular-nums">{value}</span>{sub && <span className="block text-xs text-muted">{sub}</span>}</span></>)
  const cls = 'flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card'
  return onClick ? <button type="button" onClick={onClick} className={`${cls} w-full transition-colors hover:bg-surface-2`} aria-label={`${label} : ouvrir le détail`}>{inner}</button> : <div className={cls}>{inner}</div>
}

function Rate({ n, d }: { n: number; d: number }) {
  const pct = d ? Math.round((n / d) * 100) : 0
  return <div className="flex min-w-[130px] items-center gap-2"><div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-ok" style={{ width: `${pct}%` }} /></div>
    <span className="whitespace-nowrap text-xs font-semibold tabular-nums">{n}/{d}{d ? ` · ${pct} %` : ''}</span></div>
}

const tip = { contentStyle: { borderRadius: 12, border: '1px solid var(--line)', fontSize: 12 } }

export function DashboardPage() {
  const me = useUser()
  const f = useScopeFilters()
  const [drill, setDrill] = useState<string | null>(null)
  const q = useQuery({ queryKey: ['dashboard', f.params], enabled: f.ready, queryFn: () => api.get<Dashboard>('/quality/dashboard/', f.params) })
  const d = q.data
  const open = (k: string) => setDrill(k)
  const ratings = d ? (Object.keys(d.controls.ratings) as Rating[]).map(k => ({ key: k, name: d.controls.rating_labels[k], value: d.controls.ratings[k] })) : []
  const a = d?.actions
  const actionBars = a ? [
    { key: 'status:OPEN', name: 'Ouvertes', value: a.by_status.OPEN ?? 0, color: C.info }, { key: 'status:IN_PROGRESS', name: 'En cours', value: a.by_status.IN_PROGRESS ?? 0, color: C.brand },
    { key: 'status:BLOCKED', name: 'Bloquées', value: a.by_status.BLOCKED ?? 0, color: C.warn }, { key: 'closed_at_visit', name: 'Clôturées à la visite', value: a.closed_at_visit, color: C.ok },
    { key: 'closed_after_visit', name: 'Clôturées après la visite', value: a.closed_after_visit, color: '#5BB98A' },
  ] : []
  const caps = d?.capitals.categories.filter(c => c.sites_total > 0).map(c => ({ key: c.category, name: c.label, Déclaré: Number(c.declared), Évalué: Number(c.evaluated), incomplete: !c.complete })) ?? []
  const scen = d?.scenarios.map(s => ({ name: `${s.site} — ${s.name}`, 'DM nets': Number(s.dm_nets ?? 0), 'PE': Number(s.pe_total), partial: s.partial })) ?? []

  return (
    <div className="space-y-4">
      <PageHeader icon={<LayoutDashboard className="size-5" />} title="Tableau de bord" subtitle={`Bonjour ${me?.first_name ?? ''}. Chaque indicateur affiche son numérateur et son dénominateur ; cliquez pour voir les lignes qui le composent.`} />
      <ScopeFilters f={f} />
      {!f.ready && <p className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">Choisissez {f.state.scope === 'mission' ? 'une mission' : 'un dossier'} pour afficher ses indicateurs.</p>}
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.isLoading && f.ready && <p className="text-sm text-muted">Calcul des indicateurs…</p>}

      {d && <>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Tile label="Contrôles documentés" icon={<ClipboardCheck className="size-5" />} tone="ok" value={<>{d.controls.numerator}<span className="text-base font-semibold text-muted"> / {d.controls.denominator}</span></>}
            sub={`${d.controls.rate != null ? fmtPct(d.controls.rate) : '—'} des contrôles applicables · taux groupe sur effectifs cumulés`} onClick={() => open('controls.documented')} />
          <Tile label="Non vérifiés" icon={<Clock className="size-5" />} tone="warn" value={d.controls.pending} sub="valeur initiale, à renseigner" onClick={() => open('controls.pending')} />
          <Tile label="Incomplets" icon={<ListChecks className="size-5" />} tone="warn" value={d.controls.incomplete} sub={`${d.controls.na_anomaly} N/A sans motif`} onClick={() => open('controls.incomplete')} />
          <Tile label="N/A justifiés" icon={<ClipboardCheck className="size-5" />} tone="info" value={d.controls.na_justified} sub="exclus des applicables" onClick={() => open('controls.na_justified')} />
          <Tile label="Actions actives" icon={<ListTodo className="size-5" />} value={d.actions.active} sub={`${d.actions.total} au total`} onClick={() => open('actions.active')} />
          <Tile label="En retard" icon={<AlertTriangle className="size-5" />} tone={d.actions.overdue ? 'bad' : 'ok'} value={d.actions.overdue} sub={d.actions.overdue ? `dont ${d.actions.overdue_on_target_basis} sur échéance cible` : 'à la date de suivi'} onClick={() => open('actions.overdue')} />
          <Tile label="Alertes P1" icon={<ShieldAlert className="size-5" />} tone={d.actions.p1_active ? 'bad' : 'ok'} value={d.actions.p1_active} sub="échéance le jour même" onClick={() => open('actions.priority:P1')} />
          <Tile label="Budget indicatif" icon={<Wallet className="size-5" />} value={fmtFCFA(d.actions.budget)} sub={d.actions.budget_missing ? `${d.actions.budget_missing} action(s) non chiffrée(s)` : 'chaque action comptée une fois'} />
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <Card><CardHeader title="Appréciations des contrôles" subtitle="Cliquez sur une barre pour lister les contrôles" />
            <div className="h-72 p-3"><ResponsiveContainer width="100%" height="100%"><BarChart data={ratings} layout="vertical" margin={{ left: 20, right: 40 }}><CartesianGrid horizontal={false} stroke="var(--line)" />
              <XAxis type="number" allowDecimals={false} /><YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 12 }} /><Tooltip {...tip} />
              <Bar dataKey="value" name="Contrôles" radius={[0, 6, 6, 0]} cursor="pointer" onClick={(x: { key?: string; payload?: { key?: string } }) => open(`controls.rating:${x.payload?.key ?? x.key}`)}>
                {ratings.map(r => <Cell key={r.key} fill={RATING_COLOR[r.key]} />)}<LabelList dataKey="value" position="right" style={{ fontSize: 12, fontWeight: 700 }} /></Bar></BarChart></ResponsiveContainer></div></Card>

          <Card><CardHeader title="Actions par état" subtitle="Constats à la visite et clôtures enregistrées après celle-ci, distingués" />
            <div className="h-72 p-3"><ResponsiveContainer width="100%" height="100%"><BarChart data={actionBars} margin={{ top: 20, right: 10 }}><CartesianGrid vertical={false} stroke="var(--line)" /><XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} /><YAxis allowDecimals={false} /><Tooltip {...tip} />
              <Bar dataKey="value" name="Actions" radius={[6, 6, 0, 0]} cursor="pointer" onClick={(x: { key?: string; payload?: { key?: string } }) => open(`actions.${x.payload?.key ?? x.key}`)}>{actionBars.map(b => <Cell key={b.key} fill={b.color} />)}<LabelList dataKey="value" position="top" style={{ fontSize: 12, fontWeight: 700 }} /></Bar></BarChart></ResponsiveContainer></div>
            <div className="grid grid-cols-3 gap-2 border-t border-line p-4 text-center text-sm"><div><div className="text-xl font-bold">{d.visit_vs_closure.findings_at_visit}</div><div className="text-xs text-muted">constats à la visite</div></div>
              <div><div className="text-xl font-bold" style={{ color: C.ok }}>{d.visit_vs_closure.closures_at_visit}</div><div className="text-xs text-muted">clôtures à la visite</div></div>
              <div><div className="text-xl font-bold" style={{ color: C.info }}>{d.visit_vs_closure.closures_after_visit}</div><div className="text-xs text-muted">clôtures après la visite</div></div></div></Card>

          <Card><CardHeader title="Capitaux par catégorie" subtitle="Déclaré et évalué (M FCFA), sur les sites dont la catégorie est complète" />
            {caps.length === 0 ? <p className="p-6 text-sm text-muted">Aucun capital chiffré dans ce périmètre.</p> : <>
              <div className="h-72 p-3"><ResponsiveContainer width="100%" height="100%"><BarChart data={caps} margin={{ top: 20, right: 10 }}><CartesianGrid vertical={false} stroke="var(--line)" /><XAxis dataKey="name" tick={{ fontSize: 11 }} /><YAxis tickFormatter={M} width={60} /><Tooltip {...tip} formatter={(v: number) => fmtFCFA(v)} /><Legend />
                <Bar dataKey="Déclaré" fill={C.info} radius={[6, 6, 0, 0]} cursor="pointer" onClick={(x: { key?: string; payload?: { key?: string } }) => open(`capitals.${x.payload?.key ?? x.key}`)}><LabelList dataKey="Déclaré" position="top" formatter={M} style={{ fontSize: 11, fontWeight: 700 }} /></Bar>
                <Bar dataKey="Évalué" fill={C.brand} radius={[6, 6, 0, 0]} cursor="pointer" onClick={(x: { key?: string; payload?: { key?: string } }) => open(`capitals.${x.payload?.key ?? x.key}`)}><LabelList dataKey="Évalué" position="top" formatter={M} style={{ fontSize: 11, fontWeight: 700 }} /></Bar></BarChart></ResponsiveContainer></div>
              <ul className="divide-y divide-line border-t border-line text-sm">{d.capitals.categories.filter(c => c.sites_total > 0).map(c => (
                <li key={c.category} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"><span className="font-medium">{c.label}</span>
                  <span className="flex items-center gap-2">{c.gap?.status === 'OK' ? <span className="tabular-nums">{fmtFCFA(c.gap.value)} · {fmtPct(c.gap_pct?.value == null ? null : Number(c.gap_pct.value))}</span> : <span className="text-warn">écart à compléter</span>}
                    {!c.complete && <Badge tone="warn" className="cursor-help" >{c.sites_incomplete.length} site(s) incomplet(s)</Badge>}</span></li>))}</ul></>}</Card>

          <Card><CardHeader title="Dommages matériels nets et pertes d’exploitation" subtitle="Par scénario (M FCFA) ; les scénarios alternatifs restent individualisés" />
            {scen.length === 0 ? <p className="p-6 text-sm text-muted">Aucun scénario dans ce périmètre.</p> : (
              <div className="h-72 p-3"><ResponsiveContainer width="100%" height="100%"><BarChart data={scen} margin={{ top: 20, right: 10 }}><CartesianGrid vertical={false} stroke="var(--line)" /><XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} /><YAxis tickFormatter={M} width={60} /><Tooltip {...tip} formatter={(v: number) => fmtFCFA(v)} /><Legend />
                <Bar dataKey="DM nets" stackId="s" fill={C.warn} cursor="pointer" onClick={() => open('scenarios')}><LabelList dataKey="DM nets" position="center" formatter={(v: number) => (v ? M(v) : '')} style={{ fontSize: 11, fill: '#fff', fontWeight: 700 }} /></Bar>
                <Bar dataKey="PE" stackId="s" fill={C.bad} radius={[6, 6, 0, 0]} cursor="pointer" onClick={() => open('scenarios')}><LabelList dataKey="PE" position="center" formatter={(v: number) => (v ? M(v) : '')} style={{ fontSize: 11, fill: '#fff', fontWeight: 700 }} /></Bar></BarChart></ResponsiveContainer></div>)}</Card>
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <Card><CardHeader title="Par thème" subtitle="Documentés / applicables" />
            <ul className="divide-y divide-line">{d.by_theme.map(t => <li key={t.theme_id}><button type="button" onClick={() => open(`controls.theme:${t.theme_id}`)} className="flex w-full flex-wrap items-center justify-between gap-2 px-5 py-3 text-left text-sm hover:bg-surface-2"><span className="font-medium">{t.theme}</span><Rate n={t.numerator} d={t.denominator} /></button></li>)}
              {d.by_theme.length === 0 && <li className="px-5 py-4 text-sm text-muted">Aucun contrôle.</li>}</ul></Card>
          <Card><CardHeader title="Par ingénieur" subtitle="Dossiers suivis et avancement" />
            <ul className="divide-y divide-line">{d.by_engineer.map(e => <li key={e.engineer} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"><span><span className="font-medium">{e.engineer}</span> <span className="text-xs text-muted">· {e.sites} dossier(s)</span></span><Rate n={e.numerator} d={e.denominator} /></li>)}
              {d.by_engineer.length === 0 && <li className="px-5 py-4 text-sm text-muted">Aucun ingénieur.</li>}</ul></Card>
        </div>

        <Card><CardHeader title="Dossiers" subtitle={`${d.scope.sites} dossier(s) · date de suivi ${new Date(d.scope.as_of).toLocaleDateString('fr-FR')}`} />
          <ul className="divide-y divide-line">{d.by_site.map(s => (
            <li key={s.site_id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm"><div><Link to="/dossiers/$id" params={{ id: s.site_id }} className="font-semibold text-brand hover:underline">{s.site}</Link><div className="text-xs text-muted">{s.mission} · {s.engineer}</div></div>
              <div className="flex flex-wrap items-center gap-3"><Badge tone="neutral">{s.status_label}</Badge><Badge tone={s.actions_active ? 'info' : 'neutral'}>{s.actions_active} action(s)</Badge><Rate n={s.numerator} d={s.denominator} /></div></li>))}
            {d.by_site.length === 0 && <li className="px-5 py-4 text-sm text-muted">Aucun dossier dans ce périmètre.</li>}</ul></Card>
      </>}
      {drill && <DrilldownModal indicator={drill} params={f.params} onClose={() => setDrill(null)} />}
    </div>
  )
}
