import { createFileRoute } from '@tanstack/react-router'
import { requireAuth } from '@/lib/guards'
import { AppShell } from '@/presentation/layout/AppShell'
import { VaultGate } from '@/presentation/layout/VaultGate'

const Protected = () => <VaultGate><AppShell /></VaultGate>
export const Route = createFileRoute('/_app')({ beforeLoad: requireAuth, component: Protected })
