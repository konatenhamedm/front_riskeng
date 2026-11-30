import { BookOpenCheck, Briefcase, Calculator, ShieldCheck, FileCog, FileText, ListTodo, Building2, FileSpreadsheet, FolderOpen, LayoutDashboard, MapPinned, ScrollText, UserCog, type LucideIcon } from 'lucide-react'
import type { Role } from '@/lib/types'

export interface NavItem { label: string; to: string; icon: LucideIcon; roles: Role[] }
export interface NavGroup { title: string; items: NavItem[] }

const ALL: Role[] = ['ADMIN', 'REVIEWER', 'ENGINEER']
const REVIEW: Role[] = ['ADMIN', 'REVIEWER']

/** Les entrées s'ajoutent au fil des étapes (docs/03-PLAN-ETAPES.md) : Missions, Sites, Actions, Rapports… */
export const NAV: NavGroup[] = [
  { title: '', items: [{ label: 'Tableau de bord', to: '/', icon: LayoutDashboard, roles: ALL }] },
  {
    title: 'Missions',
    items: [
      { label: 'Missions', to: '/missions', icon: Briefcase, roles: ALL },
      { label: 'Mes dossiers', to: '/dossiers', icon: FolderOpen, roles: ALL },
      { label: 'Actions', to: '/actions', icon: ListTodo, roles: ALL },
      { label: 'Rapports', to: '/rapports', icon: FileText, roles: ALL },
      { label: 'Contrôle qualité', to: '/qualite', icon: ShieldCheck, roles: ALL },
    ],
  },
  {
    title: 'Annuaire',
    items: [
      { label: 'Établissements', to: '/annuaire/sites', icon: MapPinned, roles: REVIEW },
      { label: 'Organisations', to: '/annuaire/organisations', icon: Building2, roles: REVIEW },
    ],
  },
  {
    title: 'Catalogue',
    items: [
      { label: 'Catalogue de contrôles', to: '/catalogue', icon: BookOpenCheck, roles: REVIEW },
      { label: 'Import du classeur', to: '/catalogue/import', icon: FileSpreadsheet, roles: ['ADMIN'] },
      { label: 'Formules et barèmes', to: '/formules', icon: Calculator, roles: REVIEW },
      { label: 'Modèles de rapport', to: '/modeles', icon: FileCog, roles: REVIEW },
    ],
  },
  { title: 'Administration', items: [
    { label: 'Utilisateurs', to: '/users', icon: UserCog, roles: REVIEW },
    { label: 'Journal d’audit', to: '/audit', icon: ScrollText, roles: ['ADMIN'] },
  ] },
]
