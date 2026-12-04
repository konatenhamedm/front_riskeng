import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Mail, ShieldOff, UserCog, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { api, type Page } from '@/lib/api'
import { hasRole, useUser } from '@/lib/auth'
import { fmtDate, fmtDateTime, ROLE_LABEL } from '@/lib/format'
import { type CabinetRole, type Invitation, type Role, type User } from '@/lib/types'
import { ActionButtons } from '@/components/ui/page-components'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { DataTable, Pagination, type Column } from '../../components/ui/DataTable'
import { Input, Select, Toggle } from '../../components/ui/Field'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { Avatar, ErrorState, FilterBar, PageHeader } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'

const ROLE_HINT: Record<CabinetRole, string> = {
  ADMIN: 'Crée les comptes, administre rôles, modèles, barèmes et paramètres. Ne signe pas d’avis sans habilitation.',
  REVIEWER: 'Ouvre les missions, affecte les dossiers, valide, publie et consolide.',
  ENGINEER: 'Saisit les visites, charge les pièces, propose des actions et soumet à relecture.',
}
const ROLES = Object.keys(ROLE_HINT) as CabinetRole[]

function InviteModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<CabinetRole>('ENGINEER')
  const [sign, setSign] = useState(false)
  const [devLink, setDevLink] = useState('')
  const m = useMutation({
    mutationFn: () => api.post<Invitation>('/auth/invitations/', { email: email.trim(), role, can_sign_technical_opinion: sign }),
    onSuccess: inv => {
      qc.invalidateQueries({ queryKey: ['invitations'] })
      toast.success(`Invitation envoyée à ${inv.email}.`)
      if (inv.dev_link) setDevLink(inv.dev_link); else close()
    },
    onError: e => toast.error(e),
  })
  const close = () => { setEmail(''); setRole('ENGINEER'); setSign(false); setDevLink(''); onClose() }
  return (
    <Modal open={open} onClose={close} title="Inviter un collaborateur" description="La personne reçoit un lien (valable 7 jours) pour créer son compte."
      footer={devLink ? <Button onClick={close}>Fermer</Button> : <><Button variant="secondary" onClick={close}>Annuler</Button><Button loading={m.isPending} disabled={!email} onClick={() => m.mutate()} icon={<Mail className="size-4" />}>Envoyer l’invitation</Button></>}>
      {devLink ? (
        <div className="space-y-2"><p className="text-sm text-muted">Mode développement : l’e-mail s’affiche dans la console du serveur. Lien direct :</p>
          <code className="block break-all rounded-xl border border-line bg-surface-2 p-3 text-xs">{devLink}</code></div>
      ) : (
        <div className="space-y-4">
          <Input label="Adresse e-mail" type="email" required value={email} onChange={e => setEmail(e.target.value)} />
          <Select label="Profil" value={role} onChange={e => setRole(e.target.value as CabinetRole)} hint={ROLE_HINT[role]}>
            {ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </Select>
          <Toggle checked={sign} onChange={setSign} label="Habilité à signer un avis technique" hint="Le rôle administratif seul ne donne pas ce droit." />
        </div>
      )}
    </Modal>
  )
}

function EditModal({ user, onClose }: { user: User | null; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [f, setF] = useState<Partial<User>>({})
  const value = { ...user, ...f } as User
  const m = useMutation({
    mutationFn: () => api.patch<User>(`/auth/users/${user!.id}/`, f),
    onSuccess: () => { toast.success('Compte mis à jour.'); qc.invalidateQueries({ queryKey: ['users'] }); setF({}); onClose() },
    onError: e => toast.error(e),
  })
  const close = () => { setF({}); onClose() }
  if (!user) return null
  return (
    <Modal open onClose={close} title={`Modifier ${user.full_name}`}
      footer={<><Button variant="secondary" onClick={close}>Annuler</Button><Button loading={m.isPending} disabled={!Object.keys(f).length} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input label="Prénom" value={value.first_name} onChange={e => setF({ ...f, first_name: e.target.value })} />
          <Input label="Nom" value={value.last_name} onChange={e => setF({ ...f, last_name: e.target.value })} />
        </div>
        <Input label="Téléphone" value={value.phone} onChange={e => setF({ ...f, phone: e.target.value })} />
        <Select label="Profil" value={value.role} onChange={e => setF({ ...f, role: e.target.value as Role })} hint="Un changement de profil ferme les sessions de la personne.">
          {ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </Select>
        <Input label="Nom de signature" value={value.signature_name} onChange={e => setF({ ...f, signature_name: e.target.value })} />
        <Toggle checked={value.can_sign_technical_opinion} onChange={v => setF({ ...f, can_sign_technical_opinion: v })} label="Habilité à signer un avis technique" />
      </div>
    </Modal>
  )
}

export function UsersPage() {
  const me = useUser()
  const toast = useToast()
  const qc = useQueryClient()
  const isAdmin = hasRole(me, 'ADMIN')
  const q = useQuery({ queryKey: ['users'], queryFn: async () => (await api.get<Page<User>>('/auth/users/', { page_size: 200 })).results })
  const inv = useQuery({ queryKey: ['invitations'], enabled: isAdmin, queryFn: async () => (await api.get<Page<Invitation>>('/auth/invitations/', { page_size: 100 })).results })
  const [search, setSearch] = useState('')
  const [roleF, setRoleF] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [inviting, setInviting] = useState(false)
  const [editing, setEditing] = useState<User | null>(null)
  const [deactivating, setDeactivating] = useState<User | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['users'] })
  const deactivate = useMutation({ mutationFn: (u: User) => api.post(`/auth/users/${u.id}/deactivate/`), onSuccess: () => { toast.success('Compte désactivé, sessions révoquées.'); setDeactivating(null); refresh() }, onError: e => { toast.error(e); setDeactivating(null) } })
  const resetMfa = useMutation({ mutationFn: (u: User) => api.post(`/auth/users/${u.id}/reset-mfa/`), onSuccess: () => { toast.success('Double authentification réinitialisée.'); refresh() }, onError: e => toast.error(e) })

  const needle = search.trim().toLowerCase()
  const all = (q.data ?? []).filter(u => (!roleF || u.role === roleF) && (!needle || `${u.full_name} ${u.email}`.toLowerCase().includes(needle)))
  const rows = all.slice((page - 1) * pageSize, page * pageSize)

  const columns: Column<User>[] = [
    { key: 'u', header: 'Compte', cell: u => <div className="flex items-center gap-3"><Avatar name={u.full_name} /><div className="min-w-0"><div className="truncate font-semibold">{u.full_name}{u.id === me?.id && <span className="ml-2 text-xs text-muted">(vous)</span>}</div><div className="truncate text-xs text-muted">{u.email}</div></div></div> },
    { key: 'r', header: 'Profil', cell: u => <Badge tone={u.role === 'ADMIN' ? 'brand' : u.role === 'REVIEWER' ? 'info' : 'neutral'}>{ROLE_LABEL[u.role]}</Badge> },
    { key: 'sig', header: 'Signature d’avis', cell: u => u.can_sign_technical_opinion ? <Badge tone="ok" dot>Habilité</Badge> : <span className="text-xs text-muted">—</span> },
    { key: '2fa', header: '2FA', cell: u => u.mfa_enabled ? <Badge tone="ok" dot>Activée</Badge> : u.role === 'ADMIN' ? <Badge tone="warn">À activer</Badge> : <span className="text-xs text-muted">—</span> },
    { key: 'l', header: 'Dernière connexion', className: 'hidden md:table-cell', cell: u => <span className="text-xs text-muted">{fmtDateTime(u.last_login)}</span> },
    { key: 's', header: 'État', cell: u => u.is_active ? <Badge tone="ok" dot>Actif</Badge> : <Badge tone="neutral">Désactivé</Badge> },
    { key: 'a', header: 'Actions', align: 'right', cell: u => isAdmin && (
      <ActionButtons onEdit={() => setEditing(u)} onDelete={u.is_active && u.id !== me?.id ? () => setDeactivating(u) : undefined}>
        {u.mfa_enabled && u.id !== me?.id && <button onClick={() => resetMfa.mutate(u)} title="Réinitialiser la 2FA" className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-slate-100 text-amber-600 hover:bg-slate-200"><ShieldOff className="size-4" /></button>}
      </ActionButtons>
    ) },
  ]

  const pending = (inv.data ?? []).filter(i => i.status !== 'accepted')
  const invCols: Column<Invitation>[] = [
    { key: 'e', header: 'E-mail', cell: i => <span className="font-medium">{i.email}</span> },
    { key: 'r', header: 'Profil', cell: i => ROLE_LABEL[i.role] },
    { key: 'x', header: 'Expire le', cell: i => <span className="text-xs text-muted">{fmtDate(i.expires_at)}</span> },
    { key: 's', header: 'État', cell: i => i.status === 'pending' ? <Badge tone="info" dot>En attente</Badge> : <Badge tone="neutral">Expirée</Badge> },
  ]

  return (
    <div className="space-y-4">
      <PageHeader icon={<UserCog className="size-5" />} title="Utilisateurs" subtitle="Comptes individuels du cabinet : administrateurs, relecteurs et ingénieurs terrain." count={q.data?.length}
        actions={isAdmin && <Button icon={<UserPlus className="size-4" />} onClick={() => setInviting(true)}>Inviter</Button>} />
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      <Card>
        <FilterBar>
          <div className="min-w-[220px] flex-1"><Input placeholder="Rechercher un nom ou un e-mail…" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} aria-label="Rechercher" /></div>
          <div className="w-64"><Select value={roleF} onChange={e => { setRoleF(e.target.value); setPage(1) }}><option value="">Tous les profils</option>{ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select></div>
        </FilterBar>
        <DataTable columns={columns} rows={rows} rowKey={u => u.id} loading={q.isLoading} empty="Aucun utilisateur." />
        <Pagination page={page} count={all.length} pageSize={pageSize} onPage={setPage} onPageSize={n => { setPageSize(n); setPage(1) }} />
      </Card>
      {isAdmin && pending.length > 0 && (
        <Card><CardHeader title="Invitations" subtitle="Comptes en attente de création par la personne invitée" /><DataTable columns={invCols} rows={pending} rowKey={i => i.id} /></Card>
      )}
      <InviteModal open={inviting} onClose={() => setInviting(false)} />
      <EditModal key={editing?.id} user={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog open={!!deactivating} onClose={() => setDeactivating(null)} danger title="Désactiver ce compte ?" confirmLabel="Désactiver" loading={deactivate.isPending}
        message={<>{deactivating?.full_name} ne pourra plus se connecter et ses sessions en cours seront révoquées immédiatement.</>} onConfirm={() => deactivating && deactivate.mutate(deactivating)} />
    </div>
  )
}
