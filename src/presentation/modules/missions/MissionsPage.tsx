import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { Briefcase, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { api, type Page } from '@/lib/api'
import { hasRole, useUser } from '@/lib/auth'
import { fmtDate, MISSION_STATUS } from '@/lib/format'
import { useOrganizationsAll, useUsersAll } from '@/lib/queries'
import { ORG_ROLE_LABEL, type Mission, type MissionOrg, type OrgRole } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable, Pagination, type Column } from '../../components/ui/DataTable'
import { Input, Select } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { ErrorState, FilterBar, PageHeader } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'

function CreateMissionModal({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const nav = useNavigate()
  const me = useUser()
  const orgs = useOrganizationsAll()
  const users = useUsersAll()
  const managers = (users.data ?? []).filter(u => u.is_active && (u.role === 'REVIEWER' || u.role === 'ADMIN'))
  const [f, setF] = useState({ object: '', mandant: '', insured: '', start_date: '', end_date: '', manager: '' as string | number })
  const [orgRoles, setOrgRoles] = useState<MissionOrg[]>([])
  const isAdmin = hasRole(me, 'ADMIN')
  const m = useMutation({
    mutationFn: () => api.post<Mission>('/missions/', { ...f, manager: isAdmin ? Number(f.manager) : me?.id, organizations: orgRoles.filter(o => o.organization) }),
    onSuccess: mission => { toast.success(`Mission ${mission.reference} créée.`); qc.invalidateQueries({ queryKey: ['missions'] }); onClose(); nav({ to: '/missions/$id', params: { id: mission.id } }) },
    onError: e => toast.error(e),
  })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(v => ({ ...v, [k]: e.target.value }))
  const valid = f.object && f.mandant && f.insured && f.start_date && f.end_date && (!isAdmin || f.manager)
  const orgOptions = <>{<option value="">— Choisir —</option>}{orgs.data?.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</>
  return (
    <Modal open onClose={onClose} size="lg" title="Nouvelle mission" description="La référence est attribuée automatiquement. Ajoutez ensuite les établissements et affectez les ingénieurs."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!valid} onClick={() => m.mutate()}>Créer la mission</Button></>}>
      <div className="space-y-4">
        <Input label="Objet de la mission" required value={f.object} onChange={set('object')} placeholder="Ex. Visite de risques — campagne 2027" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Mandant" value={f.mandant} onChange={set('mandant')}>{orgOptions}</Select>
          <Select label="Assuré" value={f.insured} onChange={set('insured')}>{orgOptions}</Select>
          <Input label="Début" type="date" required value={f.start_date} onChange={set('start_date')} />
          <Input label="Fin" type="date" required value={f.end_date} onChange={set('end_date')} />
        </div>
        {isAdmin
          ? <Select label="Responsable de mission" value={String(f.manager)} onChange={set('manager')}><option value="">— Choisir —</option>{managers.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}</Select>
          : <p className="text-xs text-muted">Vous serez le responsable de cette mission.</p>}
        <div className="space-y-2">
          <div className="flex items-center justify-between"><span className="text-[13px] font-medium">Autres rôles d’organisations (optionnel)</span>
            <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" />} onClick={() => setOrgRoles(r => [...r, { organization: '', role: 'INSURER' }])}>Ajouter</Button></div>
          {orgRoles.map((o, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
              <Select value={o.role} onChange={e => setOrgRoles(r => r.map((x, j) => j === i ? { ...x, role: e.target.value as OrgRole } : x))}>{(Object.keys(ORG_ROLE_LABEL) as OrgRole[]).map(k => <option key={k} value={k}>{ORG_ROLE_LABEL[k]}</option>)}</Select>
              <Select value={o.organization} onChange={e => setOrgRoles(r => r.map((x, j) => j === i ? { ...x, organization: e.target.value } : x))}>{orgOptions}</Select>
              <button onClick={() => setOrgRoles(r => r.filter((_, j) => j !== i))} aria-label="Retirer" className="mb-1 rounded-lg p-2 text-muted hover:bg-bad-soft hover:text-bad"><Trash2 className="size-4" /></button>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  )
}

export function MissionsPage() {
  const me = useUser()
  const nav = useNavigate()
  const canCreate = hasRole(me, 'ADMIN', 'REVIEWER')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [creating, setCreating] = useState(false)
  const q = useQuery({ queryKey: ['missions', page, pageSize, search, status], queryFn: () => api.get<Page<Mission>>('/missions/', { page, page_size: pageSize, q: search, status }) })

  const columns: Column<Mission>[] = [
    { key: 'r', header: 'Référence', cell: m => <Badge tone="brand">{m.reference}</Badge> },
    { key: 'o', header: 'Mission', cell: m => <div><div className="font-semibold">{m.object}</div><div className="text-xs text-muted">{m.mandant_name} · {m.insured_name}</div></div> },
    { key: 'p', header: 'Période', className: 'hidden md:table-cell', cell: m => <span className="whitespace-nowrap text-xs text-muted">{fmtDate(m.start_date)} → {fmtDate(m.end_date)}</span> },
    { key: 'm', header: 'Responsable', className: 'hidden lg:table-cell', cell: m => m.manager_name },
    { key: 's', header: 'Sites', cell: m => <span className="text-sm">{m.validated_count}/{m.site_count} validé{m.validated_count > 1 ? 's' : ''}{m.is_multi_site && <Badge className="ml-2" tone="info">Multi-sites</Badge>}</span> },
    { key: 'st', header: 'État', cell: m => <Badge tone={MISSION_STATUS[m.status].tone} dot>{MISSION_STATUS[m.status].label}</Badge> },
  ]
  return (
    <div className="space-y-4">
      <PageHeader icon={<Briefcase className="size-5" />} title="Missions" count={q.data?.count}
        subtitle={canCreate ? 'Campagnes de visites de risques : un ou plusieurs établissements.' : 'Missions comportant des dossiers qui vous sont affectés.'}
        actions={canCreate && <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>Nouvelle mission</Button>} />
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      <Card>
        <FilterBar>
          <div className="min-w-[220px] flex-1"><Input placeholder="Rechercher une référence, un objet, un client…" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} aria-label="Rechercher" /></div>
          <div className="w-52"><Select value={status} onChange={e => { setStatus(e.target.value); setPage(1) }}><option value="">Tous les états</option>{Object.entries(MISSION_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></div>
        </FilterBar>
        <DataTable columns={columns} rows={q.data?.results} rowKey={m => m.id} loading={q.isLoading} onRowClick={m => nav({ to: '/missions/$id', params: { id: m.id } })}
          empty={canCreate ? 'Aucune mission. Créez votre première mission.' : 'Aucune mission ne vous est affectée.'} />
        <Pagination page={page} count={q.data?.count ?? 0} pageSize={pageSize} onPage={setPage} onPageSize={n => { setPageSize(n); setPage(1) }} />
      </Card>
      {creating && <CreateMissionModal onClose={() => setCreating(false)} />}
    </div>
  )
}
