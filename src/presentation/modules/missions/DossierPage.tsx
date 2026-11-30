import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { BookOpenCheck, CalendarPlus, Calculator, ClipboardList, FileText, ListTodo, Pencil, PenLine, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/api'
import { fmtDate, SITE_STATUS, TRANSITION_LABEL } from '@/lib/format'
import { hasRole, useUser } from '@/lib/auth'
import { useModules, useVersions } from '@/lib/queries'
import type { MissionSite, Question, SummaryResponse, Visit, VisitParticipant } from '@/lib/types'
import { SubmissionCheckModal } from '../field/SubmissionCheckModal'
import { GenerateReportModal } from '../reports/GenerateReportModal'
import { AcceptedLimitsCard, DossierReportsCard } from '../reports/DossierReportsCards'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Input, Select, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { ErrorState, PageHeader } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'

function VisitModal({ msId, onClose }: { msId: string; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [date, setDate] = useState('')
  const [restrictions, setRestrictions] = useState('')
  const [people, setPeople] = useState<VisitParticipant[]>([])
  const m = useMutation({
    mutationFn: () => api.post<Visit>(`/mission-sites/${msId}/visits/`, { visited_on: date, restrictions, participants: people.filter(p => p.name.trim()) }),
    onSuccess: () => { toast.success('Visite enregistrée.'); qc.invalidateQueries({ queryKey: ['visits', msId] }); qc.invalidateQueries({ queryKey: ['dossier', msId] }); onClose() },
    onError: e => toast.error(e),
  })
  const upd = (i: number, k: keyof VisitParticipant, v: string) => setPeople(p => p.map((x, j) => j === i ? { ...x, [k]: v } : x))
  return (
    <Modal open onClose={onClose} size="lg" title="Nouvelle visite" description="Date, participants et restrictions de visite (zones inaccessibles, documents non remis…)."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!date} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <Input label="Date de la visite" type="date" required value={date} onChange={e => setDate(e.target.value)} />
        <Textarea label="Restrictions de visite" value={restrictions} onChange={e => setRestrictions(e.target.value)} />
        <div className="space-y-2">
          <div className="flex items-center justify-between"><span className="text-[13px] font-medium">Participants</span>
            <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" />} onClick={() => setPeople(p => [...p, { name: '', function: '', organization: '' }])}>Ajouter</Button></div>
          {people.map((p, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2">
              <Input placeholder="Nom" value={p.name} onChange={e => upd(i, 'name', e.target.value)} aria-label="Nom" />
              <Input placeholder="Fonction" value={p.function} onChange={e => upd(i, 'function', e.target.value)} aria-label="Fonction" />
              <Input placeholder="Organisation" value={p.organization} onChange={e => upd(i, 'organization', e.target.value)} aria-label="Organisation" />
              <button onClick={() => setPeople(x => x.filter((_, j) => j !== i))} aria-label="Retirer" className="mb-1 rounded-lg p-2 text-muted hover:bg-bad-soft hover:text-bad"><Trash2 className="size-4" /></button>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  )
}

function QuestionnaireModal({ d, onClose }: { d: MissionSite; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const versions = useVersions()
  const modules = useModules()
  const [version, setVersion] = useState(d.questionnaire_version ?? '')
  const [mods, setMods] = useState<string[]>(d.activity_modules)
  const m = useMutation({
    mutationFn: () => api.patch(`/mission-sites/${d.id}/`, { ...(version ? { questionnaire_version: version } : {}), activity_modules: mods }),
    onSuccess: () => { toast.success('Questionnaire mis à jour.'); ['dossier', 'dossier-questions', 'mission-sites'].forEach(k => qc.invalidateQueries({ queryKey: [k] })); onClose() },
    onError: e => toast.error(e),
  })
  return (
    <Modal open onClose={onClose} title="Questionnaire du dossier" description="Figé dès le démarrage de la visite. Une modification du catalogue ne s’applique qu’aux nouveaux dossiers."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <Select label="Version du catalogue" value={version} onChange={e => setVersion(e.target.value)}>
          <option value="">— Aucune —</option>
          {versions.data?.filter(v => v.status === 'PUBLISHED').map(v => <option key={v.id} value={v.id}>{v.name} · v{v.version_no} ({v.question_count} questions)</option>)}
        </Select>
        <div>
          <div className="mb-1.5 text-[13px] font-medium">Modules d’activité applicables</div>
          <div className="space-y-1.5">{modules.data?.length ? modules.data.map(x => (
            <label key={x.id} className="flex cursor-pointer items-center gap-2.5 text-sm"><input type="checkbox" className="size-4 accent-[var(--brand)]" checked={mods.includes(x.id)}
              onChange={() => setMods(c => c.includes(x.id) ? c.filter(i => i !== x.id) : [...c, x.id])} />{x.label}</label>)) : <p className="text-sm text-muted">Aucun module dans le catalogue : seules les questions communes s’appliquent.</p>}</div>
        </div>
      </div>
    </Modal>
  )
}

export function DossierPage({ id }: { id: string }) {
  const me = useUser()
  const [qOpen, setQOpen] = useState(false)
  const [checking, setChecking] = useState(false)
  const [reporting, setReporting] = useState(false)
  const nav = useNavigate()
  const toast = useToast()
  const qc = useQueryClient()
  const [visitOpen, setVisitOpen] = useState(false)
  const dossier = useQuery({ queryKey: ['dossier', id], queryFn: () => api.get<MissionSite>(`/mission-sites/${id}/`) })
  const visits = useQuery({ queryKey: ['visits', id], queryFn: () => api.get<Visit[]>(`/mission-sites/${id}/visits/`), enabled: dossier.isSuccess })
  const go = useMutation({
    mutationFn: (target: string) => api.post(`/mission-sites/${id}/transition/`, { target }),
    onSuccess: () => { toast.success('État du dossier mis à jour.'); qc.invalidateQueries({ queryKey: ['dossier', id] }); qc.invalidateQueries({ queryKey: ['mission-sites'] }); qc.invalidateQueries({ queryKey: ['missions'] }) },
    onError: e => toast.error(e),
  })
  const questions = useQuery({ queryKey: ['dossier-questions', id], queryFn: () => api.get<Question[]>(`/mission-sites/${id}/questions/`), enabled: dossier.isSuccess })
  const allModules = useModules()
  const started = !!dossier.data && dossier.data.status !== 'PREPARATION'
  const summary = useQuery({ queryKey: ['summary', id], queryFn: () => api.get<SummaryResponse>('/inspection/controls/summary/', { mission_site: id }), enabled: started })
  if (dossier.error) return <ErrorState error={dossier.error} onRetry={() => dossier.refetch()} />
  const d = dossier.data
  if (!d) return <p className="text-sm text-muted">Chargement…</p>
  const locked = d.status === 'VALIDATED' || d.status === 'PUBLISHED'
  return (
    <div className="space-y-4">
      <PageHeader icon={<ClipboardList className="size-5" />} title={d.site.name} subtitle={`${d.site.permanent_code} · ${d.mission_reference} — ${d.mission_object}`}
        actions={<div className="flex flex-wrap gap-2">
          {started && hasRole(me, 'ENGINEER', 'REVIEWER') && <Button variant="secondary" icon={<FileText className="size-4" />} onClick={() => setReporting(true)}>Générer le rapport</Button>}
          <Link to="/dossiers/$id/calculs" params={{ id }}><Button variant="secondary" icon={<Calculator className="size-4" />}>Capitaux et PE</Button></Link>
          {started && <Link to="/actions" search={{ mission_site: id, priority: undefined, status: undefined, overdue: undefined }}><Button variant="secondary" icon={<ListTodo className="size-4" />}>Actions</Button></Link>}
          {started && <Link to="/dossiers/$id/saisie" params={{ id }} search={{ control: undefined }}><Button variant={d.status === 'IN_PROGRESS' || d.status === 'TO_COMPLETE' ? 'primary' : 'secondary'} icon={<PenLine className="size-4" />}>{d.status === 'IN_PROGRESS' || d.status === 'TO_COMPLETE' ? 'Ouvrir la saisie' : 'Consulter la saisie'}</Button></Link>}
          {d.allowed_transitions.map(t => t === 'SUBMITTED'
            ? <Button key={t} onClick={() => setChecking(true)}>{TRANSITION_LABEL[t]}</Button>
            : <Button key={t} variant={t === 'TO_COMPLETE' ? 'secondary' : 'primary'} loading={go.isPending} onClick={() => go.mutate(t)}>{TRANSITION_LABEL[t] ?? t}</Button>)}</div>} />
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={SITE_STATUS[d.status].tone} dot>{SITE_STATUS[d.status].label}</Badge>
        <Badge tone="neutral">Ingénieur : {d.engineer_name ?? 'non affecté'}</Badge>
        <Link to="/missions/$id" params={{ id: d.mission }} className="text-xs font-medium text-brand hover:underline">Voir la mission</Link>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Établissement" />
          <dl className="space-y-3 p-5 text-sm">
            <div><dt className="text-xs text-muted">Société exploitante</dt><dd className="font-medium">{d.site.operating_company_name ?? '—'}</dd></div>
            <div><dt className="text-xs text-muted">Activité</dt><dd className="font-medium">{d.site.activity || '—'}</dd></div>
            <div><dt className="text-xs text-muted">Adresse</dt><dd className="font-medium">{[d.site.address, d.site.city].filter(Boolean).join(', ') || '—'}</dd></div>
          </dl>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Visites" subtitle="Dates, participants et restrictions"
            action={!locked && <Button size="sm" icon={<CalendarPlus className="size-4" />} onClick={() => setVisitOpen(true)}>Nouvelle visite</Button>} />
          <div className="divide-y divide-line">
            {visits.data?.length === 0 && <p className="p-5 text-sm text-muted">Aucune visite saisie.</p>}
            {visits.data?.map(v => (
              <div key={v.id} className="space-y-1.5 p-5">
                <div className="flex items-center gap-2"><span className="font-semibold">{fmtDate(v.visited_on)}</span>{v.is_follow_up && <Badge tone="info">Visite complémentaire</Badge>}</div>
                {v.participants.length > 0 && <p className="text-sm text-muted">{v.participants.map(p => [p.name, p.function].filter(Boolean).join(', ')).join(' · ')}</p>}
                {v.restrictions && <p className="text-sm"><span className="font-medium">Restrictions : </span>{v.restrictions}</p>}
              </div>
            ))}
          </div>
        </Card>
      </div>
      {started && summary.data && (
        <Card className="p-4"><div className="flex flex-wrap items-end justify-between gap-2"><div><div className="text-xs font-bold uppercase tracking-wider text-muted">Contrôles documentés</div>
          <div className="text-2xl font-bold">{summary.data.overall.documented}<span className="text-base font-semibold text-muted"> / {summary.data.overall.applicable} applicables</span></div></div>
          <div className="flex flex-wrap gap-1.5"><Badge>{summary.data.overall.pending} non vérifié(s)</Badge><Badge tone="warn">{summary.data.overall.incomplete} incomplet(s)</Badge><Badge tone="info">{summary.data.overall.na_justified} N/A justifié(s)</Badge></div></div></Card>)}
      <Card>
        <CardHeader title="Questionnaire" subtitle={d.questionnaire_label ? `${d.questionnaire_label} · ${d.question_count} question(s) applicable(s)` : 'Aucun questionnaire publié attribué'}
          action={hasRole(me, 'ADMIN', 'REVIEWER') && d.status === 'PREPARATION' && <Button size="sm" variant="secondary" icon={<Pencil className="size-4" />} onClick={() => setQOpen(true)}>Choisir</Button>} />
        <div className="flex flex-wrap gap-2 px-5 pt-4">
          <Badge tone="neutral">Questions communes</Badge>
          {d.activity_modules.map(mid => <Badge key={mid} tone="info">{allModules.data?.find(x => x.id === mid)?.label ?? 'Module'}</Badge>)}
        </div>
        <details className="group px-5 py-4"><summary className="flex w-fit items-center gap-2 text-sm font-semibold text-brand"><BookOpenCheck className="size-4" />Voir les questions ({questions.data?.length ?? 0})</summary>
          <ul className="mt-3 divide-y divide-line rounded-xl border border-line">{questions.data?.map(x => (
            <li key={x.id} className="flex gap-3 p-3 text-sm"><Badge tone="brand">{x.code}</Badge><div><div>{x.label}</div><div className="text-xs text-muted">{x.theme_label}{x.module_label ? ` · ${x.module_label}` : ''}</div></div></li>))}</ul>
        </details>
      </Card>
      {hasRole(me, 'REVIEWER') && ['IN_PROGRESS', 'SUBMITTED', 'TO_COMPLETE'].includes(d.status) ? <AcceptedLimitsCard siteId={id} canEdit /> : started && <AcceptedLimitsCard siteId={id} canEdit={false} />}
      {started && <DossierReportsCard siteId={id} />}
      {reporting && <GenerateReportModal kind="SITE" missionSiteId={id} onClose={() => setReporting(false)} />}
      {checking && <SubmissionCheckModal siteId={id} onClose={() => setChecking(false)} onOpenControl={cid => nav({ to: '/dossiers/$id/saisie', params: { id }, search: { control: cid } })} />}
      {qOpen && <QuestionnaireModal d={d} onClose={() => setQOpen(false)} />}
      {visitOpen && <VisitModal msId={id} onClose={() => setVisitOpen(false)} />}
    </div>
  )
}
