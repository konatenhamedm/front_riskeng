import { createFileRoute } from '@tanstack/react-router'
import { requireRoles } from '@/lib/guards'
import { MySpacePage } from '@/presentation/modules/hr/MySpacePage'

export const Route = createFileRoute('/_app/mon-espace')({ beforeLoad: () => requireRoles('EMPLOYEE'), component: MySpacePage })
