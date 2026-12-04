import { useQuery } from '@tanstack/react-query'
import { UserRound } from 'lucide-react'
import { api } from '@/lib/api'
import { useUser } from '@/lib/auth'
import { fmtDate } from '@/lib/format'
import type { Employee } from '@/lib/types'
import { Card, CardHeader } from '../../components/ui/Card'
import { ErrorState, PageHeader } from '../../components/ui/misc'

export function MySpacePage() {
  const user = useUser()
  const q = useQuery({ queryKey: ['hr-me'], queryFn: () => api.get<Employee>('/hr/me/') })
  const e = q.data
  const rows: [string, string | null | undefined][] = e ? [
    ['Entreprise', e.organization_name], ['Matricule', e.matricule], ['Fonction', e.job_title], ['Service', e.department],
    ['Établissement', e.site_name], ['Date d’embauche', e.hire_date ? fmtDate(e.hire_date) : null], ['E-mail', e.email], ['Téléphone', e.phone],
  ] : []
  return (
    <div className="space-y-4">
      <PageHeader icon={<UserRound className="size-5" />} title="Mon espace" subtitle={`Bonjour ${user?.first_name ?? ''}. Voici les informations enregistrées par le service RH de votre entreprise.`} />
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {e && <Card><CardHeader title={e.full_name} subtitle="Pour corriger une information, contactez votre service RH." />
        <dl className="grid gap-x-8 gap-y-3 p-5 sm:grid-cols-2">{rows.map(([k, v]) => <div key={k}><dt className="text-xs font-semibold uppercase tracking-wide text-muted">{k}</dt><dd className="text-sm">{v || '—'}</dd></div>)}</dl></Card>}
    </div>
  )
}
