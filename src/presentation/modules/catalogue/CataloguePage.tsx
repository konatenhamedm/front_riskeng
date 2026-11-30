import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpenCheck, Copy, Download, Plus, Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { hasRole, useUser } from '@/lib/auth'
import { fmtDate, VERSION_STATUS } from '@/lib/format'
import { useModules, useThemes, useVersions } from '@/lib/queries'
import { MODE_LABEL, type Question, type QuestionnaireVersion, type VerificationMode } from '@/lib/types'
import { ActionButtons } from '@/components/ui/page-components'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { Input, Select, Textarea, Toggle } from '../../components/ui/Field'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { ErrorState, FilterBar, PageHeader } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'

const MODES = Object.keys(MODE_LABEL) as VerificationMode[]

function QuestionModal({ version, question, onClose }: { version: QuestionnaireVersion; question: Question | null; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const themes = useThemes()
  const modules = useModules()
  const [f, setF] = useState({ code: question?.code ?? '', theme: question?.theme ?? '', module: question?.module ?? '', label: question?.label ?? '', guidance: question?.guidance ?? '',
    expected_checks: question?.expected_checks ?? '', allowed_modes: question?.allowed_modes ?? ([] as VerificationMode[]), is_required: question?.is_required ?? true })
  const m = useMutation({
    mutationFn: () => { const body = { ...f, module: f.module || null, version: version.id }; return question ? api.patch(`/catalogue/questions/${question.id}/`, body) : api.post('/catalogue/questions/', body) },
    onSuccess: () => { toast.success('Question enregistrée.'); qc.invalidateQueries({ queryKey: ['questions'] }); qc.invalidateQueries({ queryKey: ['versions'] }); onClose() },
    onError: e => toast.error(e),
  })
  const toggleMode = (k: VerificationMode) => setF(v => ({ ...v, allowed_modes: v.allowed_modes.includes(k) ? v.allowed_modes.filter(x => x !== k) : [...v.allowed_modes, k] }))
  return (
    <Modal open onClose={onClose} size="lg" title={question ? `Modifier ${question.code}` : 'Nouvelle question'} description={`${version.name} · version ${version.version_no} (brouillon)`}
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!f.code || !f.theme || !f.label} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Input label="Code" required value={f.code} onChange={e => setF({ ...f, code: e.target.value })} />
          <Select label="Thème" value={f.theme} onChange={e => setF({ ...f, theme: e.target.value })}><option value="">— Choisir —</option>{themes.data?.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</Select>
          <Select label="Module d’activité" value={f.module} onChange={e => setF({ ...f, module: e.target.value })}><option value="">Question commune</option>{modules.data?.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</Select>
        </div>
        <Textarea label="Libellé de la question" required value={f.label} onChange={e => setF({ ...f, label: e.target.value })} />
        <Textarea label="Consigne" value={f.guidance} onChange={e => setF({ ...f, guidance: e.target.value })} />
        <Textarea label="Vérifications attendues" value={f.expected_checks} onChange={e => setF({ ...f, expected_checks: e.target.value })} />
        <div>
          <div className="mb-1.5 text-[13px] font-medium">Modes de vérification admis</div>
          <div className="flex flex-wrap gap-2">{MODES.map(k => <button key={k} type="button" aria-pressed={f.allowed_modes.includes(k)} onClick={() => toggleMode(k)}
            className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${f.allowed_modes.includes(k) ? 'border-brand bg-brand-soft text-brand' : 'border-line text-muted hover:bg-surface-2'}`}>{MODE_LABEL[k]}</button>)}</div>
        </div>
        <Toggle checked={f.is_required} onChange={v => setF({ ...f, is_required: v })} label="Question obligatoire" />
      </div>
    </Modal>
  )
}

function SimpleModal({ kind, onClose }: { kind: 'themes' | 'modules'; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [f, setF] = useState({ code: '', label: '', order: 0 })
  const m = useMutation({
    mutationFn: () => api.post(`/catalogue/${kind}/`, kind === 'themes' ? f : { code: f.code, label: f.label }),
    onSuccess: () => { toast.success('Enregistré.'); qc.invalidateQueries({ queryKey: [kind] }); onClose() }, onError: e => toast.error(e),
  })
  return (
    <Modal open onClose={onClose} title={kind === 'themes' ? 'Nouveau thème' : 'Nouveau module d’activité'} footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!f.code || !f.label} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <Input label="Code" required value={f.code} onChange={e => setF({ ...f, code: e.target.value.toUpperCase() })} />
        <Input label="Libellé" required value={f.label} onChange={e => setF({ ...f, label: e.target.value })} />
        {kind === 'themes' && <Input label="Ordre d’affichage" type="number" min={0} value={f.order} onChange={e => setF({ ...f, order: Number(e.target.value) })} />}
      </div>
    </Modal>
  )
}

export function CataloguePage() {
  const me = useUser()
  const isAdmin = hasRole(me, 'ADMIN')
  const toast = useToast()
  const qc = useQueryClient()
  const versions = useVersions()
  const themes = useThemes()
  const modules = useModules()
  const [versionId, setVersionId] = useState('')
  const [search, setSearch] = useState('')
  const [themeF, setThemeF] = useState('')
  const [moduleF, setModuleF] = useState('')
  const [editing, setEditing] = useState<Question | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Question | null>(null)
  const [simple, setSimple] = useState<'themes' | 'modules' | null>(null)
  const [dupName, setDupName] = useState<string | null>(null)

  useEffect(() => { if (!versionId && versions.data?.length) setVersionId((versions.data.find(v => v.status === 'PUBLISHED') ?? versions.data[0]).id) }, [versions.data, versionId])
  const version = versions.data?.find(v => v.id === versionId)
  const q = useQuery({ queryKey: ['questions', versionId, search, themeF, moduleF], enabled: !!versionId,
    queryFn: () => api.get<Question[]>('/catalogue/questions/', { version: versionId, q: search, theme: themeF, module: moduleF }) })
  const refresh = () => { qc.invalidateQueries({ queryKey: ['versions'] }); qc.invalidateQueries({ queryKey: ['questions'] }) }
  const life = useMutation({ mutationFn: (a: 'publish' | 'archive') => api.post(`/catalogue/versions/${versionId}/${a}/`), onSuccess: () => { toast.success('Version mise à jour.'); refresh() }, onError: e => toast.error(e) })
  const copy = useMutation({ mutationFn: (name: string) => api.post<QuestionnaireVersion>('/catalogue/versions/', { name, copy_from: versionId || null }),
    onSuccess: v => { toast.success(`Brouillon v${v.version_no} créé.`); setDupName(null); setVersionId(v.id); refresh() }, onError: e => toast.error(e) })
  const remove = useMutation({ mutationFn: (x: Question) => api.del(`/catalogue/questions/${x.id}/`), onSuccess: () => { toast.success('Question supprimée.'); setDeleting(null); refresh() }, onError: e => { toast.error(e); setDeleting(null) } })
  const editable = isAdmin && version?.status === 'DRAFT'

  const columns: Column<Question>[] = [
    { key: 'c', header: 'Code', cell: x => <Badge tone="brand">{x.code}</Badge> },
    { key: 'q', header: 'Question', cell: x => <div><div className="font-medium">{x.label}</div>{x.guidance && <div className="text-xs text-muted">{x.guidance}</div>}</div> },
    { key: 't', header: 'Thème', className: 'hidden md:table-cell', cell: x => x.theme_label },
    { key: 'm', header: 'Module', className: 'hidden md:table-cell', cell: x => x.module_label ? <Badge tone="info">{x.module_label}</Badge> : <span className="text-xs text-muted">Commune</span> },
    { key: 'v', header: 'Modes', className: 'hidden lg:table-cell', cell: x => <div className="flex flex-wrap gap-1">{x.allowed_modes.map(k => <Badge key={k}>{MODE_LABEL[k]}</Badge>)}</div> },
    ...(editable ? [{ key: 'x', header: 'Actions', align: 'right' as const, cell: (x: Question) => <ActionButtons onEdit={() => setEditing(x)} onDelete={() => setDeleting(x)} /> }] : []),
  ]

  return (
    <div className="space-y-4">
      <PageHeader icon={<BookOpenCheck className="size-5" />} title="Catalogue de contrôles" subtitle="Questions communes et modules par activité. Une version publiée est figée ; les dossiers gardent la version choisie à leur création."
        actions={<div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={<Download className="size-4" />} onClick={() => api.download('/imports/template/', { kind: 'ALL' }, 'RISEING_Modele_Classeur.xlsx').catch(e => toast.error(e))}>Modèle de classeur</Button>
          {isAdmin && <>
          <Button variant="secondary" icon={<Copy className="size-4" />} onClick={() => setDupName(version ? `${version.name} — nouvelle version` : 'Catalogue RISE’ING')}>Nouveau brouillon</Button>
          {version?.status === 'DRAFT' && <Button icon={<Send className="size-4" />} loading={life.isPending} onClick={() => life.mutate('publish')}>Publier</Button>}
          {version?.status === 'PUBLISHED' && <Button variant="secondary" loading={life.isPending} onClick={() => life.mutate('archive')}>Archiver</Button>}
          </>}
        </div>} />
      {(versions.error || q.error) && <ErrorState error={versions.error ?? q.error} onRetry={refresh} />}
      <Card>
        <FilterBar>
          <div className="w-72"><Select label="Version" value={versionId} onChange={e => setVersionId(e.target.value)}>{versions.data?.map(v => <option key={v.id} value={v.id}>{v.name} · v{v.version_no} · {VERSION_STATUS[v.status].label}</option>)}</Select></div>
          <div className="min-w-[200px] flex-1"><Input label="Recherche" placeholder="Code ou libellé…" value={search} onChange={e => setSearch(e.target.value)} /></div>
          <div className="w-48"><Select label="Thème" value={themeF} onChange={e => setThemeF(e.target.value)}><option value="">Tous</option>{themes.data?.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</Select></div>
          <div className="w-48"><Select label="Module" value={moduleF} onChange={e => setModuleF(e.target.value)}><option value="">Tous</option>{modules.data?.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</Select></div>
        </FilterBar>
        {version && <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3 text-sm">
          <div className="flex items-center gap-2"><Badge tone={VERSION_STATUS[version.status].tone} dot>{VERSION_STATUS[version.status].label}</Badge><span className="text-muted">{version.question_count} question(s){version.published_at && ` · publiée le ${fmtDate(version.published_at)}`}</span></div>
          {editable && <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>Ajouter une question</Button>}
        </div>}
        <DataTable columns={columns} rows={q.data} rowKey={x => x.id} loading={q.isLoading || versions.isLoading} empty={versions.data?.length ? 'Aucune question.' : 'Aucune version. Créez un brouillon ou importez le classeur.'} />
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="Thèmes" action={isAdmin && <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => setSimple('themes')}>Ajouter</Button>} />
          <div className="flex flex-wrap gap-2 p-5">{themes.data?.length ? themes.data.map(t => <Badge key={t.id} tone="brand">{t.code} · {t.label}</Badge>) : <span className="text-sm text-muted">Aucun thème.</span>}</div></Card>
        <Card><CardHeader title="Modules d’activité" action={isAdmin && <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => setSimple('modules')}>Ajouter</Button>} />
          <div className="flex flex-wrap gap-2 p-5">{modules.data?.length ? modules.data.map(t => <Badge key={t.id} tone="info">{t.label}</Badge>) : <span className="text-sm text-muted">Aucun module.</span>}</div></Card>
      </div>
      {editing && version && <QuestionModal key={editing === 'new' ? 'new' : editing.id} version={version} question={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {simple && <SimpleModal kind={simple} onClose={() => setSimple(null)} />}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} danger title="Supprimer cette question ?" confirmLabel="Supprimer" loading={remove.isPending} message={<>{deleting?.code} sera retirée de ce brouillon.</>} onConfirm={() => deleting && remove.mutate(deleting)} />
      {dupName !== null && (
        <Modal open onClose={() => setDupName(null)} title="Nouveau brouillon" description={version ? `Copie des ${version.question_count} questions de « ${version.name} » v${version.version_no}.` : 'Version vide.'}
          footer={<><Button variant="secondary" onClick={() => setDupName(null)}>Annuler</Button><Button loading={copy.isPending} disabled={!dupName.trim()} onClick={() => copy.mutate(dupName)}>Créer</Button></>}>
          <Input label="Nom de la version" value={dupName} onChange={e => setDupName(e.target.value)} />
        </Modal>
      )}
    </div>
  )
}
