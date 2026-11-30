import { createFileRoute } from '@tanstack/react-router'
import { ActionsPage } from '@/presentation/modules/actions/ActionsPage'

export const Route = createFileRoute('/_app/actions/')({
  validateSearch: (s: Record<string, unknown>) => ({
    priority: typeof s.priority === 'string' ? s.priority : undefined, status: typeof s.status === 'string' ? s.status : undefined,
    overdue: s.overdue === true || s.overdue === 'true' ? true : undefined, mission_site: typeof s.mission_site === 'string' ? s.mission_site : undefined,
  }),
  component: () => <ActionsPage initial={Route.useSearch()} />,
})
