import { Download, ExternalLink, FileDown, Loader2, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { Button } from '../../components/ui/Button'

/** Rendu visuel du rapport (PDF) dans le lecteur du navigateur, AVANT tout téléchargement. Le Word reprend exactement le même contenu. */
export function PdfPreview({ reportId, revision, draft, onDownloadPdf, onDownloadDocx }: {
  reportId: string; revision: string; draft: boolean; onDownloadPdf: () => void; onDownloadDocx: () => void
}) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [manual, setManual] = useState(0)

  useEffect(() => {
    let cancelled = false
    let made: string | undefined
    setLoading(true); setError('')
    api.blobUrl(`/reporting/reports/${reportId}/download/?fmt=pdf&preview=1`)
      .then(u => { made = u; if (cancelled) URL.revokeObjectURL(u); else setUrl(u) })
      .catch(e => { if (!cancelled) setError(e instanceof Error ? e.message : 'Aperçu indisponible.') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true; if (made) URL.revokeObjectURL(made) }
  }, [reportId, revision, manual])

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div><h2 className="text-sm font-semibold">Aperçu du rapport</h2><p className="text-xs text-muted">{draft ? 'Brouillon généré à l’instant, avec filigrane.' : 'Édition publiée (fichier figé).'} Le Word contient le même contenu.</p></div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" icon={<RefreshCw className="size-4" />} onClick={() => setManual(n => n + 1)} loading={loading} aria-label="Actualiser l’aperçu">Actualiser</Button>
          {url && <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-xs font-semibold hover:bg-surface-2"><ExternalLink className="size-4" />Plein écran</a>}
        </div>
      </div>
      <div className="relative bg-surface-2">
        {loading && <div role="status" className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-surface-2/90 text-sm text-muted"><Loader2 className="size-6 animate-spin" />Génération de l’aperçu…</div>}
        {error && <div role="alert" className="p-8 text-center text-sm text-bad">{error}</div>}
        {url && <iframe key={url} title="Aperçu du rapport au format PDF" src={`${url}#toolbar=1&navpanes=0&view=FitH`} className="h-[78vh] min-h-[420px] w-full" />}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface px-4 py-3">
        <span className="text-xs text-muted">{url ? 'Vérifiez le rendu, puis téléchargez.' : 'En attente de l’aperçu…'}</span>
        <div className="flex flex-wrap gap-2">
          <Button icon={<Download className="size-4" />} disabled={!url} onClick={onDownloadPdf}>Télécharger le PDF</Button>
          <Button variant="secondary" icon={<FileDown className="size-4" />} onClick={onDownloadDocx}>Télécharger le Word (modifiable)</Button>
        </div>
      </div>
    </div>
  )
}
