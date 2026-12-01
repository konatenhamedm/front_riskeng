import { ClipboardCheck, FileText, Gauge, ShieldCheck, Smartphone } from 'lucide-react'
import type { ReactNode } from 'react'
import { Logo, LogoMark } from '@/presentation/layout/Logo'

const FEATURES = [
  { icon: Smartphone, title: 'Visites sur le terrain', text: 'Téléphone, tablette ou ordinateur : saisie, photos et mesures au fil de la visite.' },
  { icon: ClipboardCheck, title: 'Contrôles et actions', text: 'Appréciations, constats, preuves et recommandations priorisées P1 à P4.' },
  { icon: Gauge, title: 'Capitaux et scénarios', text: 'Valeurs estimées, écarts, dommages et pertes d’exploitation calculés.' },
  { icon: FileText, title: 'Rapports Word et PDF', text: 'Rapport par site et synthèse de groupe, à partir des données du dossier.' },
]

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-app lg:grid-cols-[1.05fr_1fr] lg:max-h-dvh lg:overflow-y-auto">
      <aside className="relative hidden overflow-hidden bg-sidebar p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '44px 44px' }} />
        <div className="relative"><Logo light /></div>
        <div className="relative max-w-lg">
          <h2 className="text-4xl font-semibold leading-[1.15] tracking-tight">
            La visite de risques <span className="text-teal-accent">sans classeur Excel</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-sidebar-fg">
            Préparez, visitez, validez et publiez vos rapports depuis un navigateur.
          </p>
          <ul className="mt-10 [@media(max-height:760px)]:hidden divide-y divide-white/10 border-y border-white/10">
            {FEATURES.map(f => (
              <li key={f.title} className="flex items-start gap-4 py-4">
                <f.icon className="mt-0.5 size-5 shrink-0 text-teal-accent" strokeWidth={1.8} />
                <div>
                  <div className="text-sm font-medium">{f.title}</div>
                  <div className="mt-0.5 text-sm leading-relaxed text-sidebar-fg/80">{f.text}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative flex items-center gap-2 text-xs text-sidebar-fg/80">
          <ShieldCheck className="size-4" /> Accès individuel · permissions contrôlées côté serveur · journal d’audit
        </div>
      </aside>
      <main className="flex items-center justify-center px-5 py-4 sm:px-6">
        <div className="w-full max-w-[440px] animate-rise">
          <div className="mb-4 flex flex-col items-center gap-2 [@media(max-height:640px)]:hidden">
            <LogoMark className="size-14 drop-shadow-sm sm:size-16" />
            <span className="text-xl font-semibold tracking-tight text-fg">RISKENG</span>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
            <h1 className="text-2xl font-semibold tracking-tight text-fg">{title}</h1>
            <p className="mb-5 mt-1 text-sm leading-relaxed text-muted">{subtitle}</p>
            {children}
          </div>
        </div>
      </main>
    </div>
  )
}
