import { createFileRoute } from '@tanstack/react-router'
import { requireRoles } from '@/lib/guards'
import { ImportPage } from '@/presentation/modules/imports/ImportPage'

export const Route = createFileRoute('/_app/catalogue/import')({ beforeLoad: () => requireRoles('ADMIN'), component: ImportPage })
