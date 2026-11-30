import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { api } from '@/lib/api'
import { flush, pendingCount } from '@/lib/fieldSync'
import { COMPLETENESS } from '@/lib/format'
import type { SubmissionCheck } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'

/** Avant soumission : contrôles incomplets et incohérences, avec lien vers chaque fiche (CdC §5). */
export function SubmissionCheckModal({ siteId, onClose, onOpenControl }: { siteId: string; onClose: () => void; onOpenControl: (controlId: string) => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['submission-check', siteId], queryFn: async () => { await flush(); return api.get<SubmissionCheck>('/inspection/controls/submission-check/', { mission_site: siteId }) }, gcTime: 0 })
  const submit = useMutation({
    mutationFn: () => api.post(`/mission-sites/${siteId}/transition/`, { target: 'SUBMITTED' }),
    onSuccess: () => { toast.success('Dossier soumis à relecture.'); ['dossier', 'controls', 'mission-sites', 'missions'].forEach(k => qc.invalidateQueries({ queryKey: [k] })); onClose() },
    onError: e => toast.error(e),
  })
  const c = q.data
  const unsent = pendingCount()
  return (
    <Modal open onClose={onClose} size="lg" title="Contrôle avant soumission" description="Le relecteur consignera les limites acceptées ; les postes incomplets restent signalés dans le rapport."
      footer={<><Button variant="secondary" onClick={onClose}>Continuer la saisie</Button>
        <Button loading={submit.isPending} disabled={!c || unsent > 0} variant={c?.ready ? 'primary' : 'secondary'} onClick={() => submit.mutate()}>{c?.ready ? 'Soumettre à relecture' : 'Soumettre malgré tout'}</Button></>}>
      {q.isLoading && <p className="text-sm text-muted">Vérification en cours…</p>}
      {unsent > 0 && <p role="alert" className="mb-3 rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">{unsent} modification(s) pas encore envoyée(s) : reconnectez-vous puis réessayez.</p>}
      {c && (
        <div className="space-y-4">
          <div className={`flex items-center gap-2 rounded-xl px-3.5 py-3 text-sm font-semibold ${c.ready ? 'bg-ok-soft text-ok' : 'bg-warn-soft text-warn'}`}>
            {c.ready ? <CheckCircle2 className="size-5" /> : <AlertTriangle className="size-5" />}
            {c.ready ? 'Tous les contrôles sont documentés.' : `${c.issues.length} contrôle(s) incomplet(s) ou en anomalie · ${c.pending} non vérifié(s).`}
          </div>
          <div className="text-sm text-muted">Documentés : <b className="text-fg">{c.summary.documented}</b> sur <b className="text-fg">{c.summary.applicable}</b> applicables{c.summary.rate != null && ` (${c.summary.rate.toLocaleString('fr-FR')} %)`} · {c.summary.na_justified} non applicable(s) justifié(s)</div>
          {c.issues.length > 0 && <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-xl border border-line">{c.issues.map(i => (
            <li key={i.control} className="flex items-start gap-3 p-3 text-sm">
              <Badge tone="brand">{i.code}</Badge>
              <div className="min-w-0 flex-1"><div className="font-medium">{i.question}</div>
                <div className="mt-0.5 text-xs text-muted">{i.theme} · {COMPLETENESS[i.status].label} — manque : {i.missing.map(m => m.label).join(', ')}</div></div>
              <Button size="sm" variant="secondary" onClick={() => { onOpenControl(i.control); onClose() }}>Ouvrir</Button>
            </li>))}</ul>}
        </div>
      )}
    </Modal>
  )
}
