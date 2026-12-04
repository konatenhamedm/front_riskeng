import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '@/lib/api'
import type { HrOrganization } from '@/lib/types'
import { Select } from '../../components/ui/Field'

/** Entreprise assurée active du module RH : un RH interne n'en a qu'une (aucun choix à faire), un cabinet RH externe en a plusieurs. */
export function useHrOrg() {
  const q = useQuery({ queryKey: ['hr-organizations'], queryFn: () => api.get<HrOrganization[]>('/hr/organizations/') })
  const [picked, setPicked] = useState('')
  const orgs = q.data ?? []
  const org = orgs.find(o => o.id === picked) ?? orgs[0]
  return { orgs, org, setOrg: setPicked, loading: q.isLoading, error: q.error, refetch: q.refetch }
}

export function OrgPicker({ orgs, value, onChange }: { orgs: HrOrganization[]; value?: string; onChange: (id: string) => void }) {
  if (orgs.length <= 1) return orgs[0] ? <div className="text-sm"><span className="text-muted">Entreprise : </span><span className="font-semibold">{orgs[0].name}</span></div> : null
  return <div className="w-72"><Select label="Entreprise" value={value ?? ''} onChange={e => onChange(e.target.value)}>{orgs.map(o => <option key={o.id} value={o.id}>{o.name} ({o.employee_count})</option>)}</Select></div>
}
