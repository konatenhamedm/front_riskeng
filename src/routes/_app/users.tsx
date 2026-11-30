import { createFileRoute } from '@tanstack/react-router'
import { requireRoles } from '@/lib/guards'
import { UsersPage } from '@/presentation/modules/users/UsersPage'

export const Route = createFileRoute('/_app/users')({ beforeLoad: () => requireRoles('ADMIN', 'REVIEWER'), component: UsersPage })
