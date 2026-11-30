import { createFileRoute } from '@tanstack/react-router'
import { DashboardPage } from '@/presentation/modules/dashboard/DashboardPage'

export const Route = createFileRoute('/_app/')({ component: DashboardPage })
