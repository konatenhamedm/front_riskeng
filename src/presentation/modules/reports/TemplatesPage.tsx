import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileCog, Plus, Stamp as StampIcon, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { api } from '@/lib/api'
import { hasRole, useUser } from '@/lib/auth'
import { useUsersAll } from '@/lib/queries'
import type { ReportTemplate, Stamp } from '@/lib/types'
import { ActionButtons } from '@/components/ui/page-components'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { Input, Select, Toggle } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { ErrorState, PageHeader } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'

const SECTIONS: [string, string][] = [['summary', 'Synthèse pour l’assureur'], ['scope', 'Périmètre et limites de visite'], ['activity', 'Activité et bâtiments'], ['exposures', 'Expositions'],
  ['prevention', 'Moyens de prévention et de protection'], ['claims', 'Sinistralité'], ['dependencies', 'Dépendances et solutions de repli'], ['capitals', 'Capitaux déclarés et estimés'],
  ['scenarios', 'Hypothèses de dommages et d’interruption'], ['recommendations', 'Recommandations par priorité'], ['opinions', 'Avis de l’ingénieur et du relecteur']]

function TemplateModal({ tpl, onClose }: { tpl: ReportTemplate | null; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [f, setF] = useState({ kind: tpl?.kind ?? 'SITE', name: tpl?.name ?? '', cover_title: tpl?.cover_title ?? '', footer_text: tpl?.footer_text ?? 'RISE’ING Consulting — {reference} — {site} — édition {version} — Page {page}/{pages}',
    sections: tpl?.sections ?? SECTIONS.map(s => s[0]), is_active: tpl?.is_active ?? true, is_default: tpl?.is_default ?? false })
  const m = useMutation({
    mutationFn: () => tpl ? api.patch<ReportTemplate>(`/reporting/templates/${tpl.id}/`, f) : api.post<ReportTemplate>('/reporting/templates/', f),
    onSuccess: () => { toast.success('Modèle enregistré.'); qc.invalidateQueries({ queryKey: ['report-templates'] }); onClose() }, onError: e => toast.error(e),
  })
  const base = useMutation({
    mutationFn: (file: File | null) => { if (!file) return api.del(`/reporting/templates/${tpl!.id}/base-docx/`); const fd = new FormData(); fd.append('file', file); return api.post(`/reporting/templates/${tpl!.id}/base-docx/`, fd) },
    onSuccess: () => { toast.success('Modèle Word mis à jour.'); qc.invalidateQueries({ queryKey: ['report-templates'] }); onClose() }, onError: e => toast.error(e),
  })
  const toggle = (k: string) => setF(x => ({ ...x, sections: x.sections.includes(k) ? x.sections.filter(s => s !== k) : SECTIONS.map(s => s[0]).filter(s => s === k || x.sections.includes(s)) }))
  return (
    <Modal open onClose={onClose} size="lg" title={tpl ? `Modifier « ${tpl.name} »` : 'Nouveau modèle de rapport'} description="Sections retenues, titre de couverture et pied de page paramétrable. Le Word du cabinet (styles, en-tête, logo) peut servir de base."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!f.name.trim()} onClick={() => m.mutate()}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3"><div className="sm:col-span-2"><Input label="Nom du modèle" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
          <Select label="Type" value={f.kind} disabled={!!tpl} onChange={e => setF({ ...f, kind: e.target.value as 'SITE' | 'GROUP' })}><option value="SITE">Rapport de site</option><option value="GROUP">Synthèse multi-sites</option></Select></div>
        <Input label="Titre de couverture" value={f.cover_title} onChange={e => setF({ ...f, cover_title: e.target.value })} placeholder="Rapport de visite de risques" />
        <Input label="Pied de page" value={f.footer_text} onChange={e => setF({ ...f, footer_text: e.target.value })} hint="Variables : {reference} {site} {version} {date} {page} {pages}" />
        {f.kind === 'SITE' && <div><div className="mb-1.5 text-[13px] font-medium">Sections du rapport de site</div><div className="grid gap-1.5 sm:grid-cols-2">{SECTIONS.map(([k, l]) => <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-[var(--brand)]" checked={f.sections.includes(k)} onChange={() => toggle(k)} />{l}</label>)}</div></div>}
        <div className="flex flex-wrap gap-6"><Toggle checked={f.is_default} onChange={v => setF({ ...f, is_default: v })} label="Modèle par défaut" /><Toggle checked={f.is_active} onChange={v => setF({ ...f, is_active: v })} label="Actif" /></div>
        {tpl && (
          <div className="space-y-2 rounded-xl border border-line p-3.5"><div className="text-[13px] font-semibold">Modèle Word du cabinet</div>
            <p className="text-xs text-muted">{tpl.has_base_docx ? 'Un modèle Word est en place : ses styles, en-têtes et pieds de page sont conservés dans le Word généré (le PDF suit la charte RISE’ING standard).' : 'Aucun modèle Word : la charte RISE’ING standard est utilisée.'}</p>
            <input ref={fileRef} type="file" accept=".docx,.dotx" className="hidden" onChange={e => { const file = e.target.files?.[0]; if (file) base.mutate(file); e.target.value = '' }} />
            <div className="flex gap-2"><Button size="sm" variant="secondary" icon={<Upload className="size-4" />} loading={base.isPending} onClick={() => fileRef.current?.click()}>{tpl.has_base_docx ? 'Remplacer' : 'Téléverser un .docx'}</Button>{tpl.has_base_docx && <Button size="sm" variant="ghost" onClick={() => base.mutate(null)}>Retirer</Button>}</div></div>)}
      </div>
    </Modal>
  )
}

function StampModal({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const users = useUsersAll()
  const [f, setF] = useState({ kind: 'FIRM', label: '', user: '' })
  const [file, setFile] = useState<File | null>(null)
  const m = useMutation({
    mutationFn: () => { const fd = new FormData(); fd.append('kind', f.kind); fd.append('label', f.label); if (f.kind === 'PERSONAL') fd.append('user', f.user); fd.append('image', file!); return api.post('/reporting/stamps/', fd) },
    onSuccess: () => { toast.success('Cachet ajouté.'); qc.invalidateQueries({ queryKey: ['stamps'] }); onClose() }, onError: e => toast.error(e),
  })
  return (
    <Modal open onClose={onClose} title="Nouveau cachet" description="Le cachet du cabinet est inséré à chaque publication ; le cachet nominatif seulement si son titulaire publie et a le droit de signer."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={m.isPending} disabled={!f.label.trim() || !file || (f.kind === 'PERSONAL' && !f.user)} onClick={() => m.mutate()}>Ajouter</Button></>}>
      <div className="space-y-4">
        <Select label="Type" value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })}><option value="FIRM">Cachet du cabinet</option><option value="PERSONAL">Cachet nominatif</option></Select>
        {f.kind === 'PERSONAL' && <Select label="Titulaire" value={f.user} onChange={e => setF({ ...f, user: e.target.value })}><option value="">— Choisir —</option>{users.data?.filter(u => u.can_sign_technical_opinion).map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}</Select>}
        <Input label="Légende" value={f.label} onChange={e => setF({ ...f, label: e.target.value })} placeholder="Cachet RISE’ING Consulting" />
        <div><label className="mb-1.5 block text-[13px] font-medium" htmlFor="stamp-file">Image (PNG ou JPEG)</label><input id="stamp-file" type="file" accept="image/png,image/jpeg" onChange={e => setFile(e.target.files?.[0] ?? null)} className="text-sm" /></div>
      </div>
    </Modal>
  )
}

export function TemplatesPage() {
  const me = useUser()
  const canEdit = hasRole(me, 'ADMIN')
  const toast = useToast()
  const qc = useQueryClient()
  const [tpl, setTpl] = useState<ReportTemplate | 'new' | null>(null)
  const [stamp, setStamp] = useState(false)
  const templates = useQuery({ queryKey: ['report-templates'], queryFn: () => api.get<ReportTemplate[]>('/reporting/templates/') })
  const stamps = useQuery({ queryKey: ['stamps'], enabled: canEdit, queryFn: () => api.get<Stamp[]>('/reporting/stamps/') })
  const delStamp = useMutation({ mutationFn: (s: Stamp) => api.del(`/reporting/stamps/${s.id}/`), onSuccess: () => { toast.success('Cachet supprimé.'); qc.invalidateQueries({ queryKey: ['stamps'] }) }, onError: e => toast.error(e) })
  const toggleStamp = useMutation({ mutationFn: (s: Stamp) => api.patch(`/reporting/stamps/${s.id}/`, { is_active: !s.is_active }), onSuccess: () => qc.invalidateQueries({ queryKey: ['stamps'] }), onError: e => toast.error(e) })
  const cols: Column<ReportTemplate>[] = [
    { key: 'n', header: 'Modèle', cell: t => <div><div className="font-semibold">{t.name}</div><div className="text-xs text-muted">{t.cover_title || 'Titre par défaut'}</div></div> },
    { key: 'k', header: 'Type', cell: t => t.kind === 'SITE' ? 'Rapport de site' : 'Synthèse multi-sites' },
    { key: 's', header: 'Contenu', className: 'hidden md:table-cell', cell: t => <div className="flex flex-wrap gap-1">{t.kind === 'SITE' && <Badge>{t.sections.length} sections</Badge>}{t.has_base_docx && <Badge tone="info">Word du cabinet</Badge>}</div> },
    { key: 'd', header: 'État', cell: t => <div className="flex flex-wrap gap-1">{t.is_default && <Badge tone="ok" dot>Par défaut</Badge>}{!t.is_active && <Badge>Inactif</Badge>}</div> },
    ...(canEdit ? [{ key: 'a', header: 'Actions', align: 'right' as const, cell: (t: ReportTemplate) => <ActionButtons onEdit={() => setTpl(t)} /> }] : []),
  ]
  const stampCols: Column<Stamp>[] = [
    { key: 'l', header: 'Cachet', cell: s => <span className="font-semibold">{s.label}</span> }, { key: 'k', header: 'Type', cell: s => s.kind === 'FIRM' ? 'Cabinet' : `Nominatif — ${s.user_name}` },
    { key: 's', header: 'État', cell: s => <button onClick={() => toggleStamp.mutate(s)} aria-label="Activer ou désactiver">{s.is_active ? <Badge tone="ok" dot>Actif</Badge> : <Badge>Inactif</Badge>}</button> },
    { key: 'x', header: 'Actions', align: 'right', cell: s => <button aria-label="Supprimer" onClick={() => delStamp.mutate(s)} className="rounded-lg p-2 text-muted hover:bg-bad-soft hover:text-bad"><Trash2 className="size-4" /></button> },
  ]
  return (
    <div className="space-y-4">
      <PageHeader icon={<FileCog className="size-5" />} title="Modèles de rapport et cachets" subtitle="Sections, couverture, pied de page paramétrable, modèle Word du cabinet et cachets insérés à la publication."
        actions={canEdit && <Button icon={<Plus className="size-4" />} onClick={() => setTpl('new')}>Nouveau modèle</Button>} />
      {templates.error && <ErrorState error={templates.error} onRetry={() => templates.refetch()} />}
      <Card><CardHeader title="Modèles" /><DataTable columns={cols} rows={templates.data} rowKey={t => t.id} loading={templates.isLoading} /></Card>
      {canEdit && <Card><CardHeader title="Cachets" subtitle="Jamais insérés sur un brouillon." action={<Button size="sm" variant="secondary" icon={<StampIcon className="size-4" />} onClick={() => setStamp(true)}>Ajouter un cachet</Button>} />
        <DataTable columns={stampCols} rows={stamps.data} rowKey={s => s.id} loading={stamps.isLoading} empty="Aucun cachet." /></Card>}
      {tpl && <TemplateModal key={tpl === 'new' ? 'new' : tpl.id} tpl={tpl === 'new' ? null : tpl} onClose={() => setTpl(null)} />}
      {stamp && <StampModal onClose={() => setStamp(false)} />}
    </div>
  )
}
