import { createFileRoute } from '@tanstack/react-router'
import { CalcsPage } from '@/presentation/modules/calcs/CalcsPage'

export const Route = createFileRoute('/_app/dossiers/$id/calculs')({ component: () => <CalcsPage id={Route.useParams().id} /> })
