import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { FolderOpen } from 'lucide-react'
import { useState } from 'react'
import { api, type Page } from '@/lib/api'
import { SITE_STATUS } from '@/lib/format'
import type { MissionSite } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Card } from '../../components/ui/Card'
import { DataTable, Pagination, type Column } from '../../components/ui/DataTable'
import { Select } from '../../components/ui/Field'
import { ErrorState, FilterBar, PageHeader } from '../../components/ui/misc'

/** Affectations : l'ingénieur ne voit que ses dossiers ; le responsable, ceux de ses missions. */
export function MyDossiersPage() {
  const nav = useNavigate()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [status, setStatus] = useState('')
  const q = useQuery({ queryKey: ['mission-sites', 'list', page, pageSize, status], queryFn: () => api.get<Page<MissionSite>>('/mission-sites/', { page, page_size: pageSize, status }) })
  const columns: Column<MissionSite>[] = [
    { key: 'c', header: 'Code', cell: s => <Badge tone="brand">{s.site.permanent_code}</Badge> },
    { key: 'n', header: 'Établissement', cell: s => <div><div className="font-semibold">{s.site.name}</div><div className="text-xs text-muted">{s.site.activity || s.site.city || '—'}</div></div> },
    { key: 'm', header: 'Mission', className: 'hidden md:table-cell', cell: s => <span className="text-muted">{s.mission_reference}</span> },
    { key: 'e', header: 'Ingénieur', className: 'hidden lg:table-cell', cell: s => s.engineer_name ?? '—' },
    { key: 's', header: 'État', cell: s => <Badge tone={SITE_STATUS[s.status].tone} dot>{SITE_STATUS[s.status].label}</Badge> },
  ]
  return (
    <div className="space-y-4">
      <PageHeader icon={<FolderOpen className="size-5" />} title="Mes dossiers" subtitle="Dossiers de site qui vous sont affectés." count={q.data?.count} />
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      <Card>
        <FilterBar><div className="w-56"><Select value={status} onChange={e => { setStatus(e.target.value); setPage(1) }}><option value="">Tous les états</option>{Object.entries(SITE_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></div></FilterBar>
        <DataTable columns={columns} rows={q.data?.results} rowKey={s => s.id} loading={q.isLoading} onRowClick={s => nav({ to: '/dossiers/$id', params: { id: s.id } })} empty="Aucun dossier affecté." />
        <Pagination page={page} count={q.data?.count ?? 0} pageSize={pageSize} onPage={setPage} onPageSize={n => { setPageSize(n); setPage(1) }} />
      </Card>
    </div>
  )
}
