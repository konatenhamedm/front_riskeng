import { createFileRoute } from '@tanstack/react-router'
import { AcceptInvitePage } from '@/presentation/modules/auth/AcceptInvitePage'

export const Route = createFileRoute('/accept-invite')({
  validateSearch: (s: Record<string, unknown>) => ({ token: String(s.token ?? '') }),
  component: () => <AcceptInvitePage token={Route.useSearch().token} />,
})
