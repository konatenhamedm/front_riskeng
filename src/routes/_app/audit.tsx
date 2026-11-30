import { createFileRoute } from '@tanstack/react-router'
import { requireRoles } from '@/lib/guards'
import { AuditPage } from '@/presentation/modules/audit/AuditPage'

export const Route = createFileRoute('/_app/audit')({ beforeLoad: () => requireRoles('ADMIN'), component: AuditPage })
