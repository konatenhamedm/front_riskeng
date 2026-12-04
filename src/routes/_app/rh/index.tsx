import { createFileRoute } from '@tanstack/react-router'
import { requireRoles } from '@/lib/guards'
import { HrDashboardPage } from '@/presentation/modules/hr/HrDashboardPage'

export const Route = createFileRoute('/_app/rh/')({ beforeLoad: () => requireRoles('ADMIN', 'HR'), component: HrDashboardPage })
