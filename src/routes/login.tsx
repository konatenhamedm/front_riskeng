import { createFileRoute } from '@tanstack/react-router'
import { redirectIfAuthenticated } from '@/lib/guards'
import { LoginPage } from '@/presentation/modules/auth/LoginPage'

export const Route = createFileRoute('/login')({ beforeLoad: redirectIfAuthenticated, component: LoginPage })
