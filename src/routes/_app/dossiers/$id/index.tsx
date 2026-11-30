import { createFileRoute } from '@tanstack/react-router'
import { DossierPage } from '@/presentation/modules/missions/DossierPage'

export const Route = createFileRoute('/_app/dossiers/$id/')({ component: () => <DossierPage id={Route.useParams().id} /> })
