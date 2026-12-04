import { createFileRoute } from '@tanstack/react-router'
import { requireRoles } from '@/lib/guards'
import { HrSitesPage } from '@/presentation/modules/hr/HrCompanyPages'

export const Route = createFileRoute('/_app/rh/etablissements')({ beforeLoad: () => requireRoles('ADMIN', 'HR'), component: HrSitesPage })
