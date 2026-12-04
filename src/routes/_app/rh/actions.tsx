import { createFileRoute } from '@tanstack/react-router'
import { requireRoles } from '@/lib/guards'
import { HrActionsPage } from '@/presentation/modules/hr/HrCompanyPages'

const Page = () => <HrActionsPage initialOverdue={Route.useSearch().overdue === '1'} />
export const Route = createFileRoute('/_app/rh/actions')({
  validateSearch: (s: Record<string, unknown>): { overdue?: string } => ({ overdue: typeof s.overdue === 'string' ? s.overdue : undefined }),
  beforeLoad: () => requireRoles('ADMIN', 'HR'), component: Page,
})
