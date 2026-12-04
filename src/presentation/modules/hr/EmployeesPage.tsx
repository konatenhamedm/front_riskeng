import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Contact, Mail, MailPlus, RotateCcw, Upload, UserMinus, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { api, type Page } from '@/lib/api'
import { fmtDate } from '@/lib/format'
import type { Employee, EmployeeAccount, InviteResult } from '@/lib/types'
import { ActionButtons } from '@/components/ui/page-components'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable, Pagination, type Column } from '../../components/ui/DataTable'
import { Input, Select } from '../../components/ui/Field'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { ErrorState, FilterBar, PageHeader } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'
import { OrgPicker, useHrOrg } from './useHrOrg'

const ACCOUNT: Record<EmployeeAccount, { label: string; tone: 'ok' | 'info' | 'neutral' | 'warn' }> = {
  active: { label: 'Compte actif', tone: 'ok' }, invited: { label: 'Invitation envoyée', tone: 'info' }, none: { label: 'Pas de compte', tone: 'neutral' }, disabled: { label: 'Compte désactivé', tone: 'warn' },
}
const EMPTY = { matricule: '', last_name: '', first_name: '', email: '', phone: '', job_title: '', department: '', site: '', hire_date: '' }

function EmployeeModal({ orgId, employee, onClose }: { orgId: string; employee: Employee | 'new' | null; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const isNew = employee === 'new'
  const base = employee && !isNew ? { ...EMPTY, ...Object.fromEntries(Object.entries(employee).map(([k, v]) => [k, v ?? ''])) } as typeof EMPTY : EMPTY
  const [f, setF] = useState(base)
  const sites = useQuery({ queryKey: ['hr-sites', orgId], enabled: !!employee, queryFn: () => api.get<{ id: string; name: string }[]>(`/hr/organizations/${orgId}/sites/`) })
  const locked = !isNew && !!employee && employee.account !== 'none'   // le compte existe : l'adresse sert d'identifiant
  const m = useMutation({
    mutationFn: () => {
      const body = { ...f, site: f.site || null, hire_date: f.hire_date || null }
      return isNew ? api.post('/hr/employees/', { ...body, organization: orgId }) : api.patch(`/hr/employees/${(employee as Employee).id}/`, body)
    },
    onSuccess: () => { toast.success(isNew ? 'Employé ajouté.' : 'Fiche mise à jour.'); qc.invalidateQueries({ queryKey: ['hr-employees'] }); qc.invalidateQueries({ queryKey: ['hr-organizations'] }); onClose() },
    onError: e => toast.error(e),
  })
  if (!employee) return null
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  return (
    <Modal open onClose={onClose} title={isNew ? 'Ajouter un employé' : `Modifier ${(employee as Employee).full_name}`}
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!f.matricule || !f.last_name || !f.first_name} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Input label="Matricule" required value={f.matricule} onChange={set('matricule')} />
          <Input label="Nom" required value={f.last_name} onChange={set('last_name')} />
          <Input label="Prénoms" required value={f.first_name} onChange={set('first_name')} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="E-mail" type="email" value={f.email} disabled={locked} onChange={set('email')} hint={locked ? 'Compte créé : l’adresse sert d’identifiant.' : 'Nécessaire pour créer un compte de connexion.'} />
          <Input label="Téléphone" value={f.phone} onChange={set('phone')} />
          <Input label="Fonction" value={f.job_title} onChange={set('job_title')} />
          <Input label="Service" value={f.department} onChange={set('department')} />
          <Select label="Établissement" value={f.site} onChange={set('site')}><option value="">Non précisé</option>{(sites.data ?? []).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
          <Input label="Date d’embauche" type="date" value={f.hire_date} onChange={set('hire_date')} />
        </div>
      </div>
    </Modal>
  )
}

export function InviteSummary({ res }: { res: InviteResult }) {
  return (
    <div className="space-y-2 text-sm">
      <p><strong>{res.invited}</strong> invitation(s) envoyée(s). Chaque employé crée lui-même son mot de passe via le lien reçu par e-mail (valable 7 jours).</p>
      {res.skipped.length > 0 && <><p className="font-semibold">{res.skipped.length} employé(s) sans invitation :</p>
        <ul className="max-h-48 list-disc space-y-0.5 overflow-auto pl-5 text-muted">{res.skipped.map(s => <li key={s.matricule}>{s.matricule} — {s.name} : {s.reason}</li>)}</ul></>}
    </div>
  )
}

export function EmployeesPage() {
  const toast = useToast()
  const qc = useQueryClient()
  const { orgs, org, setOrg, error: orgError, refetch } = useHrOrg()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('active')
  const [account, setAccount] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [editing, setEditing] = useState<Employee | 'new' | null>(null)
  const [leaving, setLeaving] = useState<Employee | null>(null)
  const [bulk, setBulk] = useState(false)
  const [result, setResult] = useState<InviteResult | null>(null)
  const q = useQuery({
    queryKey: ['hr-employees', org?.id, search, status, account, page, pageSize], enabled: !!org,
    queryFn: () => api.get<Page<Employee>>('/hr/employees/', { organization: org!.id, q: search.trim() || undefined, status: status || undefined, account: account || undefined, page, page_size: pageSize }),
  })
  const refresh = () => { qc.invalidateQueries({ queryKey: ['hr-employees'] }); qc.invalidateQueries({ queryKey: ['hr-organizations'] }) }
  const invite = useMutation({ mutationFn: (e: Employee) => api.post<InviteResult>(`/hr/employees/${e.id}/invite/`), onSuccess: (_, e) => { toast.success(`Invitation envoyée à ${e.email}.`); refresh() }, onError: e => toast.error(e) })
  const leave = useMutation({ mutationFn: (e: Employee) => api.post(`/hr/employees/${e.id}/${e.is_active ? 'deactivate' : 'reactivate'}/`), onSuccess: () => { setLeaving(null); refresh() }, onError: e => { toast.error(e); setLeaving(null) } })
  const inviteAll = useMutation({ mutationFn: () => api.post<InviteResult>('/hr/employees/invite-batch/', { organization: org!.id }), onSuccess: r => { setBulk(false); setResult(r); refresh() }, onError: e => { toast.error(e); setBulk(false) } })

  const columns: Column<Employee>[] = [
    { key: 'n', header: 'Employé', cell: e => <div className="min-w-0"><div className="truncate font-semibold">{e.full_name}</div><div className="truncate text-xs text-muted">{e.matricule}{e.email ? ` · ${e.email}` : ''}</div></div> },
    { key: 'f', header: 'Fonction', className: 'hidden md:table-cell', cell: e => <div><div>{e.job_title || '—'}</div><div className="text-xs text-muted">{e.department}</div></div> },
    { key: 's', header: 'Établissement', className: 'hidden lg:table-cell', cell: e => e.site_name ?? <span className="text-muted">—</span> },
    { key: 'h', header: 'Embauche', className: 'hidden xl:table-cell', cell: e => <span className="text-xs text-muted">{e.hire_date ? fmtDate(e.hire_date) : '—'}</span> },
    { key: 'p', header: 'Statut', cell: e => e.is_active ? <Badge tone="ok" dot>En poste</Badge> : <Badge tone="neutral">Parti</Badge> },
    { key: 'c', header: 'Compte', cell: e => <Badge tone={ACCOUNT[e.account].tone} dot>{ACCOUNT[e.account].label}</Badge> },
    { key: 'a', header: 'Actions', align: 'right', cell: e => (
      <ActionButtons onEdit={() => setEditing(e)}>
        {e.is_active && e.account !== 'active' && e.email && <button onClick={() => invite.mutate(e)} title={e.account === 'invited' ? 'Renvoyer l’invitation' : 'Créer le compte (envoie une invitation)'} className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-slate-100 text-sky-700 hover:bg-slate-200"><Mail className="size-4" /></button>}
        <button onClick={() => e.is_active ? setLeaving(e) : leave.mutate(e)} title={e.is_active ? 'Marquer comme parti' : 'Réintégrer'} className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-slate-100 text-amber-600 hover:bg-slate-200">{e.is_active ? <UserMinus className="size-4" /> : <RotateCcw className="size-4" />}</button>
      </ActionButtons>
    ) },
  ]

  return (
    <div className="space-y-4">
      <PageHeader icon={<Contact className="size-5" />} title="Employés" subtitle="Personnel de l’entreprise assurée : fiches, départs et comptes de connexion." count={q.data?.count}
        actions={org && <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={<MailPlus className="size-4" />} onClick={() => setBulk(true)}>Créer les comptes manquants</Button>
          <Link to="/rh/import"><Button variant="secondary" icon={<Upload className="size-4" />}>Importer (Excel)</Button></Link>
          <Button icon={<UserPlus className="size-4" />} onClick={() => setEditing('new')}>Ajouter</Button>
        </div>} />
      {orgError && <ErrorState error={orgError} onRetry={() => refetch()} />}
      {!org && !orgError && <Card><p className="p-5 text-sm text-muted">Aucune entreprise ne vous est rattachée pour le moment. Contactez l’administrateur du cabinet.</p></Card>}
      {org && (
        <Card>
          <FilterBar>
            <OrgPicker orgs={orgs} value={org.id} onChange={id => { setOrg(id); setPage(1) }} />
            <div className="min-w-[200px] flex-1"><Input placeholder="Rechercher un nom, matricule, e-mail…" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} aria-label="Rechercher" /></div>
            <div className="w-44"><Select value={status} onChange={e => { setStatus(e.target.value); setPage(1) }}><option value="">Tous</option><option value="active">En poste</option><option value="inactive">Partis</option></Select></div>
            <div className="w-48"><Select value={account} onChange={e => { setAccount(e.target.value); setPage(1) }}><option value="">Tous les comptes</option><option value="yes">Avec compte</option><option value="no">Sans compte</option></Select></div>
          </FilterBar>
          {q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : <DataTable columns={columns} rows={q.data?.results} rowKey={e => e.id} loading={q.isLoading} empty="Aucun employé. Ajoutez-en un ou importez votre fichier Excel." />}
          <Pagination page={page} count={q.data?.count ?? 0} pageSize={pageSize} onPage={setPage} onPageSize={n => { setPageSize(n); setPage(1) }} />
        </Card>
      )}
      {org && <EmployeeModal key={typeof editing === 'object' && editing ? editing.id : String(editing)} orgId={org.id} employee={editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog open={!!leaving} onClose={() => setLeaving(null)} danger title="Marquer cet employé comme parti ?" confirmLabel="Confirmer le départ" loading={leave.isPending}
        message={<>{leaving?.full_name} reste dans l’historique mais n’est plus en poste. S’il a un compte, il est désactivé et ses sessions sont fermées.</>} onConfirm={() => leaving && leave.mutate(leaving)} />
      <ConfirmDialog open={bulk} onClose={() => setBulk(false)} title="Créer les comptes manquants ?" confirmLabel="Envoyer les invitations" loading={inviteAll.isPending}
        message={<>Une invitation est envoyée par e-mail à chaque employé en poste qui a une adresse et pas encore de compte. L’employé choisit lui-même son mot de passe.</>} onConfirm={() => inviteAll.mutate()} />
      <Modal open={!!result} onClose={() => setResult(null)} title="Comptes de connexion" footer={<Button onClick={() => setResult(null)}>Fermer</Button>}>{result && <InviteSummary res={result} />}</Modal>
    </div>
  )
}
