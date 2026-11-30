import { createFileRoute } from '@tanstack/react-router'
import { requireRoles } from '@/lib/guards'
import { FormulasPage } from '@/presentation/modules/formulas/FormulasPage'

export const Route = createFileRoute('/_app/formules')({ beforeLoad: () => requireRoles('ADMIN', 'REVIEWER'), component: FormulasPage })
