import { createFileRoute } from '@tanstack/react-router'
import { MissionsPage } from '@/presentation/modules/missions/MissionsPage'

export const Route = createFileRoute('/_app/missions/')({ component: MissionsPage })
