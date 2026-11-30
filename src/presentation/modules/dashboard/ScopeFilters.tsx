import { useQuery } from '@tanstack/react-query'
import { RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { api, type Page } from '@/lib/api'
import { hasRole, useUser } from '@/lib/auth'
import { useThemes, useUsersAll } from '@/lib/queries'
import type { Mission, MissionSite } from '@/lib/types'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Input, Select } from '../../components/ui/Field'
import { Segmented } from '../../components/ui/misc'

export interface ScopeState { scope: 'cabinet' | 'mission' | 'site'; mission: string; mission_site: string; engineer: string; theme: string; priority: string; control_status: string; date_from: string; date_to: string; as_of: string }
const EMPTY: ScopeState = { scope: 'cabinet', mission: '', mission_site: '', engineer: '', theme: '', priority: '', control_status: '', date_from: '', date_to: '', as_of: '' }

export function useScopeFilters() {
  const [s, setS] = useState<ScopeState>(EMPTY)
  const set = (patch: Partial<ScopeState>) => setS(x => ({ ...x, ...patch }))
  /** Paramètres d'API : seulement ce qui est renseigné et cohérent avec le périmètre. */
  const params: Record<string, string> = {}
  for (const [k, v] of Object.entries(s)) if (v) params[k] = v
  if (s.scope !== 'mission') delete params.mission
  if (s.scope !== 'site') delete params.mission_site
  const ready = s.scope === 'cabinet' || (s.scope === 'mission' && !!s.mission) || (s.scope === 'site' && !!s.mission_site)
  return { state: s, set, reset: () => setS(EMPTY), params, ready }
}

/** Périmètre (cabinet / mission / site) puis filtres : ingénieur, thème, priorité, état, dates. */
export function ScopeFilters({ f, withControlFilters = true }: { f: ReturnType<typeof useScopeFilters>; withControlFilters?: boolean }) {
  const me = useUser()
  const { state: s, set } = f
  const showEngineer = hasRole(me, 'ADMIN', 'REVIEWER')
  const missions = useQuery({ queryKey: ['missions', 'scope'], queryFn: async () => (await api.get<Page<Mission>>('/missions/', { page_size: 200 })).results })
  const sites = useQuery({ queryKey: ['mission-sites', 'scope'], queryFn: async () => (await api.get<Page<MissionSite>>('/mission-sites/', { page_size: 200 })).results })
  const users = useUsersAll()
  const themes = useThemes()
  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-end gap-3">
        <Segmented<ScopeState['scope']> label="Périmètre" value={s.scope} onChange={v => set({ scope: v })} options={[{ value: 'cabinet', label: hasRole(me, 'ENGINEER') ? 'Mes dossiers' : 'Cabinet' }, { value: 'mission', label: 'Mission' }, { value: 'site', label: 'Site' }]} />
        {s.scope === 'mission' && <div className="w-72"><Select aria-label="Mission" value={s.mission} onChange={e => set({ mission: e.target.value })}><option value="">— Choisir une mission —</option>{missions.data?.map(m => <option key={m.id} value={m.id}>{m.reference} — {m.object}</option>)}</Select></div>}
        {s.scope === 'site' && <div className="w-72"><Select aria-label="Site" value={s.mission_site} onChange={e => set({ mission_site: e.target.value })}><option value="">— Choisir un dossier —</option>{sites.data?.map(x => <option key={x.id} value={x.id}>{x.site.name} · {x.mission_reference}</option>)}</Select></div>}
        <Button size="sm" variant="ghost" icon={<RotateCcw className="size-4" />} onClick={f.reset}>Réinitialiser</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        {showEngineer && <Select label="Ingénieur" value={s.engineer} onChange={e => set({ engineer: e.target.value })}><option value="">Tous</option>{users.data?.filter(u => u.role === 'ENGINEER').map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}</Select>}
        {withControlFilters && <Select label="Thème" value={s.theme} onChange={e => set({ theme: e.target.value })}><option value="">Tous</option>{themes.data?.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</Select>}
        <Select label="Priorité" value={s.priority} onChange={e => set({ priority: e.target.value })}><option value="">Toutes</option>{['P1', 'P2', 'P3', 'P4'].map(p => <option key={p} value={p}>{p}</option>)}</Select>
        {withControlFilters && <Select label="Statut des contrôles" value={s.control_status} onChange={e => set({ control_status: e.target.value })}><option value="">Tous</option><option value="DOCUMENTED">Documentés</option><option value="INCOMPLETE">Incomplets</option><option value="PENDING">Non vérifiés</option><option value="NA_JUSTIFIED">N/A justifiés</option><option value="NA_ANOMALY">N/A sans motif</option></Select>}
        <Input label="Du" type="date" value={s.date_from} onChange={e => set({ date_from: e.target.value })} hint={withControlFilters ? 'Date d’appréciation / d’émission' : undefined} />
        <Input label="Au" type="date" value={s.date_to} onChange={e => set({ date_to: e.target.value })} />
      </div>
      <div className="w-44"><Input label="Date de suivi" type="date" value={s.as_of} onChange={e => set({ as_of: e.target.value })} hint="Retards évalués à cette date" /></div>
    </Card>
  )
}
