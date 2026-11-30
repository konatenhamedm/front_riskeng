import { createFileRoute } from '@tanstack/react-router'
import { ReportsPage } from '@/presentation/modules/reports/ReportsPage'

export const Route = createFileRoute('/_app/rapports/')({ component: ReportsPage })
