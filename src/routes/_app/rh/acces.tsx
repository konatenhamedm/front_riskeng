import { createFileRoute } from '@tanstack/react-router'
import { requireRoles } from '@/lib/guards'
import { HrAccessPage } from '@/presentation/modules/hr/HrAccessPage'

export const Route = createFileRoute('/_app/rh/acces')({ beforeLoad: () => requireRoles('ADMIN'), component: HrAccessPage })
