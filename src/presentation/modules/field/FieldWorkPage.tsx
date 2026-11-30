import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { ClipboardCheck, Paperclip, Search, Send } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { fieldQueries } from '@/lib/fieldQueries'
import { api } from '@/lib/api'
import { useUser } from '@/lib/auth'
import { onConflict, onControlSaved, onEvidenceUploaded, onFailed, type Conflict } from '@/lib/fieldSync'
import { COMPLETENESS, RATING } from '@/lib/format'
import type { Control, Evidence, MissionSite, SummaryResponse, Zone } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Modal } from '../../components/ui/Modal'
import { ErrorState, PageHeader } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'
import { ControlModal } from './ControlModal'
import { SubmissionCheckModal } from './SubmissionCheckModal'
import { OfflineButton } from './OfflineButton'
import { SyncBadge } from './SyncBadge'
import { queuePatch } from '@/lib/fieldSync'

const OPEN_STATES = ['PENDING', 'INCOMPLETE', 'NA_ANOMALY']
const FIELD_LABEL: Record<string, string> = { rating: 'Appréciation', finding: 'Constat', na_reason: 'Motif N/A', priority: 'Priorité', verification_mode: 'Mode', zone: 'Zone', asset_ref: 'Actif', assessed_on: 'Date' }

function ConflictModal({ conflict, onDone }: { conflict: Conflict; onDone: () => void }) {
  const qc = useQueryClient()
  const { current, mine } = conflict
  const keep = () => { qc.setQueryData<Control[]>(['controls', current.mission_site], l => l?.map(c => c.id === current.id ? current : c)); onDone() }
  const overwrite = () => { queuePatch(current, mine); onDone() }
  const show = (v: unknown) => (v === '' || v == null ? '—' : String(v))
  return (
    <Modal open onClose={keep} title="Modification concurrente" description="Ce contrôle a été modifié ailleurs (autre appareil ou autre personne) pendant votre saisie. Choisissez la version à conserver."
      footer={<><Button variant="secondary" onClick={keep}>Garder la version du serveur</Button><Button onClick={overwrite}>Écraser avec la mienne</Button></>}>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-sm"><thead className="bg-surface-2 text-xs uppercase text-muted"><tr><th className="px-3 py-2 text-left">Champ</th><th className="px-3 py-2 text-left">Ma saisie</th><th className="px-3 py-2 text-left">Serveur</th></tr></thead>
          <tbody>{Object.keys(mine).map(k => (
            <tr key={k} className="border-t border-line"><td className="px-3 py-2 font-medium">{FIELD_LABEL[k] ?? k}</td><td className="px-3 py-2">{show(mine[k])}</td><td className="px-3 py-2 text-muted">{show((current as unknown as Record<string, unknown>)[k])}</td></tr>))}</tbody></table>
      </div>
    </Modal>
  )
}

export function FieldWorkPage({ id, openControl }: { id: string; openControl?: string }) {
  const me = useUser()
  const toast = useToast()
  const qc = useQueryClient()
  const nav = useNavigate()
  const [theme, setTheme] = useState('')
  const [onlyOpen, setOnlyOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState<string | null>(openControl ?? null)
  const [conflict, setConflict] = useState<Conflict | null>(null)
  const [checking, setChecking] = useState(false)

  const fq = fieldQueries(id)
  const dossier = useQuery(fq.dossier)
  const controls = useQuery(fq.controls)
  const summary = useQuery(fq.summary)
  const evidences = useQuery(fq.evidences)
  const zones = useQuery(fq.zones)

  useEffect(() => {
    const off = [
      onControlSaved(c => { qc.setQueryData<Control[]>(['controls', c.mission_site], l => l?.map(x => x.id === c.id ? c : x)); qc.invalidateQueries({ queryKey: ['summary', c.mission_site] }) }),
      onEvidenceUploaded((_e, siteId) => { toast.success('Pièce enregistrée.'); ['evidence', 'controls', 'summary'].forEach(k => qc.invalidateQueries({ queryKey: [k, siteId] })) }),
      onConflict(c => setConflict(c)),
      onFailed(m => toast.error(new Error(m))),
    ]
    return () => off.forEach(f => f())
  }, [qc, toast])

  const d = dossier.data
  const canEdit = !!d && !!me && ['IN_PROGRESS', 'TO_COMPLETE'].includes(d.status) && (d.engineer === me.id || me.role === 'REVIEWER')
  const list = useMemo(() => (controls.data ?? []).filter(c =>
    (!theme || c.theme === theme) && (!onlyOpen || OPEN_STATES.includes(c.completeness.status))
    && (!search || `${c.code} ${c.question_label}`.toLowerCase().includes(search.toLowerCase()))), [controls.data, theme, onlyOpen, search])
  const opened = controls.data?.find(c => c.id === openId)
  const s = summary.data?.overall
  const pct = s && s.applicable ? Math.round((s.documented / s.applicable) * 100) : 0

  if (dossier.error && !dossier.data) return <ErrorState error={dossier.error} onRetry={() => dossier.refetch()} />
  if (!d) return <p className="text-sm text-muted">Chargement…</p>
  if (d.status === 'PREPARATION') return (
    <div className="space-y-3"><PageHeader icon={<ClipboardCheck className="size-5" />} title={d.site.name} subtitle="La visite n’a pas encore démarré." />
      <Link to="/dossiers/$id" params={{ id }} className="font-semibold text-brand underline">Retour au dossier</Link></div>)

  return (
    <div className="space-y-4">
      <PageHeader icon={<ClipboardCheck className="size-5" />} title={`Saisie — ${d.site.name}`} subtitle={`${d.mission_reference} · ${d.questionnaire_label ?? ''}${canEdit ? '' : ' · lecture seule'}`}
        actions={<div className="flex flex-wrap items-center gap-2"><SyncBadge /><OfflineButton siteId={id} />
          {d.allowed_transitions.includes('SUBMITTED') && <Button icon={<Send className="size-4" />} onClick={() => setChecking(true)}>Soumettre</Button>}
          <Link to="/dossiers/$id" params={{ id }} className="text-xs font-semibold text-brand hover:underline">Dossier</Link></div>} />

      <Card className="p-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div><div className="text-xs font-bold uppercase tracking-wider text-muted">Contrôles documentés</div>
            <div className="text-2xl font-bold">{s?.documented ?? '—'}<span className="text-base font-semibold text-muted"> / {s?.applicable ?? '—'}</span> <span className="text-sm font-semibold text-brand">{s?.applicable ? `${pct} %` : ''}</span></div></div>
          {s && <div className="flex flex-wrap gap-1.5 text-xs"><Badge>{s.pending} non vérifié(s)</Badge><Badge tone="warn">{s.incomplete} incomplet(s)</Badge><Badge tone="info">{s.na_justified} N/A justifié(s)</Badge>{s.na_anomaly > 0 && <Badge tone="bad">{s.na_anomaly} anomalie(s)</Badge>}</div>}
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Avancement de la documentation"><div className="h-full rounded-full bg-ok transition-all" style={{ width: `${pct}%` }} /></div>
      </Card>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        <button onClick={() => setTheme('')} aria-pressed={!theme} className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-bold ${!theme ? 'border-brand bg-brand text-brand-fg' : 'border-line bg-surface text-muted'}`}>Tous · {summary.data?.overall.total ?? 0}</button>
        {summary.data?.themes.map(t => (
          <button key={t.theme} onClick={() => setTheme(t.theme)} aria-pressed={theme === t.theme} className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-bold ${theme === t.theme ? 'border-brand bg-brand text-brand-fg' : 'border-line bg-surface text-muted'}`}>{t.label} · {t.documented}/{t.applicable}</button>))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher un code ou une question…" aria-label="Rechercher"
          className="w-full rounded-xl border border-line bg-surface py-2.5 pl-9 pr-3 text-sm focus:border-brand focus:outline-none" /></div>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-4 accent-[var(--brand)]" checked={onlyOpen} onChange={e => setOnlyOpen(e.target.checked)} />Questions en attente</label>
      </div>

      {controls.error && !controls.data && <ErrorState error={controls.error} onRetry={() => controls.refetch()} />}
      {controls.isLoading && <p className="text-sm text-muted">Chargement des contrôles…</p>}
      <ul className="space-y-2">
        {list.map(c => (
          <li key={c.id}>
            <button type="button" onClick={() => setOpenId(c.id)} className="flex w-full items-start gap-3 rounded-2xl border border-line bg-surface p-3.5 text-left shadow-card transition-colors hover:bg-surface-2 active:bg-surface-2"
              style={{ borderLeft: `4px solid ${RATING[c.rating].color}` }}>
              <Badge tone="brand">{c.code}</Badge>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold leading-snug">{c.question_label}</div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <Badge tone={RATING[c.rating].tone}>{RATING[c.rating].label}</Badge>
                  {c.completeness.status !== 'PENDING' && <Badge tone={COMPLETENESS[c.completeness.status].tone}>{COMPLETENESS[c.completeness.status].label}</Badge>}
                  {c.priority && <span className="rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: `var(--${c.priority.toLowerCase()})` }}>{c.priority}</span>}
                  {c.zone_name && <span className="text-xs text-muted">{c.zone_name}</span>}
                  {c.evidence_ids.length > 0 && <span className="inline-flex items-center gap-0.5 text-xs text-muted"><Paperclip className="size-3" />{c.evidence_ids.length}</span>}
                </div>
              </div>
            </button>
          </li>))}
        {!controls.isLoading && list.length === 0 && <li className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">Aucun contrôle ne correspond.</li>}
      </ul>

      {opened && <ControlModal key={opened.id} control={opened} controls={list.length ? list : controls.data ?? []} evidences={evidences.data ?? []} zones={zones.data ?? []} readOnly={!canEdit}
        onClose={() => { setOpenId(null); nav({ to: '/dossiers/$id/saisie', params: { id }, search: { control: undefined }, replace: true }) }} onOpen={setOpenId} />}
      {checking && <SubmissionCheckModal siteId={id} onClose={() => setChecking(false)} onOpenControl={setOpenId} />}
      {conflict && <ConflictModal conflict={conflict} onDone={() => setConflict(null)} />}
    </div>
  )
}
