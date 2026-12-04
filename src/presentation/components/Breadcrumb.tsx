import { Link, useRouterState } from '@tanstack/react-router'
import { ChevronRight, Home } from 'lucide-react'

interface RouteMeta { section: string; title: string; parent?: { label: string; path: string } }

const ROUTE_LABELS: Record<string, RouteMeta> = {
  '/users': { section: 'Administration', title: 'Utilisateurs' },
  '/missions': { section: 'Missions', title: 'Missions' },
  '/actions': { section: 'Missions', title: 'Actions' },
  '/dossiers': { section: 'Missions', title: 'Mes dossiers' },
  '/annuaire/sites': { section: 'Annuaire', title: 'Établissements' },
  '/annuaire/organisations': { section: 'Annuaire', title: 'Organisations' },
  '/rh': { section: 'Ressources humaines', title: 'Tableau de bord RH' },
  '/rh/etablissements': { section: 'Ressources humaines', title: 'Sites de l’entreprise' },
  '/rh/rapports': { section: 'Ressources humaines', title: 'Rapports publiés' },
  '/rh/actions': { section: 'Ressources humaines', title: 'Plan d’actions' },
  '/rh/employes': { section: 'Ressources humaines', title: 'Employés' },
  '/rh/import': { section: 'Ressources humaines', title: 'Importer des employés' },
  '/rh/acces': { section: 'Ressources humaines', title: 'Accès RH' },
  '/mon-espace': { section: 'Mon espace', title: 'Mes informations' },
  '/catalogue': { section: 'Catalogue', title: 'Catalogue de contrôles' },
  '/catalogue/import': { section: 'Catalogue', title: 'Import du classeur', parent: { label: 'Catalogue de contrôles', path: '/catalogue' } },
  '/formules': { section: 'Catalogue', title: 'Formules et barèmes' },
  '/qualite': { section: 'Missions', title: 'Contrôle qualité' },
  '/rapports': { section: 'Missions', title: 'Rapports' },
  '/modeles': { section: 'Catalogue', title: 'Modèles de rapport' },
  '/audit': { section: 'Administration', title: 'Journal d’audit' },
  '/profile': { section: 'Compte', title: 'Mon profil' },
}

/** Fil d'Ariane — même composition que le template (Accueil › Section › Page). */
export function Breadcrumb() {
  const pathname = useRouterState().location.pathname
  if (pathname === '/' || pathname === '') return null
  const clean = pathname.replace(/\/$/, '')
  const parentMeta = clean.startsWith('/rapports/') ? { section: 'Missions', title: 'Rapport', parent: { label: 'Rapports', path: '/rapports' } }
    : /^\/dossiers\/[^/]+\/calculs$/.test(clean) ? { section: 'Missions', title: 'Capitaux et scénarios', parent: { label: 'Mes dossiers', path: '/dossiers' } }
    : /^\/dossiers\/[^/]+\/saisie$/.test(clean) ? { section: 'Missions', title: 'Saisie de la visite', parent: { label: 'Mes dossiers', path: '/dossiers' } }
    : clean.startsWith('/missions/') ? { section: 'Missions', title: 'Détail de la mission', parent: { label: 'Missions', path: '/missions' } }
    : clean.startsWith('/dossiers/') ? { section: 'Missions', title: 'Dossier de site', parent: { label: 'Mes dossiers', path: '/dossiers' } } : undefined
  const meta = ROUTE_LABELS[clean] ?? parentMeta ?? { section: 'Page', title: pathname.split('/').filter(Boolean).pop() ?? 'Page' }
  const chip = 'rounded border border-slate-200/60 bg-slate-100/80 px-1.5 py-0.5 font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
  return (
    <nav aria-label="Fil d'Ariane" className="mb-3 flex items-center gap-1.5 px-1 text-xs text-slate-500 dark:text-slate-400">
      <Link to="/" className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-sky-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-sky-400">
        <Home className="size-3.5 text-sky-600 dark:text-sky-400" /><span>Accueil</span>
      </Link>
      <ChevronRight className="size-3.5 shrink-0 text-slate-400" />
      {meta.parent
        ? <Link to={meta.parent.path} className={`${chip} transition-colors hover:bg-slate-200 hover:text-sky-600`}>{meta.parent.label}</Link>
        : <span className={chip}>{meta.section}</span>}
      <ChevronRight className="size-3.5 shrink-0 text-slate-400" />
      <span className="max-w-[280px] truncate font-bold text-sky-700 dark:text-sky-300">{meta.title}</span>
    </nav>
  )
}
