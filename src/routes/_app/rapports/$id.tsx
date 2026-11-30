import { createFileRoute } from '@tanstack/react-router'
import { ReportDetailPage } from '@/presentation/modules/reports/ReportDetailPage'

export const Route = createFileRoute('/_app/rapports/$id')({ component: () => <ReportDetailPage id={Route.useParams().id} /> })
