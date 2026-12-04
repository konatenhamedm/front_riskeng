import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Mail, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { api, type Page } from '@/lib/api'
import { fmtDate } from '@/lib/format'
import type { HrAccess, HrInvitation, Organization } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { Input, Select } from '../../components/ui/Field'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { ErrorState, PageHeader } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'

function GrantModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [email, setEmail] = useState('')
  const [org, setOrg] = useState('')
  const orgs = useQuery({ queryKey: ['orgs-all'], enabled: open, queryFn: async () => (await api.get<Page<Organization>>('/directory/organizations/', { page_size: 200 })).results })
  const m = useMutation({
    mutationFn: () => api.post<{ status: 'granted' | 'invited' }>('/hr/accesses/grant/', { email: email.trim(), organization: org }),
    onSuccess: r => { toast.success(r.status === 'invited' ? `Invitation envoyée à ${email.trim()}.` : 'Accès accordé.'); qc.invalidateQueries({ queryKey: ['hr-accesses'] }); qc.invalidateQueries({ queryKey: ['hr-invitations'] }); setEmail(''); setOrg(''); onClose() },
    onError: e => toast.error(e),
  })
  return (
    <Modal open={open} onClose={onClose} title="Donner un accès RH" description="Un RH interne gère une seule entreprise ; un cabinet RH externe peut en gérer plusieurs (donnez-lui un accès par entreprise)."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!email || !org} icon={<Mail className="size-4" />} onClick={() => m.mutate()}>Valider</Button></>}>
      <div className="space-y-4">
        <Select label="Entreprise assurée" value={org} onChange={e => setOrg(e.target.value)}><option value="">Choisir…</option>{(orgs.data ?? []).map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</Select>
        <Input label="Adresse e-mail du RH" type="email" value={email} onChange={e => setEmail(e.target.value)} hint="Si la personne a déjà un compte RH, l’accès est immédiat ; sinon elle reçoit une invitation pour créer son compte." />
      </div>
    </Modal>
  )
}

export function HrAccessPage() {
  const toast = useToast()
  const qc = useQueryClient()
  const [granting, setGranting] = useState(false)
  const [ending, setEnding] = useState<HrAccess | null>(null)
  const acc = useQuery({ queryKey: ['hr-accesses'], queryFn: async () => (await api.get<Page<HrAccess>>('/hr/accesses/', { page_size: 200 })).results })
  const inv = useQuery({ queryKey: ['hr-invitations'], queryFn: () => api.get<HrInvitation[]>('/hr/accesses/invitations/') })
  const end = useMutation({ mutationFn: (a: HrAccess) => api.post(`/hr/accesses/${a.id}/end/`), onSuccess: () => { toast.success('Accès terminé.'); setEnding(null); qc.invalidateQueries({ queryKey: ['hr-accesses'] }) }, onError: e => { toast.error(e); setEnding(null) } })

  const cols: Column<HrAccess>[] = [
    { key: 'u', header: 'Responsable RH', cell: a => <div><div className="font-semibold">{a.user_name}</div><div className="text-xs text-muted">{a.user_email}</div></div> },
    { key: 'o', header: 'Entreprise', cell: a => a.organization_name },
    { key: 'd', header: 'Depuis', className: 'hidden md:table-cell', cell: a => <span className="text-xs text-muted">{fmtDate(a.starts_on)}</span> },
    { key: 's', header: 'État', cell: a => a.is_current ? <Badge tone="ok" dot>Accès en cours</Badge> : <Badge tone="neutral">Terminé le {a.ends_on ? fmtDate(a.ends_on) : ''}</Badge> },
    { key: 'a', header: '', align: 'right', cell: a => a.is_current && <Button variant="secondary" onClick={() => setEnding(a)}>Mettre fin</Button> },
  ]
  const invCols: Column<HrInvitation>[] = [
    { key: 'e', header: 'E-mail', cell: i => <span className="font-medium">{i.email}</span> },
    { key: 'o', header: 'Entreprise', cell: i => i.organization_name },
    { key: 'x', header: 'Expire le', cell: i => <span className="text-xs text-muted">{fmtDate(i.expires_at)}</span> },
  ]
  return (
    <div className="space-y-4">
      <PageHeader icon={<KeyRound className="size-5" />} title="Accès RH" subtitle="Qui gère les employés de quelle entreprise : service RH interne ou cabinet RH externe. Un responsable RH ne voit que ses entreprises." count={acc.data?.length}
        actions={<Button icon={<UserPlus className="size-4" />} onClick={() => setGranting(true)}>Donner un accès</Button>} />
      {acc.error && <ErrorState error={acc.error} onRetry={() => acc.refetch()} />}
      <Card><DataTable columns={cols} rows={acc.data} rowKey={a => a.id} loading={acc.isLoading} empty="Aucun accès RH. Donnez un accès à la personne qui gère les employés d’une entreprise." /></Card>
      {(inv.data?.length ?? 0) > 0 && <Card><CardHeader title="Invitations en attente" subtitle="Comptes RH que la personne invitée n’a pas encore créés" /><DataTable columns={invCols} rows={inv.data} rowKey={i => i.id} /></Card>}
      <GrantModal open={granting} onClose={() => setGranting(false)} />
      <ConfirmDialog open={!!ending} onClose={() => setEnding(null)} danger title="Mettre fin à cet accès ?" confirmLabel="Mettre fin" loading={end.isPending}
        message={<>{ending?.user_name} ne verra plus les employés de {ending?.organization_name}. L’historique est conservé et l’accès peut être redonné.</>} onConfirm={() => ending && end.mutate(ending)} />
    </div>
  )
}
