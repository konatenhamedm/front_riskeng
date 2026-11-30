import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Download, FileSpreadsheet, ListChecks, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { api, type Page } from '@/lib/api'
import { fmtDateTime } from '@/lib/format'
import type { ImportError, ImportJob } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader, KpiCard } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { Select } from '../../components/ui/Field'
import { PageHeader } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'

const KINDS = { CATALOGUE: 'Catalogue de contrôles (feuille « Checklist »)', SITES: 'Établissements (feuille « Sites »)' } as const

export function ImportPage() {
  const toast = useToast()
  const qc = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [kind, setKind] = useState<keyof typeof KINDS>('CATALOGUE')
  const [job, setJob] = useState<ImportJob | null>(null)
  const history = useQuery({ queryKey: ['import-jobs'], queryFn: () => api.get<Page<ImportJob>>('/imports/jobs/', { page_size: 10 }) })

  const preview = useMutation({
    mutationFn: (file: File) => { const fd = new FormData(); fd.append('file', file); fd.append('kind', kind); return api.post<ImportJob>('/imports/jobs/', fd) },
    onSuccess: j => { setJob(j); qc.invalidateQueries({ queryKey: ['import-jobs'] }) }, onError: e => toast.error(e),
  })
  const apply = useMutation({
    mutationFn: (skip: boolean) => api.post<ImportJob>(`/imports/jobs/${job!.id}/apply/`, { skip_errors: skip }),
    onSuccess: j => { setJob(j); toast.success(`Import appliqué : ${j.stats.created ?? 0} créé(s), ${j.stats.updated ?? 0} mis à jour.`); qc.invalidateQueries({ queryKey: ['import-jobs'] }); ['versions', 'questions', 'themes', 'modules', 'sites'].forEach(k => qc.invalidateQueries({ queryKey: [k] })) },
    onError: e => toast.error(e),
  })

  const st = job?.stats
  const cols: Column<ImportError>[] = [
    { key: 'l', header: 'Niveau', cell: e => <Badge tone={e.level === 'error' ? 'bad' : 'warn'} dot>{e.level === 'error' ? 'Erreur' : 'Avertissement'}</Badge> },
    { key: 's', header: 'Feuille', cell: e => e.sheet },
    { key: 'r', header: 'Ligne', cell: e => e.row ?? '—' },
    { key: 'f', header: 'Champ', cell: e => e.field ? <code className="text-xs">{e.field}</code> : '—' },
    { key: 'm', header: 'Message', cell: e => e.message },
  ]
  const histCols: Column<ImportJob>[] = [
    { key: 'd', header: 'Date', cell: j => <span className="text-xs text-muted">{fmtDateTime(j.created_at)}</span> },
    { key: 'f', header: 'Fichier', cell: j => <span className="font-medium">{j.filename}</span> },
    { key: 'k', header: 'Type', className: 'hidden md:table-cell', cell: j => j.kind_label },
    { key: 's', header: 'État', cell: j => <Badge tone={j.status === 'APPLIED' ? 'ok' : 'neutral'} dot>{j.status === 'APPLIED' ? 'Appliqué' : j.status === 'FAILED' ? 'Échec' : 'Aperçu'}</Badge> },
  ]

  return (
    <div className="space-y-4">
      <PageHeader icon={<FileSpreadsheet className="size-5" />} title="Import du classeur" subtitle="Aperçu avant import : les erreurs sont localisées par feuille, ligne et champ. Une relance ne crée jamais de doublon." />
      <Card>
        <CardHeader title="1. Choisir le fichier" subtitle="Classeur Excel .xlsx conforme au modèle RISE’ING (téléchargeable ci-dessous). Les lignes vierges préallouées restent des emplacements vides." />
        <div className="flex flex-wrap items-end gap-3 p-5">
          <div className="w-full max-w-md"><Select label="Type d’import" value={kind} onChange={e => { setKind(e.target.value as keyof typeof KINDS); setJob(null) }}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
          <input ref={fileRef} type="file" accept=".xlsx" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) preview.mutate(f); e.target.value = '' }} />
          <Button variant="secondary" icon={<Download className="size-4" />} onClick={() => api.download('/imports/template/', { kind: kind === 'SITES' ? 'SITES' : 'CATALOGUE' }, 'RISEING_Modele_Classeur.xlsx').catch(e => toast.error(e))}>Télécharger le modèle</Button>
          <Button icon={<Upload className="size-4" />} loading={preview.isPending} onClick={() => fileRef.current?.click()}>Choisir un classeur…</Button>
        </div>
      </Card>

      {job && st && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <KpiCard label="À créer" value={job.status === 'APPLIED' ? st.created ?? 0 : st.to_create ?? 0} icon={<ListChecks className="size-5" />} tone="ok" />
            <KpiCard label="À mettre à jour" value={job.status === 'APPLIED' ? st.updated ?? 0 : st.to_update ?? 0} icon={<ListChecks className="size-5" />} tone="info" />
            <KpiCard label="Inchangées" value={st.unchanged ?? 0} icon={<ListChecks className="size-5" />} tone="brand" />
            <KpiCard label="Lignes vierges ignorées" value={st.blank_ignored ?? 0} icon={<ListChecks className="size-5" />} tone="pending" />
            <KpiCard label="Erreurs bloquantes" value={st.errors ?? 0} icon={<ListChecks className="size-5" />} tone={st.errors ? 'bad' : 'ok'} />
          </div>
          <Card>
            <CardHeader title="2. Aperçu" subtitle={`${job.filename} · feuille « ${st.sheet} » · ${st.rows_read} ligne(s) lue(s)`}
              action={job.status === 'PREVIEW' ? <div className="flex flex-wrap gap-2">
                {!!st.errors && <Button variant="secondary" loading={apply.isPending} onClick={() => apply.mutate(true)}>Importer les lignes valides</Button>}
                <Button icon={<CheckCircle2 className="size-4" />} loading={apply.isPending} disabled={!!st.errors} onClick={() => apply.mutate(false)}>Appliquer l’import</Button>
              </div> : <Badge tone="ok" dot>Appliqué</Badge>} />
            <DataTable columns={cols} rows={job.errors} rowKey={e => `${e.row}-${e.field}-${e.message}`} empty="Aucune erreur ni avertissement." />
            {job.error_total > job.errors.length && <p className="px-5 py-3 text-xs text-muted">{job.error_total - job.errors.length} entrée(s) supplémentaire(s) non affichée(s).</p>}
          </Card>
        </>
      )}
      <Card><CardHeader title="Historique" /><DataTable columns={histCols} rows={history.data?.results} rowKey={j => j.id} loading={history.isLoading} empty="Aucun import." /></Card>
    </div>
  )
}
