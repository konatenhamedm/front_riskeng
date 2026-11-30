import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { ChevronDown, ExternalLink, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/api'
import type { AnomalyRow, Anomalies } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Card } from '../../components/ui/Card'
import { ErrorState, PageHeader } from '../../components/ui/misc'
import { ScopeFilters, useScopeFilters } from './ScopeFilters'

const SEV = { high: { label: 'Élevée', tone: 'bad' as const }, medium: { label: 'Moyenne', tone: 'warn' as const }, low: { label: 'Faible', tone: 'neutral' as const } }

/** Contrôle qualité : anomalies à lever, par type et par gravité, avec lien vers la fiche concernée. */
export function QualityPage() {
  const f = useScopeFilters()
  const nav = useNavigate()
  const [open, setOpen] = useState<string | null>(null)
  const [sev, setSev] = useState('')
  const [all, setAll] = useState(false)
  const q = useQuery({ queryKey: ['anomalies', f.params], enabled: f.ready, queryFn: () => api.get<Anomalies>('/quality/anomalies/', f.params) })
  const d = q.data
  const go = (r: AnomalyRow) => {
    const l = r.link
    if (l.type === 'control') nav({ to: '/dossiers/$id/saisie', params: { id: l.site_id }, search: { control: l.id } })
    else if (l.type === 'action') nav({ to: '/actions', search: { mission_site: l.site_id, priority: undefined, status: undefined, overdue: undefined } })
    else if (l.type === 'calcs') nav({ to: '/dossiers/$id/calculs', params: { id: l.site_id } })
    else nav({ to: '/dossiers/$id', params: { id: l.site_id } })
  }
  const types = (d?.types ?? []).filter(t => (all || t.count > 0) && (!sev || t.severity === sev))
  return (
    <div className="space-y-4">
      <PageHeader icon={<ShieldCheck className="size-5" />} title="Contrôle qualité" subtitle="Anomalies à lever avant soumission, validation et publication : motifs manquants, constats sans action, retards, capitaux incomplets…" count={d?.total} />
      <ScopeFilters f={f} withControlFilters={false} />
      {!f.ready && <p className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">Choisissez {f.state.scope === 'mission' ? 'une mission' : 'un dossier'}.</p>}
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {d && <>
        <div className="grid gap-3 sm:grid-cols-3">{(['high', 'medium', 'low'] as const).map(s => (
          <button key={s} type="button" aria-pressed={sev === s} onClick={() => setSev(sev === s ? '' : s)} className={`rounded-2xl border-2 p-4 text-left shadow-card transition-colors ${sev === s ? 'border-brand bg-brand-soft' : 'border-line bg-surface hover:bg-surface-2'}`}>
            <div className="text-xs font-bold uppercase tracking-wider text-muted">Gravité {SEV[s].label.toLowerCase()}</div><div className="text-3xl font-bold tabular-nums" style={{ color: d.by_severity[s] ? `var(--${s === 'high' ? 'bad' : s === 'medium' ? 'warn' : 'muted'})` : 'var(--ok)' }}>{d.by_severity[s]}</div></button>))}</div>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-4 accent-[var(--brand)]" checked={all} onChange={e => setAll(e.target.checked)} />Afficher aussi les contrôles sans anomalie</label>
        {d.total === 0 && <Card><p className="p-8 text-center text-sm font-semibold text-ok">Aucune anomalie à lever dans ce périmètre.</p></Card>}
        <div className="space-y-3">{types.map(t => (
          <Card key={t.code}>
            <button type="button" aria-expanded={open === t.code} onClick={() => setOpen(open === t.code ? null : t.code)} className="flex w-full items-center gap-3 px-5 py-4 text-left">
              <Badge tone={SEV[t.severity].tone} dot>{SEV[t.severity].label}</Badge><span className="flex-1 text-sm font-semibold">{t.label}</span>
              <span className={`text-xl font-bold tabular-nums ${t.count ? '' : 'text-ok'}`}>{t.count}</span><ChevronDown className={`size-4 text-muted transition-transform ${open === t.code ? 'rotate-180' : ''}`} /></button>
            {open === t.code && t.count > 0 && (
              <ul className="divide-y divide-line border-t border-line">{t.rows.map((r, i) => (
                <li key={i} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm"><Badge tone="brand">{r.ref}</Badge><div className="min-w-0 flex-1"><div>{r.message}</div><div className="text-xs text-muted">{r.site} · {r.mission}</div></div>
                  <button onClick={() => go(r)} aria-label="Ouvrir la fiche" className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-brand hover:bg-brand-soft"><ExternalLink className="size-4" />Ouvrir</button></li>))}</ul>)}
          </Card>))}</div>
      </>}
    </div>
  )
}
