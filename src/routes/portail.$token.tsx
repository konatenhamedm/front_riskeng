import { createFileRoute } from '@tanstack/react-router'
import { PortalPage } from '@/presentation/modules/portal/PortalPage'

function Page() { const { token } = Route.useParams(); return <PortalPage token={token} /> }
export const Route = createFileRoute('/portail/$token')({ component: Page })
