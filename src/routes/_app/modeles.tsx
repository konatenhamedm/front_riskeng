import { createFileRoute } from '@tanstack/react-router'
import { requireRoles } from '@/lib/guards'
import { TemplatesPage } from '@/presentation/modules/reports/TemplatesPage'

export const Route = createFileRoute('/_app/modeles')({ beforeLoad: () => requireRoles('ADMIN', 'REVIEWER'), component: TemplatesPage })
