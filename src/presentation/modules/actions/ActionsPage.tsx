import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, ListTodo, Wallet } from 'lucide-react'
import { useState } from 'react'
import { api, type Page } from '@/lib/api'
import { ACTION_STATUS, fmtDate, fmtFCFA } from '@/lib/format'
import type { Action, ActionSummary } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Card, KpiCard } from '../../components/ui/Card'
import { DataTable, Pagination, type Column } from '../../components/ui/DataTable'
import { Input, Select } from '../../components/ui/Field'
import { PriorityBadge } from '../../components/ui/PriorityBadge'
import { ErrorState, FilterBar, PageHeader } from '../../components/ui/misc'
import { ActionDetailModal } from './ActionDetailModal'

export interface ActionsSearch { priority?: string; status?: string; overdue?: boolean; mission_site?: string }

export function ActionsPage({ initial }: { initial: ActionsSearch }) {
  const today = new Date().toISOString().slice(0, 10)
  const [priority, setPriority] = useState(initial.priority ?? '')
  const [status, setStatus] = useState(initial.status ?? '')
  const [overdue, setOverdue] = useState(!!initial.overdue)
  const [search, setSearch] = useState('')
  const [asOf, setAsOf] = useState(today)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [openId, setOpenId] = useState<string | null>(null)
  const site = initial.mission_site
  const params = { page, page_size: pageSize, priority, status, overdue: overdue ? 'true' : '', q: search, as_of: asOf, mission_site: site }
  const q = useQuery({ queryKey: ['actions', params], queryFn: () => api.get<Page<Action>>('/actions/', params) })
  const sum = useQuery({ queryKey: ['action-summary', asOf, site], queryFn: () => api.get<ActionSummary>('/actions/summary/', { as_of: asOf, mission_site: site }) })
  const s = sum.data
  const active = s ? (s.by_status.OPEN ?? 0) + (s.by_status.IN_PROGRESS ?? 0) + (s.by_status.BLOCKED ?? 0) : undefined

  const columns: Column<Action>[] = [
    { key: 'c', header: 'Code', cell: a => <Badge tone="brand">{a.code}</Badge> },
    { key: 'a', header: 'Action', cell: a => <div><div className="font-semibold">{a.expected_result}</div><div className="text-xs text-muted">{a.site_name} · {a.mission_reference}{a.controls.length ? ` · ${a.controls.length} constat(s)` : ''}</div></div> },
    { key: 'p', header: 'Priorité', cell: a => <div className="flex flex-col items-start gap-1"><PriorityBadge priority={a.priority} />{a.priority_conflict && <Badge tone="warn">À trancher</Badge>}</div> },
    { key: 'd', header: 'Échéance', cell: a => <div className="whitespace-nowrap"><div className="font-medium">{fmtDate(a.due_date)}</div>
      <div className="text-[11px] text-muted">{a.due_basis === 'AGREED' ? 'convenue' : 'cible'}</div>{a.is_overdue && <Badge tone="bad">+{a.days_late} j</Badge>}</div> },
    { key: 'r', header: 'Responsable', className: 'hidden lg:table-cell', cell: a => a.responsible || <span className="text-muted">—</span> },
    { key: 'b', header: 'Budget', className: 'hidden md:table-cell', cell: a => <span className={a.budget_fcfa == null ? 'text-xs font-semibold text-warn' : ''}>{fmtFCFA(a.budget_fcfa)}</span> },
    { key: 's', header: 'État', cell: a => <div className="flex flex-col items-start gap-1"><Badge tone={ACTION_STATUS[a.status].tone} dot>{ACTION_STATUS[a.status].label}</Badge>{a.p1_alert && a.p1_missing.length > 0 && <Badge tone="bad">P1 à consigner</Badge>}</div> },
  ]
  const f = <T extends string>(set: (v: T) => void) => (e: { target: { value: string } }) => { set(e.target.value as T); setPage(1) }

  return (
    <div className="space-y-4">
      <PageHeader icon={<ListTodo className="size-5" />} title="Actions" subtitle="Recommandations issues des constats : priorités P1 à P4, échéances, reports et clôtures vérifiées." count={q.data?.count} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Actions actives" value={active ?? '…'} hint={s ? `${s.total} au total` : undefined} icon={<ListTodo className="size-5" />} />
        <KpiCard label="En retard" value={s?.overdue ?? '…'} hint={s?.overdue ? `dont ${s.overdue_on_target_basis} sur échéance cible` : 'à la date de suivi'} icon={<AlertTriangle className="size-5" />} tone={s?.overdue ? 'bad' : 'ok'} />
        <KpiCard label="Alertes P1 actives" value={s?.p1_active ?? '…'} hint="échéance le jour même" icon={<AlertTriangle className="size-5" />} tone={s?.p1_active ? 'bad' : 'ok'} />
        <KpiCard label="Budget indicatif" value={s ? fmtFCFA(s.budget_fcfa ?? 0) : '…'} hint={s?.budget_missing ? `${s.budget_missing} action(s) non chiffrée(s)` : 'chaque action comptée une fois'} icon={<Wallet className="size-5" />} tone="info" />
      </div>
      {(q.error || sum.error) && <ErrorState error={q.error ?? sum.error} onRetry={() => { q.refetch(); sum.refetch() }} />}
      <Card>
        <FilterBar>
          <div className="min-w-[200px] flex-1"><Input label="Recherche" placeholder="Code, action, responsable, site…" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} /></div>
          <div className="w-40"><Select label="Priorité" value={priority} onChange={f(setPriority)}><option value="">Toutes</option>{['P1', 'P2', 'P3', 'P4'].map(p => <option key={p} value={p}>{p}</option>)}</Select></div>
          <div className="w-52"><Select label="État" value={status} onChange={f(setStatus)}><option value="">Tous</option><option value="OPEN,IN_PROGRESS,BLOCKED">Actives</option>{Object.entries(ACTION_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></div>
          <div className="w-44"><Input label="Date de suivi" type="date" value={asOf} onChange={e => { setAsOf(e.target.value || today); setPage(1) }} /></div>
          <label className="mb-2 flex cursor-pointer items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-4 accent-[var(--brand)]" checked={overdue} onChange={e => { setOverdue(e.target.checked); setPage(1) }} />En retard seulement</label>
        </FilterBar>
        <DataTable columns={columns} rows={q.data?.results} rowKey={a => a.id} loading={q.isLoading} onRowClick={a => setOpenId(a.id)} empty="Aucune action ne correspond." />
        <Pagination page={page} count={q.data?.count ?? 0} pageSize={pageSize} onPage={setPage} onPageSize={n => { setPageSize(n); setPage(1) }} />
      </Card>
      {openId && <ActionDetailModal id={openId} onClose={() => setOpenId(null)} />}
    </div>
  )
}
