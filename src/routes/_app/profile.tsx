import { createFileRoute } from '@tanstack/react-router'
import { ProfilePage } from '@/presentation/modules/profile/ProfilePage'

export const Route = createFileRoute('/_app/profile')({ component: ProfilePage })
