import { beforeEach, describe, expect, it, vi } from 'vitest'

const calls: { method: string; path: string; headers?: Record<string, string> }[] = []
let network = true
vi.mock('../api', () => {
  class ApiError extends Error { status: number; constructor(status: number) { super('x'); this.status = status } }
  const go = (method: string) => async (path: string, ...rest: unknown[]) => {
    if (!network) throw new ApiError(0)
    const headers = (rest.length === 2 ? rest[1] : rest[0]) as Record<string, string> | undefined
    calls.push({ method, path, headers })
    return { ok: true }
  }
  return { ApiError, api: { post: go('POST'), patch: go('PATCH'), del: go('DELETE') } }
})

const loadFresh = async () => { vi.resetModules(); return import('../offlineWrites') }
const op = (phase: 1 | 3, method: 'POST' | 'PATCH' | 'DELETE', path: string) => ({ phase, method, path, siteId: 's1', label: path })

describe('écritures hors connexion', () => {
  beforeEach(() => { calls.length = 0; network = true; vi.stubGlobal('navigator', { onLine: true }) })

  it('envoie tout de suite quand le réseau est là, avec un identifiant de mutation', async () => {
    const w = await loadFresh()
    const r = await w.writeOrQueue(op(1, 'POST', '/inspection/zones/'), () => {})
    expect(r.sent).toBe(true)
    expect(calls).toHaveLength(1)
    expect(calls[0].headers?.['X-Client-Mutation']).toMatch(/^[0-9a-f-]{36}$/)
    expect(w.pendingWrites()).toBe(0)
  })

  it('met en file hors connexion, applique l’affichage optimiste, puis renvoie dans l’ordre par phase', async () => {
    const w = await loadFresh()
    network = false
    let shown = 0
    for (const o of [op(3, 'POST', '/actions/'), op(1, 'POST', '/inspection/zones/'), op(1, 'PATCH', '/inspection/measurements/m1/')]) {
      expect((await w.writeOrQueue(o, () => { shown++ })).sent).toBe(false)
    }
    expect([w.pendingWrites(), shown]).toEqual([3, 3])
    expect(await w.flushWrites(1)).toBe(false)             // réseau toujours coupé : rien n'est perdu
    expect(w.pendingWrites()).toBe(3)
    network = true
    expect(await w.flushWrites(1)).toBe(true)
    expect(calls.map(c => c.path)).toEqual(['/inspection/zones/', '/inspection/measurements/m1/'])
    expect(w.pendingWrites()).toBe(1)                       // l'action attend la phase 3 (après les contrôles)
    expect(await w.flushWrites(3)).toBe(true)
    expect(calls.at(-1)?.path).toBe('/actions/')
    expect(w.pendingWrites()).toBe(0)
  })

  it('garde l’ordre : tant que la file n’est pas vide, les nouvelles écritures y passent aussi', async () => {
    const w = await loadFresh()
    network = false
    await w.writeOrQueue(op(1, 'POST', '/inspection/zones/'), () => {})
    network = true
    const r = await w.writeOrQueue(op(1, 'PATCH', '/inspection/measurements/m1/'), () => {})
    expect(r.sent).toBe(false)
    expect(calls).toHaveLength(0)
  })
})
