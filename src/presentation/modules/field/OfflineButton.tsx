import { useQueryClient } from '@tanstack/react-query'
import { CloudDownload, CloudOff } from 'lucide-react'
import { useState } from 'react'
import { fmtDateTime } from '@/lib/format'
import { makeAvailableOffline, useOfflineInfo } from '@/lib/offline'
import { useVault } from '@/lib/vault'
import { Button } from '../../components/ui/Button'
import { useToast } from '../../components/ui/Toast'

/** « Rendre disponible hors connexion » : conserve le dossier (chiffré) sur l'appareil avant de partir sur le terrain. */
export function OfflineButton({ siteId }: { siteId: string }) {
  const qc = useQueryClient()
  const toast = useToast()
  const info = useOfflineInfo(siteId)
  const state = useVault()
  const [step, setStep] = useState<string | null>(null)
  const run = async () => {
    try { setStep('Préparation…'); const i = await makeAvailableOffline(qc, siteId, setStep); toast.success(`Dossier disponible hors connexion : ${i.controls} contrôles, ${i.photos} miniature(s).`) }
    catch (e) { toast.error(e) } finally { setStep(null) }
  }
  return (
    <div className="flex items-center gap-2">
      <Button size="sm" variant="secondary" icon={info ? <CloudOff className="size-4" /> : <CloudDownload className="size-4" />} loading={step !== null} disabled={state !== 'unlocked'}
        title={state !== 'unlocked' ? 'Mode hors connexion désactivé pour cette session' : undefined} onClick={run}>
        {step ?? (info ? 'Actualiser le hors connexion' : 'Disponible hors connexion')}
      </Button>
      {info && step === null && <span className="hidden text-xs text-muted md:inline">Prêt · {fmtDateTime(new Date(info.at).toISOString())}</span>}
    </div>
  )
}
