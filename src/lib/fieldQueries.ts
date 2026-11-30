/** Requêtes d'un dossier de visite — partagées par l'écran de saisie et le « téléchargement hors connexion » (une seule définition). */
import { api } from './api'
import type { Action, Control, Evidence, MissionSite, SummaryResponse, Zone } from './types'

export const fieldQueries = (id: string) => ({
  dossier: { queryKey: ['dossier', id], queryFn: () => api.get<MissionSite>(`/mission-sites/${id}/`) },
  controls: { queryKey: ['controls', id], queryFn: () => api.get<Control[]>('/inspection/controls/', { mission_site: id }) },
  summary: { queryKey: ['summary', id], queryFn: () => api.get<SummaryResponse>('/inspection/controls/summary/', { mission_site: id }) },
  evidences: { queryKey: ['evidence', id], queryFn: () => api.get<Evidence[]>('/evidence/', { mission_site: id }) },
  zones: { queryKey: ['zones', id], queryFn: () => api.get<Zone[]>('/inspection/zones/', { mission_site: id }) },
  actions: { queryKey: ['actions', 'site', id], queryFn: () => api.get<{ results: Action[] }>('/actions/', { mission_site: id, page_size: 200 }) },
})
