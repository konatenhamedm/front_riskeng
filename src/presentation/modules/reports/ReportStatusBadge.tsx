import type { ReportStatus } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'

export const REPORT_STATUS: Record<ReportStatus, { label: string; tone: 'warn' | 'ok' | 'neutral' }> = {
  DRAFT: { label: 'Brouillon', tone: 'warn' }, PUBLISHED: { label: 'Publié', tone: 'ok' }, SUPERSEDED: { label: 'Remplacé par une édition plus récente', tone: 'neutral' },
}
export const ReportStatusBadge = ({ status }: { status: ReportStatus }) => <Badge tone={REPORT_STATUS[status].tone} dot>{REPORT_STATUS[status].label}</Badge>
