import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { AlertTriangle, BadgeCheck, Download, FileText, RefreshCw, Save, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { api, type Page } from '@/lib/api'
import { fmtDate, fmtDateTime } from '@/lib/format'
import type { Report, ReportFile } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Input, Textarea, Toggle } from '../../components/ui/Field'
import { ConfirmDialog } from '../../components/ui/Modal'
import { ErrorState, PageHeader } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'
import { SharesCard } from '../portal/SharesCard'
import { PdfPreview } from './PdfPreview'
import { ReportStatusBadge } from './ReportStatusBadge'

type Field = { key: string; label: string; hint?: string; manager?: boolean }
const SITE_FIELDS: Field[] = [
  { key: 'summary', label: 'Synthèse pour l’assureur', hint: 'Message clé en quelques lignes.' }, { key: 'activity', label: 'Activité' }, { key: 'exposures', label: 'Expositions', hint: 'Incendie, électricité, naturelles, environnement…' },
  { key: 'claims', label: 'Sinistralité', hint: 'Événements, causes, suites.' }, { key: 'fallback_solutions', label: 'Solutions de repli' }, { key: 'engineer_opinion', label: 'Avis de l’ingénieur' },
  { key: 'reviewer_opinion', label: 'Avis du relecteur', manager: true }, { key: 'conclusion', label: 'Conclusion', manager: true },
]
const GROUP_FIELDS: Field[] = [{ key: 'summary', label: 'Synthèse du groupe' }, { key: 'reviewer_opinion', label: 'Avis du responsable de mission', manager: true }, { key: 'conclusion', label: 'Conclusion', manager: true }]
const size = (n: number) => n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`
const FORMAT_LABEL: Record<ReportFile['format'], string> = { DOCX: 'Word', PDF: 'PDF', DOCX_RETURNED: 'Word modifié déposé' }

export function ReportDetailPage({ id }: { id: string }) {
  const toast = useToast()
  const qc = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const q = useQuery({ queryKey: ['report', id], queryFn: () => api.get<Report>(`/reporting/reports/${id}/`) })
  const r = q.data
  const editions = useQuery({ queryKey: ['reports', 'editions', r?.mission_site, r?.mission], enabled: !!r, queryFn: async () => (await api.get<Page<Report>>('/reporting/reports/', r!.mission_site ? { mission_site: r!.mission_site, page_size: 50 } : { mission: r!.mission, kind: 'GROUP', page_size: 50 })).results })
  const [text, setText] = useState<Record<string, string> | null>(null)
  const [cutoff, setCutoff] = useState<string | null>(null)
  const [opts, setOpts] = useState<Report['options'] | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [note, setNote] = useState('')
  const refresh = () => ['report', 'reports', 'dossier', 'mission-sites', 'missions'].forEach(k => qc.invalidateQueries({ queryKey: [k] }))
  const save = useMutation({
    mutationFn: () => api.patch<Report>(`/reporting/reports/${id}/`, { ...(text ? { editorial: { ...r!.editorial, ...text } } : {}), ...(cutoff ? { cutoff_date: cutoff } : {}), ...(opts ? { options: opts } : {}) }),
    onSuccess: () => { toast.success('Brouillon enregistré.'); setText(null); setCutoff(null); setOpts(null); refresh() }, onError: e => toast.error(e),
  })
  const regen = useMutation({ mutationFn: () => api.post(`/reporting/reports/${id}/refresh/`), onSuccess: () => { toast.success('Données relues depuis le dossier.'); refresh() }, onError: e => toast.error(e) })
  const publish = useMutation({ mutationFn: () => api.post<Report>(`/reporting/reports/${id}/publish/`), onSuccess: x => { toast.success(`Rapport publié : édition ${x.version_no}.`); setConfirm(false); refresh() }, onError: e => { toast.error(e); setConfirm(false) } })
  const deposit = useMutation({
    mutationFn: (f: File) => { const fd = new FormData(); fd.append('file', f); fd.append('note', note); return api.post(`/reporting/reports/${id}/deposit/`, fd) },
    onSuccess: () => { toast.success('Word modifié déposé et tracé.'); setNote(''); refresh() }, onError: e => toast.error(e),
  })
  const download = (fmt: 'docx' | 'pdf' | 'docx_returned') => api.download(`/reporting/reports/${id}/download/`, { fmt }, `${r!.mission_reference}-${r!.kind === 'GROUP' ? 'groupe' : r!.site_name}${r!.version_no ? `-ed${r!.version_no}` : '-brouillon'}.${fmt === 'pdf' ? 'pdf' : 'docx'}`).catch(e => toast.error(e))

  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  if (!r) return <p className="text-sm text-muted">Chargement…</p>
  const fields = r.kind === 'GROUP' ? GROUP_FIELDS : SITE_FIELDS
  const val = (k: string) => text?.[k] ?? r.editorial[k] ?? ''
  const dirty = !!(text || cutoff || opts)
  const sm = r.summary
  const returned = r.files.filter(f => f.format === 'DOCX_RETURNED')

  return (
    <div className="space-y-4">
      <PageHeader icon={<FileText className="size-5" />} title={r.kind === 'GROUP' ? 'Synthèse multi-sites' : `Rapport — ${r.site_name}`}
        subtitle={`${r.mission_reference} · date d’arrêté ${fmtDate(r.cutoff_date)}${r.template_name ? ` · modèle « ${r.template_name} »` : ''}`}
        actions={r.can_publish ? <Button icon={<BadgeCheck className="size-4" />} onClick={() => setConfirm(true)} disabled={dirty}>Publier</Button> : undefined} />
      <div className="flex flex-wrap items-center gap-2">
        <ReportStatusBadge status={r.status} />{r.version_no ? <Badge tone="brand">Édition {r.version_no}</Badge> : null}{r.is_partial && <Badge tone="warn">Synthèse partielle</Badge>}
        {r.status === 'DRAFT' && <Badge tone="neutral">Filigrane « BROUILLON » sur les exports</Badge>}
        <Link to={r.kind === 'GROUP' ? '/missions/$id' : '/dossiers/$id'} params={{ id: r.kind === 'GROUP' ? r.mission : r.mission_site! }} className="text-xs font-semibold text-brand hover:underline">Ouvrir {r.kind === 'GROUP' ? 'la mission' : 'le dossier'}</Link>
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div className="order-2 space-y-4 xl:order-1">
      {r.can_publish === false && r.status === 'DRAFT' && r.is_manager && <p className="rounded-xl bg-warn-soft px-4 py-2.5 text-sm text-warn">Vous n’avez pas l’habilitation de signature d’avis technique : vous ne pouvez pas publier ce rapport.</p>}

      {r.kind === 'GROUP' && (
        <Card><CardHeader title="Périmètre du rapport" subtitle={sm.note} />
          <ul className="divide-y divide-line">{r.report_sites.map(s => <li key={s.mission_site} className="flex flex-wrap items-center gap-2 px-5 py-3 text-sm"><span className="font-semibold">{s.site_name}</span>
            {s.state === 'INCLUDED' ? <Badge tone="ok" dot>Inclus · édition {s.retained_version}</Badge> : <Badge tone="warn">En attente</Badge>}</li>)}</ul></Card>
      )}

      {sm.incomplete && sm.incomplete.length > 0 && (
        <div role="alert" className="space-y-1 rounded-xl bg-warn-soft p-4 text-sm text-warn"><div className="flex items-center gap-2 font-semibold"><AlertTriangle className="size-4" />Points incomplets signalés dans le rapport</div>
          <ul className="list-inside list-disc">{sm.incomplete.map(x => <li key={x}>{x}</li>)}</ul></div>
      )}
      {r.kind === 'SITE' && <div className="flex flex-wrap gap-2 text-xs text-muted"><Badge>{sm.photos ?? 0} photo(s) en annexe</Badge>{!!sm.restricted_excluded && <Badge tone="warn">{sm.restricted_excluded} pièce(s) restreinte(s) exclue(s) des exports</Badge>}</div>}

      {r.status === 'DRAFT' ? (
        <Card>
          <CardHeader title="Contenu éditorial" subtitle="Textes de l’ingénieur et du relecteur, intégrés au rapport. Les chiffres, constats, photos et graphiques viennent du dossier."
            action={<div className="flex gap-2">{r.can_edit && <Button size="sm" variant="secondary" icon={<RefreshCw className="size-4" />} loading={regen.isPending} onClick={() => regen.mutate()}>Relire le dossier</Button>}{r.can_edit && <Button size="sm" icon={<Save className="size-4" />} disabled={!dirty} loading={save.isPending} onClick={() => save.mutate()}>Enregistrer</Button>}</div>} />
          <div className="space-y-4 p-5">
            {fields.filter(f => !f.manager || r.is_manager).map(f => <Textarea key={f.key} label={f.label} hint={f.hint} disabled={!r.can_edit} value={val(f.key)} onChange={e => setText(t => ({ ...(t ?? {}), [f.key]: e.target.value }))} rows={3} />)}
            {!r.is_manager && r.kind === 'SITE' && <p className="text-xs text-muted">L’avis du relecteur et la conclusion sont rédigés par le responsable de la mission.</p>}
            <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
              <Input label="Date d’arrêté" type="date" disabled={!r.can_edit} value={cutoff ?? r.cutoff_date} onChange={e => setCutoff(e.target.value)} hint="Modifier la date relit le dossier." />
              <div className="space-y-2"><Toggle checked={(opts ?? r.options).photos ?? true} onChange={v => setOpts({ ...(opts ?? r.options), photos: v })} label="Annexe photographique" />
                <Toggle checked={(opts ?? r.options).controls ?? true} onChange={v => setOpts({ ...(opts ?? r.options), controls: v })} label="Tableau des contrôles" /><Toggle checked={(opts ?? r.options).charts ?? true} onChange={v => setOpts({ ...(opts ?? r.options), charts: v })} label="Graphiques" /></div>
            </div>
            {dirty && <p className="text-xs text-warn">Enregistrez vos modifications avant de publier.</p>}
          </div>
        </Card>
      ) : (
        <Card><CardHeader title="Rapport publié" subtitle={`Édition ${r.version_no} · publié le ${fmtDateTime(r.published_at)} · validé par ${r.validator_name ?? '—'} · établi par ${r.author_name ?? '—'}`} />
          <p className="px-5 py-3 text-sm text-muted">Les données et fichiers sont figés : la mise à jour ultérieure d’une action, d’un prix ou d’un scénario ne modifie pas ce rapport. Pour refléter ces changements, générez une nouvelle édition.</p>
          <ul className="divide-y divide-line">{r.files.map(f => (
            <li key={f.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm"><Badge tone={f.format === 'DOCX_RETURNED' ? 'warn' : 'brand'}>{FORMAT_LABEL[f.format]}</Badge><span className="text-muted">{size(f.size)} · {fmtDateTime(f.created_at)}{f.author_name ? ` · ${f.author_name}` : ''}</span>
              <code className="hidden text-[11px] text-subtle md:inline" title="Empreinte SHA-256">{f.sha256.slice(0, 16)}…</code>{f.note && <span className="text-xs text-muted">« {f.note} »</span>}
              <Button size="sm" variant="secondary" className="ml-auto" icon={<Download className="size-4" />} onClick={() => download(f.format === 'PDF' ? 'pdf' : f.format === 'DOCX' ? 'docx' : 'docx_returned')}>Télécharger</Button></li>))}</ul>
          {r.is_manager && r.status === 'PUBLISHED' && (
            <div className="space-y-3 border-t border-line p-5"><div className="text-[13px] font-semibold">Déposer un Word modifié à la main</div>
              <p className="text-xs text-muted">Une modification manuelle après l’export n’est tracée que si vous déposez ici le fichier remis. L’original publié n’est jamais remplacé.</p>
              <div className="flex flex-wrap items-end gap-3"><div className="min-w-[220px] flex-1"><Input label="Note" value={note} onChange={e => setNote(e.target.value)} placeholder="Ex. Mise en forme finale avant envoi au client" /></div>
                <input ref={fileRef} type="file" accept=".docx" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) deposit.mutate(f); e.target.value = '' }} />
                <Button variant="secondary" icon={<Upload className="size-4" />} loading={deposit.isPending} onClick={() => fileRef.current?.click()}>Déposer le fichier</Button></div>
              {returned.length > 0 && <p className="text-xs text-muted">{returned.length} fichier(s) déposé(s).</p>}</div>)}
        </Card>
      )}

      </div>
      <div className="order-1 xl:sticky xl:top-20 xl:order-2">
        <PdfPreview reportId={id} draft={r.status === 'DRAFT'} revision={`${r.status}|${r.published_at}|${r.cutoff_date}|${JSON.stringify(r.editorial)}|${JSON.stringify(r.options)}|${r.summary.summary?.documented}|${(r.summary as { built_at?: string }).built_at}`}
          onDownloadPdf={() => download('pdf')} onDownloadDocx={() => download('docx')} />
      </div>
      </div>
      {r.status === 'PUBLISHED' && r.is_manager && <SharesCard reportId={id} />}
      <Card><CardHeader title="Éditions" subtitle="Chaque publication reçoit un numéro de version ; les éditions précédentes restent consultables." />
        <ul className="divide-y divide-line">{editions.data?.map(e => (
          <li key={e.id}><Link to="/rapports/$id" params={{ id: e.id }} className={`flex flex-wrap items-center gap-2 px-5 py-3 text-sm hover:bg-surface-2 ${e.id === id ? 'bg-brand-soft/40' : ''}`}>
            <span className="font-semibold">{e.version_no ? `Édition ${e.version_no}` : 'Brouillon'}</span><ReportStatusBadge status={e.status} /><span className="text-muted">{fmtDate(e.cutoff_date)}</span>{e.is_partial && <Badge tone="warn">Partielle</Badge>}</Link></li>))}</ul></Card>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title="Publier ce rapport ?" confirmLabel="Publier" loading={publish.isPending} onConfirm={() => publish.mutate()}
        message={<>Le rapport sera figé en <b>édition {(editions.data?.filter(e => e.version_no).length ?? 0) + 1}</b> avec ses fichiers Word et PDF (cachets selon vos droits).{r.kind === 'SITE' ? ' Le dossier passera à « Publié ».' : r.is_partial ? ' La synthèse sera publiée comme PARTIELLE : les sites en attente sont nommés.' : ''}</>} />
    </div>
  )
}
