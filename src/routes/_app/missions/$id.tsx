import { createFileRoute } from '@tanstack/react-router'
import { MissionDetailPage } from '@/presentation/modules/missions/MissionDetailPage'

export const Route = createFileRoute('/_app/missions/$id')({ component: () => <MissionDetailPage id={Route.useParams().id} /> })
