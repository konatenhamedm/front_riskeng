import { useQuery } from '@tanstack/react-query'
import { ScrollText } from 'lucide-react'
import { useState } from 'react'
import { api, type Page } from '@/lib/api'
import { fmtDateTime } from '@/lib/format'
import { AUDIT_LABEL, type AuditEntry } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Card } from '../../components/ui/Card'
import { DataTable, Pagination, type Column } from '../../components/ui/DataTable'
import { Select } from '../../components/ui/Field'
import { ErrorState, FilterBar, PageHeader } from '../../components/ui/misc'

export function AuditPage() {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [action, setAction] = useState('')
  const q = useQuery({ queryKey: ['audit', page, pageSize, action], queryFn: () => api.get<Page<AuditEntry>>('/auth/audit/', { page, page_size: pageSize, action }) })

  const columns: Column<AuditEntry>[] = [
    { key: 'd', header: 'Date', cell: e => <span className="whitespace-nowrap text-xs text-muted">{fmtDateTime(e.occurred_at)}</span> },
    { key: 'a', header: 'Action', cell: e => <Badge tone={e.action === 'LOGIN_FAILED' ? 'bad' : 'brand'}>{AUDIT_LABEL[e.action] ?? e.action}</Badge> },
    { key: 'u', header: 'Auteur', cell: e => <span className="font-medium">{e.actor_email || '—'}</span> },
    { key: 'o', header: 'Objet', className: 'hidden md:table-cell', cell: e => <span className="text-xs text-muted">{e.object_type ? `${e.object_type} #${e.object_id}` : '—'}</span> },
    { key: 'c', header: 'Détail', className: 'hidden lg:table-cell', cell: e => <code className="text-xs text-muted">{e.after ? JSON.stringify(e.after) : ''}</code> },
    { key: 'i', header: 'IP', className: 'hidden md:table-cell', cell: e => <span className="text-xs text-muted">{e.ip ?? '—'}</span> },
  ]

  return (
    <div className="space-y-4">
      <PageHeader icon={<ScrollText className="size-5" />} title="Journal d’audit" subtitle="Connexions, droits, validations, éditions de valeurs, publications et téléchargements sensibles." count={q.data?.count} />
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      <Card>
        <FilterBar>
          <div className="w-64">
            <Select label="Action" value={action} onChange={e => { setAction(e.target.value); setPage(1) }}>
              <option value="">Toutes</option>
              {Object.entries(AUDIT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </div>
        </FilterBar>
        <DataTable columns={columns} rows={q.data?.results} rowKey={e => e.id} loading={q.isLoading} empty="Aucune entrée." />
        <Pagination page={page} count={q.data?.count ?? 0} pageSize={pageSize} onPage={setPage} onPageSize={n => { setPageSize(n); setPage(1) }} />
      </Card>
    </div>
  )
}
