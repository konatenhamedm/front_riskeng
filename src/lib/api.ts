export const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000/api/v1'

const ACCESS = 'rg_access'
const REFRESH = 'rg_refresh'

export const tokens = {
  get access() { try { return localStorage.getItem(ACCESS) } catch { return null } },
  get refresh() { try { return localStorage.getItem(REFRESH) } catch { return null } },
  set(access: string, refresh?: string) {
    try {
      localStorage.setItem(ACCESS, access)
      if (refresh) localStorage.setItem(REFRESH, refresh)
    } catch { /* stockage indisponible */ }
  },
  clear() { try { localStorage.removeItem(ACCESS); localStorage.removeItem(REFRESH) } catch { /* noop */ } },
}

export class ApiError extends Error {
  status: number
  code?: string
  fields: Record<string, string[]>
  data: any
  constructor(status: number, data: any) {
    const fields: Record<string, string[]> = {}
    let message = 'Une erreur est survenue.'
    if (data && typeof data === 'object') {
      if (typeof data.detail === 'string') message = data.detail
      for (const [k, v] of Object.entries(data)) {
        if (k === 'detail' || k === 'code') continue
        if (Array.isArray(v) && v.every(x => typeof x === 'string')) fields[k] = v as string[]
        else if (typeof v === 'string') fields[k] = [v]
      }
      if (!data.detail) {
        const first = Object.entries(fields)[0]
        if (first) message = first[0] === 'non_field_errors' ? first[1][0] : `${first[0]} : ${first[1][0]}`
      }
    } else if (status === 0) message = 'Impossible de joindre le serveur.'
    super(message)
    this.status = status
    this.code = data?.code
    this.fields = fields
    this.data = data
  }
}

let refreshing: Promise<boolean> | null = null
async function refreshAccess(): Promise<boolean> {
  if (!tokens.refresh) return false
  refreshing ??= fetch(`${API_URL}/auth/token/refresh/`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh: tokens.refresh }),
  })
    .then(async r => {
      if (!r.ok) return false
      const d = await r.json()
      tokens.set(d.access, d.refresh)
      return true
    })
    .catch(() => false)
    .finally(() => { refreshing = null })
  return refreshing
}

/** Repli hors connexion pour les fichiers protégés (miniatures de preuves) : branché par lib/offline.ts. */
export const blobFallback = { get: async (_path: string): Promise<Blob | null> => null }

export const onSessionExpired = { handler: () => {} }

async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const isForm = init.body instanceof FormData
  const headers: Record<string, string> = { ...(isForm ? {} : { 'Content-Type': 'application/json' }), ...(init.headers as any) }
  if (tokens.access) headers.Authorization = `Bearer ${tokens.access}`

  let res: Response
  try { res = await fetch(`${API_URL}${path}`, { ...init, headers }) }
  catch { throw new ApiError(0, null) }

  if (res.status === 401 && retry && !path.startsWith('/auth/login') && (await refreshAccess())) {
    return request<T>(path, init, false)
  }
  if (res.status === 401 && !path.startsWith('/auth/login')) {
    tokens.clear()
    onSessionExpired.handler()
  }
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null))
  if (res.status === 204) return undefined as T
  return res.json()
}

export type Params = Record<string, string | number | boolean | null | undefined>
export const qs = (p?: Params) => {
  if (!p) return ''
  const e = Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== '')
  return e.length ? '?' + new URLSearchParams(e.map(([k, v]) => [k, String(v)])).toString() : ''
}

export const api = {
  get: <T>(path: string, params?: Params) => request<T>(path + qs(params)),
  post: <T>(path: string, body?: unknown, headers?: Record<string, string>) =>
    request<T>(path, { method: 'POST', body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body), headers }),
  patch: <T>(path: string, body: unknown, headers?: Record<string, string>) => request<T>(path, { method: 'PATCH', body: JSON.stringify(body), headers }),
  /** Fichier protégé (aperçu, pièce) : récupéré avec le jeton puis exposé en URL locale. */
  async blobUrl(path: string): Promise<string> {
    const headers: Record<string, string> = tokens.access ? { Authorization: `Bearer ${tokens.access}` } : {}
    let res: Response
    try { res = await fetch(`${API_URL}${path}`, { headers }) }
    catch {
      const cached = await blobFallback.get(path)
      if (cached) return URL.createObjectURL(cached)
      throw new ApiError(0, null)
    }
    if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null))
    return URL.createObjectURL(await res.blob())
  },
  del: <T = void>(path: string, headers?: Record<string, string>) => request<T>(path, { method: 'DELETE', headers }),
  async download(path: string, params: Params, filename: string) {
    const headers: Record<string, string> = tokens.access ? { Authorization: `Bearer ${tokens.access}` } : {}
    const res = await fetch(`${API_URL}${path}${qs(params)}`, { headers })
    if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null))
    const url = URL.createObjectURL(await res.blob())
    const a = Object.assign(document.createElement('a'), { href: url, download: filename })
    a.click()
    URL.revokeObjectURL(url)
  },
}

export interface Page<T> { count: number; next: string | null; previous: string | null; results: T[] }
