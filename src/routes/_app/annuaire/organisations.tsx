import { createFileRoute } from '@tanstack/react-router'
import { requireRoles } from '@/lib/guards'
import { OrganizationsPage } from '@/presentation/modules/directory/OrganizationsPage'

export const Route = createFileRoute('/_app/annuaire/organisations')({ beforeLoad: () => requireRoles('ADMIN', 'REVIEWER'), component: OrganizationsPage })
