import { createFileRoute } from '@tanstack/react-router'
import { requireRoles } from '@/lib/guards'
import { EmployeeImportPage } from '@/presentation/modules/hr/EmployeeImportPage'

export const Route = createFileRoute('/_app/rh/import')({ beforeLoad: () => requireRoles('ADMIN', 'HR'), component: EmployeeImportPage })
