import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { Briefcase, Copy, FileText, GitBranch, Lock, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/api'
import { fmtDate, MISSION_STATUS, SITE_STATUS } from '@/lib/format'
import { useSitesAll, useUsersAll } from '@/lib/queries'
import type { Mission, MissionSite, SiteDependency } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { Input, Select, Textarea } from '../../components/ui/Field'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { ErrorState, PageHeader } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'
import { SiteModal } from '../directory/SitesPage'
import { ScenariosSection } from '../calcs/PeTab'
import { GenerateReportModal } from '../reports/GenerateReportModal'

function AddSiteModal({ mission, existing, onClose }: { mission: Mission; existing: string[]; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const sites = useSitesAll()
  const users = useUsersAll()
  const engineers = (users.data ?? []).filter(u => u.role === 'ENGINEER' && u.is_active)
  const [siteId, setSiteId] = useState('')
  const [engineer, setEngineer] = useState('')
  const [creating, setCreating] = useState(false)
  const m = useMutation({
    mutationFn: () => api.post(`/missions/${mission.id}/sites/`, { site_id: siteId, engineer: engineer ? Number(engineer) : null }),
    onSuccess: () => { toast.success('Établissement ajouté à la mission.'); qc.invalidateQueries({ queryKey: ['mission-sites'] }); qc.invalidateQueries({ queryKey: ['mission'] }); onClose() },
    onError: e => toast.error(e),
  })
  if (creating) return <SiteModal site={null} onClose={() => setCreating(false)} onSaved={s => setSiteId(s.id)} />
  return (
    <Modal open onClose={onClose} title="Ajouter un établissement" description="Choisissez un site existant ou créez-en un nouveau."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!siteId} onClick={() => m.mutate()}>Ajouter</Button></>}>
      <div className="space-y-4">
        <Select label="Établissement" value={siteId} onChange={e => setSiteId(e.target.value)}>
          <option value="">— Choisir —</option>
          {sites.data?.filter(s => !existing.includes(s.id)).map(s => <option key={s.id} value={s.id}>{s.name} · {s.permanent_code}{s.city ? ` · ${s.city}` : ''}</option>)}
        </Select>
        <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" />} onClick={() => setCreating(true)}>Créer un nouvel établissement</Button>
        <Select label="Ingénieur affecté (optionnel)" value={engineer} onChange={e => setEngineer(e.target.value)}>
          <option value="">— À affecter plus tard —</option>
          {engineers.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}
        </Select>
      </div>
    </Modal>
  )
}

function DependencyModal({ mission, sites, onClose }: { mission: Mission; sites: MissionSite[]; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [f, setF] = useState({ from_site: '', to_site: '', kind: '', description: '', assumptions: '', delay_days: '', fallback_capacity: '' })
  const m = useMutation({
    mutationFn: () => api.post(`/missions/${mission.id}/dependencies/`, { ...f, delay_days: f.delay_days ? Number(f.delay_days) : null }),
    onSuccess: () => { toast.success('Dépendance déclarée.'); qc.invalidateQueries({ queryKey: ['dependencies'] }); onClose() },
    onError: e => toast.error(e),
  })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(v => ({ ...v, [k]: e.target.value }))
  const opts = <><option value="">— Choisir —</option>{sites.map(s => <option key={s.site.id} value={s.site.id}>{s.site.name}</option>)}</>
  return (
    <Modal open onClose={onClose} title="Déclarer une dépendance" description="Le site « dépendant » a besoin du site « fournisseur » pour fonctionner."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!f.from_site || !f.to_site} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3"><Select label="Site dépendant" value={f.from_site} onChange={set('from_site')}>{opts}</Select><Select label="Site fournisseur" value={f.to_site} onChange={set('to_site')}>{opts}</Select></div>
        <Input label="Nature" value={f.kind} onChange={set('kind')} placeholder="Ex. Approvisionnement, énergie, transformation" />
        <Textarea label="Description" value={f.description} onChange={set('description')} />
        <Textarea label="Hypothèses de dépendance" value={f.assumptions} onChange={set('assumptions')} />
        <div className="grid grid-cols-2 gap-3"><Input label="Délai de remplacement (jours)" type="number" min={0} value={f.delay_days} onChange={set('delay_days')} /><Input label="Capacité de repli" value={f.fallback_capacity} onChange={set('fallback_capacity')} /></div>
      </div>
    </Modal>
  )
}

export function MissionDetailPage({ id }: { id: string }) {
  const toast = useToast()
  const qc = useQueryClient()
  const nav = useNavigate()
  const users = useUsersAll()
  const engineers = (users.data ?? []).filter(u => u.role === 'ENGINEER' && u.is_active)
  const mission = useQuery({ queryKey: ['mission', id], queryFn: () => api.get<Mission>(`/missions/${id}/`) })
  const sites = useQuery({ queryKey: ['mission-sites', id], queryFn: () => api.get<MissionSite[]>(`/missions/${id}/sites/`) })
  const m = mission.data
  const canManage = !!m?.can_manage
  const deps = useQuery({ queryKey: ['dependencies', id], enabled: canManage, queryFn: () => api.get<SiteDependency[]>(`/missions/${id}/dependencies/`) })
  const [adding, setAdding] = useState(false)
  const [depOpen, setDepOpen] = useState(false)
  const [dupOpen, setDupOpen] = useState(false)
  const [synth, setSynth] = useState(false)
  const [removing, setRemoving] = useState<MissionSite | null>(null)
  const [dup, setDup] = useState({ start_date: '', end_date: '' })
  const refresh = () => { qc.invalidateQueries({ queryKey: ['mission', id] }); qc.invalidateQueries({ queryKey: ['mission-sites', id] }); qc.invalidateQueries({ queryKey: ['missions'] }) }
  const assign = useMutation({ mutationFn: ({ ms, engineer }: { ms: MissionSite; engineer: string }) => api.patch(`/mission-sites/${ms.id}/`, { engineer: engineer ? Number(engineer) : null }), onSuccess: () => { toast.success('Affectation enregistrée.'); refresh() }, onError: e => { toast.error(e); refresh() } })
  const lifecycle = useMutation({ mutationFn: (a: 'activate' | 'close') => api.post(`/missions/${id}/${a}/`), onSuccess: () => { toast.success('Mission mise à jour.'); refresh() }, onError: e => toast.error(e) })
  const remove = useMutation({ mutationFn: (ms: MissionSite) => api.del(`/mission-sites/${ms.id}/`), onSuccess: () => { toast.success('Établissement retiré.'); setRemoving(null); refresh() }, onError: e => { toast.error(e); setRemoving(null) } })
  const duplicate = useMutation({ mutationFn: () => api.post<Mission>(`/missions/${id}/duplicate/`, dup), onSuccess: n => { toast.success(`Nouvelle campagne ${n.reference} créée.`); qc.invalidateQueries({ queryKey: ['missions'] }); setDupOpen(false); nav({ to: '/missions/$id', params: { id: n.id } }) }, onError: e => toast.error(e) })

  if (mission.error) return <ErrorState error={mission.error} onRetry={() => mission.refetch()} />
  if (!m) return <p className="text-sm text-muted">Chargement…</p>

  const columns: Column<MissionSite>[] = [
    { key: 'c', header: 'Code', cell: s => <Badge tone="brand">{s.site.permanent_code}</Badge> },
    { key: 'n', header: 'Établissement', cell: s => <Link to="/dossiers/$id" params={{ id: s.id }} className="block font-semibold text-brand hover:underline">{s.site.name}<span className="block text-xs font-normal text-muted">{s.site.activity || s.site.city || '—'}</span></Link> },
    { key: 'e', header: 'Ingénieur', cell: s => canManage && !['VALIDATED', 'PUBLISHED'].includes(s.status)
      ? <div className="w-48"><Select value={s.engineer ? String(s.engineer) : ''} onChange={e => assign.mutate({ ms: s, engineer: e.target.value })}><option value="">— Non affecté —</option>{engineers.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}</Select></div>
      : s.engineer_name ?? <span className="text-muted">Non affecté</span> },
    { key: 'v', header: 'Visites', className: 'hidden md:table-cell', cell: s => s.visit_count },
    { key: 's', header: 'État', cell: s => <Badge tone={SITE_STATUS[s.status].tone} dot>{SITE_STATUS[s.status].label}</Badge> },
    ...(canManage ? [{ key: 'x', header: 'Actions', align: 'right' as const, cell: (s: MissionSite) => s.status === 'PREPARATION' && !s.visit_count
      ? <button onClick={() => setRemoving(s)} aria-label="Retirer" title="Retirer de la mission" className="rounded-lg p-2 text-muted hover:bg-bad-soft hover:text-bad"><Trash2 className="size-4" /></button> : <Lock className="ml-auto size-4 text-subtle" /> }] : []),
  ]
  const depCols: Column<SiteDependency>[] = [
    { key: 'f', header: 'Dépendant', cell: d => <span className="font-medium">{d.from_site_name}</span> },
    { key: 't', header: 'Fournisseur', cell: d => <span className="font-medium">{d.to_site_name}</span> },
    { key: 'k', header: 'Nature', cell: d => d.kind || '—' },
    { key: 'd', header: 'Délai', className: 'hidden md:table-cell', cell: d => d.delay_days != null ? `${d.delay_days} j` : '—' },
    { key: 'r', header: 'Repli', className: 'hidden md:table-cell', cell: d => d.fallback_capacity || '—' },
  ]
  return (
    <div className="space-y-4">
      <PageHeader icon={<Briefcase className="size-5" />} title={`${m.reference} — ${m.object}`}
        subtitle={`${m.mandant_name} · ${m.insured_name} · ${fmtDate(m.start_date)} → ${fmtDate(m.end_date)} · Responsable : ${m.manager_name}`}
        actions={canManage && <div className="flex flex-wrap gap-2">
          {m.status === 'DRAFT' && <Button onClick={() => lifecycle.mutate('activate')} loading={lifecycle.isPending}>Lancer la mission</Button>}
          {m.status === 'ACTIVE' && <Button variant="secondary" onClick={() => lifecycle.mutate('close')} loading={lifecycle.isPending}>Clôturer</Button>}
          {m.is_multi_site && <Button variant="secondary" icon={<FileText className="size-4" />} onClick={() => setSynth(true)}>Synthèse du groupe</Button>}
          <Button variant="secondary" icon={<Copy className="size-4" />} onClick={() => setDupOpen(true)}>Nouvelle campagne</Button>
        </div>} />
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={MISSION_STATUS[m.status].tone} dot>{MISSION_STATUS[m.status].label}</Badge>
        {m.is_multi_site && <Badge tone="info">Mission multi-sites</Badge>}
        {m.organizations.map(o => <Badge key={`${o.organization}-${o.role}`} tone="neutral">{o.role_label} : {o.organization_name}</Badge>)}
      </div>
      <Card>
        <CardHeader title="Établissements et dossiers" subtitle={`${m.validated_count} validé(s) sur ${m.site_count}`}
          action={canManage && <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>Ajouter un établissement</Button>} />
        <DataTable columns={columns} rows={sites.data} rowKey={s => s.id} loading={sites.isLoading} empty="Aucun établissement dans cette mission." />
      </Card>
      {canManage && (
        <Card>
          <CardHeader title="Dépendances entre sites" subtitle="Déclarées explicitement ; requises pour tout scénario commun à plusieurs sites."
            action={(sites.data?.length ?? 0) > 1 && <Button size="sm" variant="secondary" icon={<GitBranch className="size-4" />} onClick={() => setDepOpen(true)}>Déclarer</Button>} />
          <DataTable columns={depCols} rows={deps.data} rowKey={d => d.id} loading={deps.isLoading} empty="Aucune dépendance déclarée." />
        </Card>
      )}
      {canManage && (sites.data?.length ?? 0) > 1 && <ScenariosSection scope={{ missionId: id }} readOnly={false} isManager sites={(sites.data ?? []).map(x => ({ id: x.id, name: x.site.name }))} />}
      {synth && <GenerateReportModal kind="GROUP" missionId={id} onClose={() => setSynth(false)} />}
      {adding && <AddSiteModal mission={m} existing={(sites.data ?? []).map(s => s.site.id)} onClose={() => setAdding(false)} />}
      {depOpen && <DependencyModal mission={m} sites={sites.data ?? []} onClose={() => setDepOpen(false)} />}
      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} danger title="Retirer cet établissement ?" confirmLabel="Retirer" loading={remove.isPending}
        message={<>{removing?.site.name} sera retiré de la mission (aucune visite n’a été saisie).</>} onConfirm={() => removing && remove.mutate(removing)} />
      {dupOpen && (
        <Modal open onClose={() => setDupOpen(false)} title="Nouvelle campagne" description="Copie la structure (organisations, établissements, ingénieurs) sans aucune donnée de visite."
          footer={<><Button variant="secondary" onClick={() => setDupOpen(false)}>Annuler</Button><Button loading={duplicate.isPending} disabled={!dup.start_date || !dup.end_date} onClick={() => duplicate.mutate()}>Dupliquer</Button></>}>
          <div className="grid grid-cols-2 gap-3"><Input label="Début" type="date" value={dup.start_date} onChange={e => setDup({ ...dup, start_date: e.target.value })} /><Input label="Fin" type="date" value={dup.end_date} onChange={e => setDup({ ...dup, end_date: e.target.value })} /></div>
        </Modal>
      )}
    </div>
  )
}
