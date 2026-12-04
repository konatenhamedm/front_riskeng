import { createFileRoute, redirect } from '@tanstack/react-router'
import { requireAuth } from '@/lib/guards'
import { DashboardPage } from '@/presentation/modules/dashboard/DashboardPage'

/** Chaque profil arrive sur son espace : le tableau de bord de visites est réservé au cabinet. */
export const Route = createFileRoute('/_app/')({
  beforeLoad: async () => {
    const u = await requireAuth()
    if (u.role === 'HR') throw redirect({ to: '/rh/employes' })
    if (u.role === 'EMPLOYEE') throw redirect({ to: '/mon-espace' })
  },
  component: DashboardPage,
})
