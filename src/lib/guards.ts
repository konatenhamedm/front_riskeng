import { redirect } from '@tanstack/react-router'
import { session } from './auth'
import type { Role } from './types'

export async function requireAuth() {
  const user = await session.restore()
  if (!user) throw redirect({ to: '/login' })
  return user
}

export async function requireRoles(...roles: Role[]) {
  const user = await requireAuth()
  if (!roles.includes(user.role)) throw redirect({ to: '/' })
  return user
}

export async function redirectIfAuthenticated() {
  if (await session.restore()) throw redirect({ to: '/' })
}
