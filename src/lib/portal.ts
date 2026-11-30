/** Portail client externe : appels publics (sans compte). Jeton du lien + code d'accès transmis séparément. */
import { API_URL, ApiError } from './api'

export interface PortalInfo {
  title: string; reference: string; site: string | null; kind: 'SITE' | 'GROUP'; edition: number; is_partial: boolean
  published_at: string; formats: ('PDF' | 'DOCX')[]; encrypted_pdf: boolean; expires_at: string; downloads_left: number; recipient: string
}

async function post(path: string, body: unknown): Promise<Response> {
  const res = await fetch(`${API_URL}/portal/${path}/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null))
  return res
}

export const portal = {
  async open(token: string, code: string): Promise<PortalInfo> { return (await post('open', { token, code })).json() },
  async download(token: string, code: string, fmt: 'PDF' | 'DOCX', filename: string) {
    const url = URL.createObjectURL(await (await post('download', { token, code, fmt })).blob())
    const a = Object.assign(document.createElement('a'), { href: url, download: filename })
    a.click()
    URL.revokeObjectURL(url)
  },
}
