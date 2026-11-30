import { useSyncExternalStore } from 'react'
import { api, ApiError, onSessionExpired, tokens } from './api'
import type { Role, User } from './types'

interface AuthPayload { access: string; refresh: string; user: User }

const USER_KEY = 'rg_user'
let user: User | null = null
let ready = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(l => l())
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

export const session = {
  get user() { return user },

  /** Restaure la session depuis les jetons stockés (conserve le dernier profil connu hors connexion). */
  async restore() {
    if (ready) return user
    if (tokens.access) {
      try {
        user = await api.get<User>('/auth/me/')
        try { localStorage.setItem(USER_KEY, JSON.stringify(user)) } catch { /* noop */ }
      } catch (e) {
        if (e instanceof ApiError && e.status === 0) {
          try { user = JSON.parse(localStorage.getItem(USER_KEY) ?? 'null') } catch { user = null }
        } else { tokens.clear(); user = null }
      }
    }
    ready = true
    emit()
    return user
  },
  async login(email: string, password: string, otp?: string) {
    const d = await api.post<AuthPayload>('/auth/login/', { email, password, ...(otp ? { otp } : {}) })
    tokens.set(d.access, d.refresh)
    user = d.user; ready = true; emit()
    return d.user
  },
  setUser(u: User) { user = u; emit() },
  /** Remplace les jetons (ex. après changement de mot de passe : les autres sessions sont révoquées). */
  setTokens(access: string, refresh: string) { tokens.set(access, refresh) },
  logout() {
    tokens.clear(); user = null
    try { localStorage.removeItem(USER_KEY) } catch { /* noop */ }
    emit()
  },
}

onSessionExpired.handler = () => { user = null; emit(); if (!location.pathname.startsWith('/login')) location.assign('/login') }

export const useUser = () => useSyncExternalStore(subscribe, () => user)
export const hasRole = (u: User | null, ...roles: Role[]) => !!u && roles.includes(u.role)
export const REVIEW_ROLES: Role[] = ['ADMIN', 'REVIEWER']
