import { createFileRoute } from '@tanstack/react-router'
import { ResetPasswordPage } from '@/presentation/modules/auth/ResetPasswordPage'

export const Route = createFileRoute('/reset-password')({
  validateSearch: (s: Record<string, unknown>) => ({ uid: String(s.uid ?? ''), token: String(s.token ?? '') }),
  component: () => { const { uid, token } = Route.useSearch(); return <ResetPasswordPage uid={uid} token={token} /> },
})
