import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useState } from 'react'
import { api, type Page } from '@/lib/api'
import type { Mission, MissionSite, Perimeter, Report, ReportKind, ReportTemplate } from '@/lib/types'
import { Button } from '../../components/ui/Button'
import { Input, Select, Toggle } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'

/** « Générer le rapport » : périmètre, modèle, date d'arrêté, langue (français) et annexes (CdC §5). */
export function GenerateReportModal({ kind: initialKind, missionSiteId, missionId, onClose }: { kind?: ReportKind; missionSiteId?: string; missionId?: string; onClose: () => void }) {
  const toast = useToast()
  const nav = useNavigate()
  const [kind, setKind] = useState<ReportKind>(initialKind ?? 'SITE')
  const [site, setSite] = useState(missionSiteId ?? '')
  const [mission, setMission] = useState(missionId ?? '')
  const [template, setTemplate] = useState('')
  const [cutoff, setCutoff] = useState(new Date().toISOString().slice(0, 10))
  const [opts, setOpts] = useState({ photos: true, controls: true, charts: true })
  const lockedScope = !!(missionSiteId || missionId)
  const sites = useQuery({ queryKey: ['mission-sites', 'for-report'], enabled: kind === 'SITE' && !missionSiteId, queryFn: async () => (await api.get<Page<MissionSite>>('/mission-sites/', { page_size: 200 })).results.filter(s => s.status !== 'PREPARATION') })
  const missions = useQuery({ queryKey: ['missions', 'for-report'], enabled: kind === 'GROUP' && !missionId, queryFn: async () => (await api.get<Page<Mission>>('/missions/', { page_size: 100 })).results.filter(m => m.can_manage && m.is_multi_site) })
  const templates = useQuery({ queryKey: ['report-templates'], queryFn: () => api.get<ReportTemplate[]>('/reporting/templates/') })
  const perimeter = useQuery({ queryKey: ['perimeter', mission], enabled: kind === 'GROUP' && !!mission, queryFn: () => api.get<Perimeter>('/reporting/perimeter/', { mission }) })
  const create = useMutation({
    mutationFn: () => api.post<Report>('/reporting/reports/', { kind, ...(kind === 'SITE' ? { mission_site: site } : { mission }), ...(template ? { template } : {}), cutoff_date: cutoff, language: 'fr', options: opts }),
    onSuccess: r => { toast.success('Brouillon généré à partir du dossier.'); onClose(); nav({ to: '/rapports/$id', params: { id: r.id } }) }, onError: e => toast.error(e),
  })
  const p = perimeter.data
  const ready = kind === 'SITE' ? !!site : !!mission && !!p?.can_generate
  return (
    <Modal open onClose={onClose} size="lg" title="Générer le rapport" description="Les constats, chiffres, photos autorisées et graphiques sont repris du dossier au moment de la génération."
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={create.isPending} disabled={!ready} onClick={() => create.mutate()}>Générer le brouillon</Button></>}>
      <div className="space-y-4">
        {!lockedScope && !initialKind && (
          <div className="flex gap-2">{(['SITE', 'GROUP'] as const).map(k => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`flex-1 rounded-xl border-2 px-3 py-2.5 text-sm font-bold ${kind === k ? 'border-brand bg-brand-soft text-brand' : 'border-line text-muted'}`}>{k === 'SITE' ? 'Rapport de site' : 'Synthèse multi-sites'}</button>)}</div>
        )}
        {kind === 'SITE' && !missionSiteId && <Select label="Établissement" value={site} onChange={e => setSite(e.target.value)}><option value="">— Choisir —</option>{sites.data?.map(s => <option key={s.id} value={s.id}>{s.site.name} · {s.mission_reference}</option>)}</Select>}
        {kind === 'GROUP' && !missionId && <Select label="Mission" value={mission} onChange={e => setMission(e.target.value)}><option value="">— Choisir —</option>{missions.data?.map(m => <option key={m.id} value={m.id}>{m.reference} — {m.object}</option>)}</Select>}
        {kind === 'GROUP' && p && (
          <div className={`space-y-1.5 rounded-xl border p-3.5 text-sm ${p.is_partial ? 'border-warn/30 bg-warn-soft' : 'border-ok/30 bg-ok-soft'}`}>
            <div className={`flex items-center gap-2 font-semibold ${p.is_partial ? 'text-warn' : 'text-ok'}`}>{p.is_partial ? <AlertTriangle className="size-4" /> : <CheckCircle2 className="size-4" />}{p.is_partial ? 'Synthèse partielle' : 'Synthèse définitive : tout le périmètre approuvé est publié'}</div>
            <div>Inclus ({p.included.length}) : {p.included.join(', ') || '—'}</div>
            {p.pending.length > 0 && <div>En attente ({p.pending.length}) : {p.pending.join(', ')}</div>}
            {!p.can_generate && <div className="font-semibold text-bad">Aucun site publié : publiez d’abord au moins un rapport de site.</div>}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Modèle" value={template} onChange={e => setTemplate(e.target.value)}><option value="">Modèle par défaut</option>{templates.data?.filter(t => t.kind === kind && t.is_active).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
          <Input label="Date d’arrêté" type="date" value={cutoff} onChange={e => setCutoff(e.target.value)} hint="Les retards et états d’actions sont évalués à cette date." />
        </div>
        <Input label="Langue" value="Français" disabled />
        <div className="space-y-2.5 rounded-xl border border-line p-3.5">
          <div className="text-[13px] font-semibold">Annexes et graphiques</div>
          <Toggle checked={opts.photos} onChange={v => setOpts(o => ({ ...o, photos: v }))} label="Annexe photographique légendée" hint="Les pièces à diffusion restreinte ne sont jamais reproduites." />
          <Toggle checked={opts.controls} onChange={v => setOpts(o => ({ ...o, controls: v }))} label="Tableau complet des contrôles" />
          <Toggle checked={opts.charts} onChange={v => setOpts(o => ({ ...o, charts: v }))} label="Graphiques en couleurs" />
        </div>
      </div>
    </Modal>
  )
}
