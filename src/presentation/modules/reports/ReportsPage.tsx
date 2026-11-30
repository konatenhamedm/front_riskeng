import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { FileText, Plus } from 'lucide-react'
import { useState } from 'react'
import { api, type Page } from '@/lib/api'
import { hasRole, useUser } from '@/lib/auth'
import { fmtDate } from '@/lib/format'
import type { Report } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable, Pagination, type Column } from '../../components/ui/DataTable'
import { Select } from '../../components/ui/Field'
import { ErrorState, FilterBar, PageHeader } from '../../components/ui/misc'
import { GenerateReportModal } from './GenerateReportModal'
import { ReportStatusBadge } from './ReportStatusBadge'

export function ReportsPage() {
  const me = useUser()
  const nav = useNavigate()
  const [kind, setKind] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [open, setOpen] = useState(false)
  const q = useQuery({ queryKey: ['reports', page, pageSize, kind, status], queryFn: () => api.get<Page<Report>>('/reporting/reports/', { page, page_size: pageSize, kind, status }) })
  const columns: Column<Report>[] = [
    { key: 'r', header: 'Rapport', cell: r => <div><div className="font-semibold">{r.kind === 'GROUP' ? 'Synthèse multi-sites' : r.site_name}{r.is_partial && <Badge className="ml-2" tone="warn">Partielle</Badge>}</div><div className="text-xs text-muted">{r.mission_reference}</div></div> },
    { key: 'e', header: 'Édition', cell: r => r.version_no ? <Badge tone="brand">Édition {r.version_no}</Badge> : <span className="text-xs text-muted">Brouillon</span> },
    { key: 's', header: 'État', cell: r => <ReportStatusBadge status={r.status} /> },
    { key: 'd', header: 'Date d’arrêté', className: 'hidden md:table-cell', cell: r => <span className="text-muted">{fmtDate(r.cutoff_date)}</span> },
    { key: 'a', header: 'Auteur · validateur', className: 'hidden lg:table-cell', cell: r => <span className="text-xs text-muted">{r.author_name ?? '—'}{r.validator_name ? ` · ${r.validator_name}` : ''}</span> },
  ]
  return (
    <div className="space-y-4">
      <PageHeader icon={<FileText className="size-5" />} title="Rapports" count={q.data?.count} subtitle="Rapports de site et synthèses multi-sites : brouillon, relecture, publication versionnée (Word modifiable et PDF)."
        actions={hasRole(me, 'ENGINEER', 'REVIEWER') && <Button icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>Générer un rapport</Button>} />
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      <Card>
        <FilterBar>
          <div className="w-52"><Select label="Type" value={kind} onChange={e => { setKind(e.target.value); setPage(1) }}><option value="">Tous</option><option value="SITE">Rapport de site</option><option value="GROUP">Synthèse multi-sites</option></Select></div>
          <div className="w-52"><Select label="État" value={status} onChange={e => { setStatus(e.target.value); setPage(1) }}><option value="">Tous</option><option value="DRAFT">Brouillon</option><option value="PUBLISHED">Publié</option><option value="SUPERSEDED">Remplacé</option></Select></div>
        </FilterBar>
        <DataTable columns={columns} rows={q.data?.results} rowKey={r => r.id} loading={q.isLoading} onRowClick={r => nav({ to: '/rapports/$id', params: { id: r.id } })} empty="Aucun rapport. Générez le premier depuis un dossier." />
        <Pagination page={page} count={q.data?.count ?? 0} pageSize={pageSize} onPage={setPage} onPageSize={n => { setPageSize(n); setPage(1) }} />
      </Card>
      {open && <GenerateReportModal onClose={() => setOpen(false)} />}
    </div>
  )
}
