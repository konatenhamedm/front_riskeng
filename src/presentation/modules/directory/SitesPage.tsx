import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MapPinned, Plus } from 'lucide-react'
import { useState } from 'react'
import { api, type Page } from '@/lib/api'
import { useOrganizationsAll } from '@/lib/queries'
import type { Site } from '@/lib/types'
import { ActionButtons } from '@/components/ui/page-components'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable, Pagination, type Column } from '../../components/ui/DataTable'
import { Input, Select } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { ErrorState, FilterBar, PageHeader } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'

const EMPTY: Partial<Site> = { name: '', address: '', city: '', country: "Côte d'Ivoire", activity: '', operating_company: null }

export function SiteModal({ site, onClose, onSaved }: { site: Partial<Site> | null; onClose: () => void; onSaved?: (s: Site) => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const orgs = useOrganizationsAll()
  const [f, setF] = useState<Partial<Site>>(site ?? EMPTY)
  const m = useMutation({
    mutationFn: () => site?.id ? api.patch<Site>(`/directory/sites/${site.id}/`, f) : api.post<Site>('/directory/sites/', f),
    onSuccess: s => { toast.success(site?.id ? 'Site mis à jour.' : `Site créé (${s.permanent_code}).`); qc.invalidateQueries({ queryKey: ['sites'] }); onSaved?.(s); onClose() },
    onError: e => toast.error(e),
  })
  const set = (k: keyof Site) => (e: { target: { value: string } }) => setF(v => ({ ...v, [k]: e.target.value }))
  return (
    <Modal open onClose={onClose} title={site?.id ? `Modifier ${site.name}` : 'Nouvel établissement'} description="L’identifiant permanent est attribué automatiquement. Deux établissements de même nom restent distincts."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!f.name?.trim()} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <Input label="Nom de l’établissement" required value={f.name ?? ''} onChange={set('name')} />
        <Select label="Société exploitante" value={f.operating_company ?? ''} onChange={e => setF(v => ({ ...v, operating_company: e.target.value || null }))}>
          <option value="">— Aucune —</option>
          {orgs.data?.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
        </Select>
        <Input label="Activité" value={f.activity ?? ''} onChange={set('activity')} placeholder="Ex. Transformation agro-alimentaire" />
        <Input label="Adresse" value={f.address ?? ''} onChange={set('address')} />
        <div className="grid grid-cols-2 gap-3"><Input label="Ville" value={f.city ?? ''} onChange={set('city')} /><Input label="Pays" value={f.country ?? ''} onChange={set('country')} /></div>
      </div>
    </Modal>
  )
}

export function SitesPage() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [editing, setEditing] = useState<Partial<Site> | null>(null)
  const q = useQuery({ queryKey: ['sites', page, pageSize, search], queryFn: () => api.get<Page<Site>>('/directory/sites/', { page, page_size: pageSize, q: search }) })
  const columns: Column<Site>[] = [
    { key: 'c', header: 'Code', cell: s => <Badge tone="brand">{s.permanent_code}</Badge> },
    { key: 'n', header: 'Établissement', cell: s => <div><div className="font-semibold">{s.name}</div><div className="text-xs text-muted">{[s.address, s.city].filter(Boolean).join(', ') || '—'}</div></div> },
    { key: 'o', header: 'Société exploitante', className: 'hidden md:table-cell', cell: s => s.operating_company_name ?? <span className="text-muted">—</span> },
    { key: 'a', header: 'Activité', className: 'hidden lg:table-cell', cell: s => <span className="text-muted">{s.activity || '—'}</span> },
    { key: 'x', header: 'Actions', align: 'right', cell: s => <ActionButtons onEdit={() => setEditing(s)} /> },
  ]
  return (
    <div className="space-y-4">
      <PageHeader icon={<MapPinned className="size-5" />} title="Établissements" subtitle="Sites permanents du cabinet, réutilisables d’une mission à l’autre." count={q.data?.count}
        actions={<Button icon={<Plus className="size-4" />} onClick={() => setEditing({})}>Nouvel établissement</Button>} />
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      <Card>
        <FilterBar><div className="min-w-[220px] flex-1"><Input placeholder="Rechercher un site, un code, une ville ou une société…" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} aria-label="Rechercher" /></div></FilterBar>
        <DataTable columns={columns} rows={q.data?.results} rowKey={s => s.id} loading={q.isLoading} empty="Aucun établissement." />
        <Pagination page={page} count={q.data?.count ?? 0} pageSize={pageSize} onPage={setPage} onPageSize={n => { setPageSize(n); setPage(1) }} />
      </Card>
      {editing && <SiteModal key={editing.id ?? 'new'} site={editing.id ? editing : null} onClose={() => setEditing(null)} />}
    </div>
  )
}
