import { createFileRoute } from '@tanstack/react-router'
import { requireRoles } from '@/lib/guards'
import { CataloguePage } from '@/presentation/modules/catalogue/CataloguePage'

export const Route = createFileRoute('/_app/catalogue/')({ beforeLoad: () => requireRoles('ADMIN', 'REVIEWER'), component: CataloguePage })
