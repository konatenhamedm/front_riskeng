import { createFileRoute } from '@tanstack/react-router'
import { requireRoles } from '@/lib/guards'
import { EmployeesPage } from '@/presentation/modules/hr/EmployeesPage'

export const Route = createFileRoute('/_app/rh/employes')({ beforeLoad: () => requireRoles('ADMIN', 'HR'), component: EmployeesPage })
