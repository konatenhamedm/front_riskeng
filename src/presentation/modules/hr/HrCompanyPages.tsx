import { useQuery } from '@tanstack/react-query'
import { Download, FileText, ListTodo, MapPinned } from 'lucide-react'
import { useState } from 'react'
import { api, type Page } from '@/lib/api'
import { fmtDate } from '@/lib/format'
import type { HrAction, HrReport, HrSite } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable, Pagination, type Column } from '../../components/ui/DataTable'
import { Input, Select } from '../../components/ui/Field'
import { PriorityBadge } from '../../components/ui/PriorityBadge'
import { ErrorState, FilterBar, PageHeader } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'
import { OrgPicker, useHrOrg } from './useHrOrg'

function useList<T>(key: string, path: string, params: Record<string, string | number | undefined>) {
  const { orgs, org, setOrg, error } = useHrOrg()
  const q = useQuery({ queryKey: [key, org?.id, params], enabled: !!org, queryFn: () => api.get<Page<T>>(path, { organization: org!.id, ...params }) })
  return { orgs, org, setOrg, q, error }
}

export function HrSitesPage() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const { orgs, org, setOrg, q, error } = useList<HrSite>('hr-sites-list', '/hr/sites/', { q: search.trim() || undefined, page, page_size: 20 })
  const cols: Column<HrSite>[] = [
    { key: 'n', header: 'Établissement', cell: s => <div><div className="font-semibold">{s.name}</div><div className="text-xs text-muted">{s.permanent_code}</div></div> },
    { key: 'a', header: 'Adresse', className: 'hidden md:table-cell', cell: s => [s.address, s.city].filter(Boolean).join(', ') || '—' },
    { key: 'v', header: 'Activité', className: 'hidden lg:table-cell', cell: s => s.activity || '—' },
    { key: 'e', header: 'Employés en poste', align: 'right', cell: s => <span className="font-semibold tabular-nums">{s.employee_count}</span> },
  ]
  return (
    <div className="space-y-4">
      <PageHeader icon={<MapPinned className="size-5" />} title="Établissements" subtitle="Sites de votre entreprise (consultation)." count={q.data?.count} />
      {error && <ErrorState error={error} />}
      {org && <Card>
        <FilterBar><OrgPicker orgs={orgs} value={org.id} onChange={id => { setOrg(id); setPage(1) }} />
          <div className="min-w-[220px] flex-1"><Input placeholder="Rechercher un établissement, une ville…" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} aria-label="Rechercher" /></div></FilterBar>
        {q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : <DataTable columns={cols} rows={q.data?.results} rowKey={s => s.id} loading={q.isLoading} empty="Aucun établissement." />}
        <Pagination page={page} count={q.data?.count ?? 0} pageSize={20} onPage={setPage} onPageSize={() => undefined} />
      </Card>}
    </div>
  )
}

export function HrReportsPage() {
  const toast = useToast()
  const [page, setPage] = useState(1)
  const { orgs, org, setOrg, q, error } = useList<HrReport>('hr-reports', '/hr/reports/', { page, page_size: 20 })
  const get = (r: HrReport, fmt: 'pdf' | 'docx') => api.download(`/hr/reports/${r.id}/download/`, { fmt }, `${r.mission_reference}-${r.site_code}-ed${r.version_no}.${fmt}`).catch(e => toast.error(e))
  const cols: Column<HrReport>[] = [
    { key: 't', header: 'Rapport', cell: r => <div><div className="font-semibold">{r.title || `Rapport — ${r.site_name}`}</div><div className="text-xs text-muted">{r.site_name} · {r.mission_reference}</div></div> },
    { key: 'v', header: 'Édition', cell: r => <Badge tone="brand">n° {r.version_no}</Badge> },
    { key: 'c', header: 'Arrêté au', className: 'hidden md:table-cell', cell: r => fmtDate(r.cutoff_date) },
    { key: 'p', header: 'Publié le', className: 'hidden md:table-cell', cell: r => fmtDate(r.published_at) },
    { key: 'a', header: 'Téléchargement', align: 'right', cell: r => <div className="flex justify-end gap-2">
      {r.formats.includes('PDF') && <Button variant="secondary" icon={<Download className="size-4" />} onClick={() => get(r, 'pdf')}>PDF</Button>}
      {r.formats.includes('DOCX') && <Button variant="secondary" icon={<Download className="size-4" />} onClick={() => get(r, 'docx')}>Word</Button>}</div> },
  ]
  return (
    <div className="space-y-4">
      <PageHeader icon={<FileText className="size-5" />} title="Rapports publiés" subtitle="Dernière édition publiée du rapport de chaque établissement de votre entreprise. Les téléchargements sont tracés." count={q.data?.count} />
      {error && <ErrorState error={error} />}
      {org && <Card>
        <FilterBar><OrgPicker orgs={orgs} value={org.id} onChange={id => { setOrg(id); setPage(1) }} /></FilterBar>
        {q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : <DataTable columns={cols} rows={q.data?.results} rowKey={r => r.id} loading={q.isLoading} empty="Aucun rapport publié pour le moment." />}
        <Pagination page={page} count={q.data?.count ?? 0} pageSize={20} onPage={setPage} onPageSize={() => undefined} />
      </Card>}
    </div>
  )
}

export function HrActionsPage({ initialOverdue = false }: { initialOverdue?: boolean }) {
  const [status, setStatus] = useState('open')
  const [priority, setPriority] = useState('')
  const [overdue, setOverdue] = useState(initialOverdue)
  const [page, setPage] = useState(1)
  const { orgs, org, setOrg, q, error } = useList<HrAction>('hr-actions', '/hr/actions/', { status: status || undefined, priority: priority || undefined, overdue: overdue ? '1' : undefined, page, page_size: 20 })
  const cols: Column<HrAction>[] = [
    { key: 'c', header: 'Action', cell: a => <div className="max-w-md"><div className="text-xs font-semibold text-muted">{a.code} · {a.site_name}</div><div>{a.expected_result}</div></div> },
    { key: 'p', header: 'Priorité', cell: a => <PriorityBadge priority={a.priority} /> },
    { key: 'r', header: 'Responsable', className: 'hidden md:table-cell', cell: a => a.responsible || '—' },
    { key: 'd', header: 'Échéance', cell: a => <span className={a.is_overdue ? 'font-semibold text-bad' : ''}>{fmtDate(a.due)}{a.is_overdue && ' · en retard'}</span> },
    { key: 's', header: 'État', cell: a => <Badge tone={a.status === 'CLOSED_VERIFIED' ? 'ok' : a.status === 'BLOCKED' ? 'bad' : 'info'} dot>{a.status_label}</Badge> },
  ]
  return (
    <div className="space-y-4">
      <PageHeader icon={<ListTodo className="size-5" />} title="Plan d’actions" subtitle="Actions correctives recommandées pour vos établissements (consultation)." count={q.data?.count} />
      {error && <ErrorState error={error} />}
      {org && <Card>
        <FilterBar><OrgPicker orgs={orgs} value={org.id} onChange={id => { setOrg(id); setPage(1) }} />
          <div className="w-44"><Select value={status} onChange={e => { setStatus(e.target.value); setPage(1) }}><option value="">Toutes</option><option value="open">Ouvertes</option><option value="closed">Clôturées</option></Select></div>
          <div className="w-44"><Select value={priority} onChange={e => { setPriority(e.target.value); setPage(1) }}><option value="">Toutes priorités</option>{['P1', 'P2', 'P3', 'P4'].map(p => <option key={p} value={p}>{p}</option>)}</Select></div>
          <div className="w-44"><Select value={overdue ? '1' : ''} onChange={e => { setOverdue(e.target.value === '1'); setPage(1) }}><option value="">Toutes échéances</option><option value="1">En retard</option></Select></div></FilterBar>
        {q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : <DataTable columns={cols} rows={q.data?.results} rowKey={a => a.id} loading={q.isLoading} empty="Aucune action." />}
        <Pagination page={page} count={q.data?.count ?? 0} pageSize={20} onPage={setPage} onPageSize={() => undefined} />
      </Card>}
    </div>
  )
}
