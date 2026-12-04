import { useQuery } from '@tanstack/react-query'
import { Link, Outlet } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, LogOut, Menu, Moon, ShieldAlert, Sun, X } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/api'
import type { Action } from '@/lib/types'
import { useTheme } from '@/lib/theme'
import { hasRole, session, useUser } from '@/lib/auth'
import { fmtDate, ROLE_LABEL } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Avatar } from '../components/ui/misc'
import { Breadcrumb } from '../components/Breadcrumb'
import { Logo } from './Logo'
import { NAV } from './nav'

function Sidebar({ onNavigate, collapsed = false }: { onNavigate?: () => void; collapsed?: boolean }) {
  const user = useUser()
  return (
    <div className="flex h-full flex-col border-r border-slate-800/60 bg-[#082c40] text-sidebar-fg">
      <div className={cn('flex h-[70px] shrink-0 items-center border-b border-slate-800/80 bg-[#082c40]', collapsed ? 'justify-center' : 'px-5')}><Logo light compact={collapsed} /></div>
      <nav className="flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-3 py-4" aria-label="Navigation principale">
        {NAV.map(g => {
          const items = g.items.filter(i => hasRole(user, ...i.roles))
          if (!items.length) return null
          return (
            <div key={g.title}>
              {!g.title ? null : collapsed ? <div className="mx-auto mb-2 h-px w-6 bg-slate-700" /> : <div className="px-3 pb-2 text-[9px] font-bold uppercase tracking-[.16em] text-sky-400/70">{g.title}</div>}
              <ul className="space-y-0.5">
                {items.map(i => (
                  <li key={i.to}>
                    <Link to={i.to} onClick={onNavigate} activeOptions={{ exact: i.to === '/' }}
                      className={cn('group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-bold text-slate-300 transition-all duration-150 hover:bg-slate-800/60 hover:text-sky-300', collapsed && 'justify-center')}
                      title={collapsed ? i.label : undefined} activeProps={{ className: 'bg-white/10 !text-white' }}>
                      <i.icon className="size-[18px] shrink-0 text-cyan-400 transition-transform group-hover:scale-110" />
                      {!collapsed && <span className="flex-1 truncate">{i.label}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </nav>
      {!collapsed && (
        <div className="m-3 rounded-xl border border-white/10 bg-white/5 p-3.5">
          <div className="truncate text-xs font-bold text-white">RISKENG</div>
          <div className="mt-1 text-[11px] text-sidebar-fg/70">Système Informatisé de Gestion des Risques</div>
        </div>
      )}
    </div>
  )
}

export function AppShell() {
  const user = useUser()
  const [dark, toggleTheme] = useTheme()
  const alerts = useQuery({ queryKey: ['action-alerts'], queryFn: () => api.get<Action[]>('/actions/alerts/'), refetchInterval: 60_000, enabled: !!user && hasRole(user, 'ADMIN', 'REVIEWER', 'ENGINEER') })
  const p1 = alerts.data ?? []
  const [drawer, setDrawer] = useState(false)
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('rg_sidebar') === '1' } catch { return false } })
  const toggleSidebar = () => setCollapsed(c => { try { localStorage.setItem('rg_sidebar', c ? '0' : '1') } catch { /* noop */ } return !c })

  return (
    <div className="flex min-h-screen bg-[var(--app)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:m-3 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-brand-fg">Aller au contenu</a>
      <aside className={cn('sticky top-0 hidden h-screen shrink-0 transition-[width] duration-300 lg:block', collapsed ? 'w-[76px]' : 'w-64')}><Sidebar collapsed={collapsed} /></aside>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 animate-rise"><Sidebar onNavigate={() => setDrawer(false)} />
            <button onClick={() => setDrawer(false)} aria-label="Fermer le menu" className="absolute right-3 top-4 rounded-lg p-1.5 text-white/70 hover:bg-white/10"><X className="size-5" /></button>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[56px] shrink-0 items-center gap-3 border-b border-slate-200/80 bg-white pl-3 pr-4 shadow-xs md:h-[70px] lg:pr-6 dark:border-slate-800 dark:bg-surface">
          <button className="rounded-xl border border-slate-200/80 p-2 text-slate-600 transition-all hover:bg-sky-50/70 hover:text-sky-700 lg:hidden dark:border-slate-700" onClick={() => setDrawer(true)} aria-label="Ouvrir le menu"><Menu className="size-5" /></button>
          <button className="hidden rounded-xl border border-slate-200/80 p-2 text-slate-600 transition-all hover:bg-sky-50/70 hover:text-sky-700 lg:block dark:border-slate-700" onClick={toggleSidebar} aria-label={collapsed ? 'Agrandir le menu' : 'Réduire le menu'}>{collapsed ? <ChevronRight className="size-5" /> : <ChevronLeft className="size-5" />}</button>
          <div className="hidden text-sm font-semibold capitalize text-muted sm:block">{fmtDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={toggleTheme} aria-label={dark ? 'Passer en mode clair' : 'Passer en mode sombre'} className="rounded-xl bg-slate-50 p-2 text-slate-600 transition-all hover:bg-sky-50/60 hover:text-sky-700 dark:bg-slate-800/80">
              {dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
            </button>
            <div className="mx-1 h-6 w-px bg-line" />
            <div className="flex items-center gap-2.5">
              <Link to="/profile" className="flex items-center gap-2.5 rounded-xl p-0.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800" title="Mon profil">
                <Avatar name={user?.full_name ?? '?'} />
                <div className="hidden leading-tight md:block">
                  <div className="text-xs font-bold">{user?.full_name}</div>
                  <div className="text-[11px] font-semibold text-brand">{user ? ROLE_LABEL[user.role] : ''}</div>
                </div>
              </Link>
              <button onClick={() => { session.logout(); location.assign('/login') }} aria-label="Se déconnecter" title="Se déconnecter" className="rounded-lg p-2 text-muted hover:bg-bad-soft hover:text-bad"><LogOut className="size-[18px]" /></button>
            </div>
          </div>
        </header>
        <main id="main" className="min-w-0 flex-1 p-3 md:p-4">{p1.length > 0 && (
          <Link to="/actions" search={{ priority: 'P1', status: 'OPEN,IN_PROGRESS,BLOCKED', overdue: undefined, mission_site: undefined }} role="alert"
            className="mb-3 flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white" style={{ background: 'var(--p1)' }}>
            <ShieldAlert className="size-4 shrink-0" />{p1.length} alerte{p1.length > 1 ? 's' : ''} P1 active{p1.length > 1 ? 's' : ''} — échéance le jour même{p1.some(a => a.p1_missing.length) ? ' · mesure conservatoire à consigner' : ''}
          </Link>
        )}
        {user?.mfa_setup_required && (
          <Link to="/profile" className="mb-3 flex items-center gap-2 rounded-xl border border-warn/30 bg-warn-soft px-4 py-2.5 text-sm font-medium text-warn">
            <ShieldAlert className="size-4 shrink-0" />La double authentification est obligatoire pour les administrateurs : activez-la dans votre profil.
          </Link>
        )}<Breadcrumb /><div className="animate-fade-in-up w-full"><Outlet /></div></main>
      </div>
    </div>
  )
}
