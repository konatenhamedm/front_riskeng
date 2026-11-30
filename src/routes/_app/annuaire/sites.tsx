import { createFileRoute } from '@tanstack/react-router'
import { requireRoles } from '@/lib/guards'
import { SitesPage } from '@/presentation/modules/directory/SitesPage'

export const Route = createFileRoute('/_app/annuaire/sites')({ beforeLoad: () => requireRoles('ADMIN', 'REVIEWER'), component: SitesPage })
