import { createFileRoute } from '@tanstack/react-router'
import { requireRoles } from '@/lib/guards'
import { HrReportsPage } from '@/presentation/modules/hr/HrCompanyPages'

export const Route = createFileRoute('/_app/rh/rapports')({ beforeLoad: () => requireRoles('ADMIN', 'HR'), component: HrReportsPage })
