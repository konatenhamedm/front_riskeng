import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, Plus } from 'lucide-react'
import { useState } from 'react'
import { api, type Page } from '@/lib/api'
import type { Organization } from '@/lib/types'
import { ActionButtons } from '@/components/ui/page-components'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable, Pagination, type Column } from '../../components/ui/DataTable'
import { Input, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { ErrorState, FilterBar, PageHeader } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'

const EMPTY: Partial<Organization> = { name: '', legal_form: '', registration_no: '', address: '', country: "Côte d'Ivoire", notes: '' }

function OrgModal({ org, onClose }: { org: Partial<Organization> | null; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [f, setF] = useState<Partial<Organization>>(org ?? EMPTY)
  const m = useMutation({
    mutationFn: () => org?.id ? api.patch<Organization>(`/directory/organizations/${org.id}/`, f) : api.post<Organization>('/directory/organizations/', f),
    onSuccess: () => { toast.success('Organisation enregistrée.'); qc.invalidateQueries({ queryKey: ['organizations'] }); onClose() },
    onError: e => toast.error(e),
  })
  const set = (k: keyof Organization) => (e: { target: { value: string } }) => setF(v => ({ ...v, [k]: e.target.value }))
  return (
    <Modal open onClose={onClose} title={org?.id ? 'Modifier l’organisation' : 'Nouvelle organisation'} description="Assureur, courtier, mandant, groupe assuré ou société exploitante : le rôle est choisi au niveau de chaque mission."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!f.name?.trim()} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <Input label="Raison sociale" required value={f.name ?? ''} onChange={set('name')} />
        <div className="grid grid-cols-2 gap-3"><Input label="Forme juridique" value={f.legal_form ?? ''} onChange={set('legal_form')} /><Input label="N° d’immatriculation" value={f.registration_no ?? ''} onChange={set('registration_no')} /></div>
        <Input label="Adresse" value={f.address ?? ''} onChange={set('address')} />
        <Input label="Pays" value={f.country ?? ''} onChange={set('country')} />
        <Textarea label="Notes" value={f.notes ?? ''} onChange={set('notes')} />
      </div>
    </Modal>
  )
}

export function OrganizationsPage() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [editing, setEditing] = useState<Partial<Organization> | null>(null)
  const q = useQuery({ queryKey: ['organizations', page, pageSize, search], queryFn: () => api.get<Page<Organization>>('/directory/organizations/', { page, page_size: pageSize, q: search }) })
  const columns: Column<Organization>[] = [
    { key: 'n', header: 'Organisation', cell: o => <div><div className="font-semibold">{o.name}</div><div className="text-xs text-muted">{[o.legal_form, o.registration_no].filter(Boolean).join(' · ') || '—'}</div></div> },
    { key: 'a', header: 'Adresse', className: 'hidden md:table-cell', cell: o => <span className="text-muted">{o.address || '—'}</span> },
    { key: 's', header: 'Sites exploités', cell: o => o.site_count ? <Badge tone="brand">{o.site_count}</Badge> : <span className="text-xs text-muted">—</span> },
    { key: 'x', header: 'Actions', align: 'right', cell: o => <ActionButtons onEdit={() => setEditing(o)} /> },
  ]
  return (
    <div className="space-y-4">
      <PageHeader icon={<Building2 className="size-5" />} title="Organisations" subtitle="Clients, assureurs, courtiers et sociétés exploitantes." count={q.data?.count}
        actions={<Button icon={<Plus className="size-4" />} onClick={() => setEditing({})}>Nouvelle organisation</Button>} />
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      <Card>
        <FilterBar><div className="min-w-[220px] flex-1"><Input placeholder="Rechercher une organisation…" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} aria-label="Rechercher" /></div></FilterBar>
        <DataTable columns={columns} rows={q.data?.results} rowKey={o => o.id} loading={q.isLoading} empty="Aucune organisation. Créez votre premier client." />
        <Pagination page={page} count={q.data?.count ?? 0} pageSize={pageSize} onPage={setPage} onPageSize={n => { setPageSize(n); setPage(1) }} />
      </Card>
      {editing && <OrgModal key={editing.id ?? 'new'} org={editing.id ? editing : null} onClose={() => setEditing(null)} />}
    </div>
  )
}
