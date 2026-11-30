import { API_URL } from './api'

/** Les médias (logos, photos) sont servis par le backend : l'API renvoie des chemins relatifs (/media/...). */
export function mediaUrl(p: string | null | undefined): string | undefined {
  if (!p) return undefined
  if (/^https?:\/\//.test(p)) return p
  return new URL(p, new URL(API_URL, location.href).origin).toString()
}
