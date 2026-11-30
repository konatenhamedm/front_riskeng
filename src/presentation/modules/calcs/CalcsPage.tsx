import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Calculator } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/api'
import { useUser } from '@/lib/auth'
import type { MissionSite } from '@/lib/types'
import { ErrorState, PageHeader, Segmented } from '../../components/ui/misc'
import { CapitalsTab } from './CapitalsTab'
import { InventoryTab, type Kind } from './InventoryTab'
import { MarginCard, ScenariosSection } from './PeTab'
import { ClaimsTab, InterviewsTab, ProtectionTab } from './RecordsTabs'
import { WaterTab } from './WaterTab'

type Tab = 'capitals' | 'buildings' | 'equipment' | 'stocks' | 'pe' | 'water' | 'checks' | 'claims' | 'interviews'

/** Capitaux, interruption d'exploitation, scénarios et autonomie en eau d'un dossier. Tous les calculs viennent des formules paramétrables. */
export function CalcsPage({ id }: { id: string }) {
  const me = useUser()
  const [tab, setTab] = useState<Tab>('capitals')
  const dossier = useQuery({ queryKey: ['dossier', id], queryFn: () => api.get<MissionSite>(`/mission-sites/${id}/`) })
  if (dossier.error) return <ErrorState error={dossier.error} onRetry={() => dossier.refetch()} />
  const d = dossier.data
  if (!d || !me) return <p className="text-sm text-muted">Chargement…</p>
  const isManager = me.role === 'REVIEWER'
  const canEdit = (isManager && ['PREPARATION', 'IN_PROGRESS', 'SUBMITTED', 'TO_COMPLETE'].includes(d.status)) || (d.engineer === me.id && ['IN_PROGRESS', 'TO_COMPLETE'].includes(d.status))
  const ro = !canEdit
  return (
    <div className="space-y-4">
      <PageHeader icon={<Calculator className="size-5" />} title={`Calculs et relevés — ${d.site.name}`} subtitle={`${d.mission_reference}${ro ? ' · lecture seule' : ''} · montants en FCFA, calculés avec une précision décimale et arrondis à l’affichage`}
        actions={<Link to="/dossiers/$id" params={{ id }} className="text-xs font-semibold text-brand hover:underline">Retour au dossier</Link>} />
      <div className="overflow-x-auto"><Segmented<Tab> label="Section" value={tab} onChange={setTab} options={[
        { value: 'capitals', label: 'Rapprochement' }, { value: 'buildings', label: 'Bâtiments' }, { value: 'equipment', label: 'Équipements' }, { value: 'stocks', label: 'Stocks' },
        { value: 'pe', label: 'Marge et PE' }, { value: 'water', label: 'Eau' }, { value: 'checks', label: 'Protections' }, { value: 'claims', label: 'Sinistres' }, { value: 'interviews', label: 'Entretiens' }]} /></div>
      {tab === 'capitals' && <CapitalsTab siteId={id} readOnly={ro} isManager={isManager} />}
      {(['buildings', 'equipment', 'stocks'] as Kind[]).includes(tab as Kind) && <InventoryTab key={tab} kind={tab as Kind} siteId={id} readOnly={ro} />}
      {tab === 'pe' && <div className="space-y-4"><MarginCard siteId={id} readOnly={ro} isManager={isManager} /><ScenariosSection scope={{ siteId: id }} readOnly={ro} isManager={isManager} /></div>}
      {tab === 'water' && <WaterTab siteId={id} readOnly={ro} />}
      {tab === 'checks' && <ProtectionTab siteId={id} readOnly={ro} />}
      {tab === 'claims' && <ClaimsTab siteId={id} readOnly={ro} />}
      {tab === 'interviews' && <InterviewsTab siteId={id} readOnly={ro} />}
    </div>
  )
}
