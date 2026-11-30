import { createFileRoute } from '@tanstack/react-router'
import { FieldWorkPage } from '@/presentation/modules/field/FieldWorkPage'

export const Route = createFileRoute('/_app/dossiers/$id/saisie')({
  validateSearch: (s: Record<string, unknown>) => ({ control: typeof s.control === 'string' ? s.control : undefined }),
  component: () => <FieldWorkPage id={Route.useParams().id} openControl={Route.useSearch().control} />,
})
