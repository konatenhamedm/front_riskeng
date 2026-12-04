import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Building2, Contact, FileText, KeyRound, ListTodo, MapPinned, UserCheck, UserMinus } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { api } from '@/lib/api'
import type { HrDashboard } from '@/lib/types'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader, KpiCard } from '../../components/ui/Card'
import { ErrorState, PageHeader } from '../../components/ui/misc'
import { OrgPicker, useHrOrg } from './useHrOrg'

function Bars({ rows }: { rows: { label: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map(r => r.count))
  if (!rows.length) return <p className="p-5 text-sm text-muted">Aucun employé en poste.</p>
  return <ul className="space-y-2.5 p-5">{rows.map(r => (
    <li key={r.label} className="grid grid-cols-[minmax(0,12rem)_1fr_2.5rem] items-center gap-3 text-sm">
      <span className="truncate">{r.label}</span>
      <div className="h-2 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-brand" style={{ width: `${(r.count / max) * 100}%` }} /></div>
      <span className="text-right font-semibold tabular-nums">{r.count}</span>
    </li>))}</ul>
}

export function HrDashboardPage() {
  const { orgs, org, setOrg, error: orgError, refetch } = useHrOrg()
  const q = useQuery({ queryKey: ['hr-dashboard', org?.id], enabled: !!org, queryFn: () => api.get<HrDashboard>('/hr/dashboard/', { organization: org!.id }) })
  const d = q.data
  return (
    <div className="space-y-4">
      <PageHeader icon={<Building2 className="size-5" />} title="Tableau de bord RH" subtitle="Effectifs, comptes de connexion et suivi des visites de risques de votre entreprise."
        actions={org && <OrgPicker orgs={orgs} value={org.id} onChange={setOrg} />} />
      {(orgError || q.error) && <ErrorState error={orgError ?? q.error} onRetry={() => { refetch(); q.refetch() }} />}
      {!org && !orgError && <Card><p className="p-5 text-sm text-muted">Aucune entreprise ne vous est rattachée pour le moment. Contactez l’administrateur du cabinet.</p></Card>}
      {d && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Employés en poste" value={d.employees.active} hint={`${d.employees.hired_last_12_months} embauché(s) sur 12 mois`} icon={<Contact className="size-5" />} tone="brand" />
            <KpiCard label="Comptes actifs" value={d.employees.with_account} hint={`${d.employees.without_account} sans compte`} icon={<UserCheck className="size-5" />} tone="ok" />
            <KpiCard label="Sans adresse e-mail" value={d.employees.without_email} hint="Compte impossible à créer" icon={<KeyRound className="size-5" />} tone={d.employees.without_email ? 'warn' : 'ok'} />
            <KpiCard label="Partis" value={d.employees.left} hint="Fiches conservées" icon={<UserMinus className="size-5" />} tone="pending" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card><CardHeader title="Effectif par établissement" /><Bars rows={d.by_site} /></Card>
            <Card><CardHeader title="Effectif par service" /><Bars rows={d.by_department} /></Card>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Link to="/rh/etablissements"><KpiCard label="Établissements" value={d.sites} icon={<MapPinned className="size-5" />} tone="info" /></Link>
            <Link to="/rh/rapports"><KpiCard label="Rapports publiés" value={d.reports_published} icon={<FileText className="size-5" />} tone="info" /></Link>
            <Link to="/rh/actions"><KpiCard label="Actions ouvertes" value={d.actions.open} hint={`${d.actions.closed} clôturée(s)`} icon={<ListTodo className="size-5" />} tone="brand" /></Link>
            <Link to="/rh/actions" search={{ overdue: '1' }}><KpiCard label="Actions en retard" value={d.actions.overdue} hint={`${d.actions.p1_open} P1 ouverte(s)`} icon={<AlertTriangle className="size-5" />} tone={d.actions.overdue ? 'bad' : 'ok'} /></Link>
          </div>
          {d.employees.without_account > 0 && <Card><div className="flex flex-wrap items-center justify-between gap-3 p-5"><p className="text-sm">{d.employees.without_account} employé(s) n’ont pas encore de compte de connexion.</p><Link to="/rh/employes"><Button variant="secondary">Gérer les comptes</Button></Link></div></Card>}
        </>
      )}
    </div>
  )
}
