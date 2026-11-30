import { ROLE_LABEL as ROLES } from './types'

export const ROLE_LABEL = ROLES
export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'pending' | 'neutral' | 'brand'

const TZ = 'Africa/Abidjan'

export const fmtDate = (d: string | Date, opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' }) => {
  // Une date « AAAA-MM-JJ » est un jour calendaire : pas de décalage de fuseau.
  if (typeof d === 'string' && d.length === 10) return new Intl.DateTimeFormat('fr-FR', { ...opts, timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'))
  return new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, ...opts }).format(new Date(d))
}
export const fmtTime = (d: string | null | undefined) =>
  d ? new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(new Date(d)) : '—'
export const fmtDateTime = (d: string | null | undefined) => (d ? `${fmtDate(d)} · ${fmtTime(d)}` : '—')

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0]?.toUpperCase()).join('') || '?'

/** Montant en FCFA (calcul décimal côté serveur, arrondi à l'affichage). Donnée absente ≠ zéro. */
export const fmtFCFA = (v: number | string | null | undefined) =>
  v === null || v === undefined || v === '' ? 'À compléter' : `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(v))} FCFA`

export const fmtPct = (v: number | null | undefined) =>
  v === null || v === undefined ? '—' : `${new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)} %`

import type { ActionStatus, CompletenessStatus, MissionStatus, Rating, SiteStatus, VersionStatus } from './types'

export const MISSION_STATUS: Record<MissionStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: 'Brouillon', tone: 'neutral' }, ACTIVE: { label: 'En cours', tone: 'info' }, CLOSED: { label: 'Clôturée', tone: 'ok' },
}
export const SITE_STATUS: Record<SiteStatus, { label: string; tone: Tone }> = {
  PREPARATION: { label: 'Préparation', tone: 'neutral' }, IN_PROGRESS: { label: 'Visite en cours', tone: 'info' },
  SUBMITTED: { label: 'Soumis', tone: 'pending' }, TO_COMPLETE: { label: 'À compléter', tone: 'warn' },
  VALIDATED: { label: 'Validé', tone: 'ok' }, PUBLISHED: { label: 'Publié', tone: 'brand' },
}
/** Libellé de l'action qui mène à un état. */
export const TRANSITION_LABEL: Partial<Record<SiteStatus, string>> = {
  IN_PROGRESS: 'Démarrer la visite', SUBMITTED: 'Soumettre à relecture', TO_COMPLETE: 'Demander des compléments', VALIDATED: 'Valider', PUBLISHED: 'Publier',
}

export const VERSION_STATUS: Record<VersionStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: 'Brouillon', tone: 'warn' }, PUBLISHED: { label: 'Publiée', tone: 'ok' }, ARCHIVED: { label: 'Archivée', tone: 'neutral' },
}

export const RATING: Record<Rating, { label: string; tone: Tone; color: string }> = {
  NOT_VERIFIED: { label: 'Non vérifié', tone: 'neutral', color: 'var(--subtle)' },
  SATISFACTORY: { label: 'Satisfaisant', tone: 'ok', color: 'var(--ok)' },
  TO_IMPROVE: { label: 'À améliorer', tone: 'warn', color: 'var(--warn)' },
  INSUFFICIENT: { label: 'Insuffisant', tone: 'bad', color: 'var(--bad)' },
  NOT_APPLICABLE: { label: 'Non applicable', tone: 'info', color: 'var(--info)' },
}
export const COMPLETENESS: Record<CompletenessStatus, { label: string; tone: Tone }> = {
  PENDING: { label: 'En attente', tone: 'neutral' }, NA_JUSTIFIED: { label: 'N/A justifié', tone: 'info' },
  NA_ANOMALY: { label: 'Anomalie : motif manquant', tone: 'bad' }, DOCUMENTED: { label: 'Documenté', tone: 'ok' }, INCOMPLETE: { label: 'Incomplet', tone: 'warn' },
}
export const PRIORITY_COLOR: Record<string, string> = { P1: 'var(--p1)', P2: 'var(--p2)', P3: 'var(--p3)', P4: 'var(--p4)' }

export const ACTION_STATUS: Record<ActionStatus, { label: string; tone: Tone }> = {
  OPEN: { label: 'Ouverte', tone: 'info' }, IN_PROGRESS: { label: 'En cours', tone: 'brand' }, BLOCKED: { label: 'Bloquée', tone: 'warn' },
  CLOSED_VERIFIED: { label: 'Clôturée (vérifiée)', tone: 'ok' }, CANCELLED: { label: 'Annulée', tone: 'neutral' },
}
export const PRIORITY_LABEL: Record<string, string> = { P1: 'P1 · rouge', P2: 'P2 · orange', P3: 'P3 · jaune', P4: 'P4 · bleu' }
export const P1_MISSING_LABEL: Record<string, string> = { p1_measure: 'mesure conservatoire', p1_recipient: 'destinataire', p1_notified_at: 'heure' }
