import { createFileRoute } from '@tanstack/react-router'
import { QualityPage } from '@/presentation/modules/dashboard/QualityPage'

export const Route = createFileRoute('/_app/qualite')({ component: QualityPage })
