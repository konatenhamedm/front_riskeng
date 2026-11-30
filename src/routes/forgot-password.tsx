import { createFileRoute } from '@tanstack/react-router'
import { redirectIfAuthenticated } from '@/lib/guards'
import { ForgotPasswordPage } from '@/presentation/modules/auth/ForgotPasswordPage'

export const Route = createFileRoute('/forgot-password')({ beforeLoad: redirectIfAuthenticated, component: ForgotPasswordPage })
