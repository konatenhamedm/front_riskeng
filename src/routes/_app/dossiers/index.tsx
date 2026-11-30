import { createFileRoute } from '@tanstack/react-router'
import { MyDossiersPage } from '@/presentation/modules/missions/MyDossiersPage'

export const Route = createFileRoute('/_app/dossiers/')({ component: MyDossiersPage })
