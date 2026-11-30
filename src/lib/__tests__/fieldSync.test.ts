import { beforeEach, describe, expect, it, vi } from 'vitest'

const store: Record<string, string> = {}
vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v }, removeItem: (k: string) => { delete store[k] } })

const jobs = new Map<string, unknown>()
vi.mock('../outbox', () => ({
  outbox: { put: async (j: { id: string }) => { jobs.set(j.id, j) }, remove: async (id: string) => { jobs.delete(id) }, all: async () => [...jobs.values()] },
}))
vi.mock('../api', async () => {
  const actual = await vi.importActual<typeof import('../api')>('../api')
  return { ...actual, api: { patch: vi.fn(), post: vi.fn() } }
})

import { api, ApiError } from '../api'
import { flush, hasPendingFor, onConflict, onControlSaved, queuePatch, queueUpload, pendingCount } from '../fieldSync'
import type { Control } from '../types'

const ctl = (over: Partial<Control> = {}) => ({ id: 'c1', mission_site: 's1', version: 1, ...over }) as Control
const patch = api.patch as unknown as ReturnType<typeof vi.fn>
const post = api.post as unknown as ReturnType<typeof vi.fn>
const offline = () => new ApiError(0, null)

beforeEach(() => { for (const k of Object.keys(store)) delete store[k]; jobs.clear(); patch.mockReset(); post.mockReset() })

describe('envoi des modifications de contrôle', () => {
  it('envoie la version de base et un identifiant de mutation, puis vide la file', async () => {
    patch.mockResolvedValue(ctl({ version: 2 }))
    const saved = vi.fn(); const off = onControlSaved(saved)
    queuePatch(ctl(), { finding: 'RAS' })
    await flush()
    expect(patch).toHaveBeenCalledTimes(1)
    const [url, body, headers] = patch.mock.calls[0]
    expect(url).toBe('/inspection/controls/c1/')
    expect(body).toEqual({ version: 1, finding: 'RAS' })
    expect(headers['X-Client-Mutation']).toMatch(/^[0-9a-f-]{36}$/)
    expect(saved).toHaveBeenCalledOnce()
    expect(pendingCount()).toBe(0)
    off()
  })

  it('réseau coupé : la saisie reste en file puis est renvoyée avec le MÊME identifiant (sans doublon)', async () => {
    patch.mockRejectedValueOnce(offline()).mockResolvedValueOnce(ctl({ version: 2 }))
    queuePatch(ctl(), { finding: 'Constat' })
    await flush()
    expect(hasPendingFor('c1')).toBe(true)          // « À renvoyer »
    await flush()                                    // retour de la connexion
    expect(patch).toHaveBeenCalledTimes(2)
    expect(patch.mock.calls[1][2]['X-Client-Mutation']).toBe(patch.mock.calls[0][2]['X-Client-Mutation'])
    expect(patch.mock.calls[1][1]).toEqual(patch.mock.calls[0][1])
    expect(hasPendingFor('c1')).toBe(false)
  })

  it('plusieurs modifications hors connexion sont fusionnées en un seul envoi', async () => {
    patch.mockRejectedValueOnce(offline()).mockResolvedValue(ctl({ version: 2 }))
    queuePatch(ctl(), { rating: 'SATISFACTORY' })
    await flush()
    queuePatch(ctl(), { finding: 'OK', rating: 'TO_IMPROVE' })
    await flush()
    const last = patch.mock.calls.at(-1)!
    expect(last[1]).toEqual({ version: 1, rating: 'TO_IMPROVE', finding: 'OK' })
  })

  it('une saisie arrivée pendant un envoi est renvoyée ensuite depuis la nouvelle version', async () => {
    let release!: (c: Control) => void
    patch.mockImplementationOnce(() => new Promise<Control>(r => { release = r })).mockResolvedValueOnce(ctl({ version: 3 }))
    queuePatch(ctl(), { finding: 'A' })
    await Promise.resolve()
    queuePatch(ctl(), { finding: 'AB' })             // frappe pendant l'envoi
    release(ctl({ version: 2 }))
    await flush()
    expect(patch).toHaveBeenCalledTimes(2)
    expect(patch.mock.calls[1][1]).toEqual({ version: 2, finding: 'AB' })
    expect(pendingCount()).toBe(0)
  })

  it('conflit 409 : la file est vidée et l’arbitrage reçoit ma saisie et l’état du serveur', async () => {
    const current = ctl({ version: 5, finding: 'Version serveur' })
    patch.mockRejectedValueOnce(new ApiError(409, { code: 'concurrent_modification', detail: 'Modifié', current }))
    const seen = vi.fn(); const off = onConflict(seen)
    queuePatch(ctl(), { finding: 'Ma version' })
    await flush()
    expect(seen).toHaveBeenCalledWith({ controlId: 'c1', mine: { finding: 'Ma version' }, current })
    expect(pendingCount()).toBe(0)
    off()
  })
})

describe('envoi des photos', () => {
  const job = { siteId: 's1', file: new Blob(['x'], { type: 'image/jpeg' }), filename: 'p.jpg', kind: 'DIRECT_OBSERVATION', caption: 'Centrale', zone: null, restricted: false, controls: ['c1'], takenAt: '2027-01-20T10:00:00Z' }

  it('coupure pendant l’envoi puis relance : même client_uuid, la photo n’est retirée qu’après confirmation', async () => {
    post.mockRejectedValueOnce(offline()).mockResolvedValueOnce({ id: 'e1' })
    queueUpload(job)
    await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(1))
    await new Promise(r => setTimeout(r, 0))
    expect(jobs.size).toBe(1)                        // conservée localement après l'échec réseau
    await flush()
    expect(post).toHaveBeenCalledTimes(2)
    const ids = post.mock.calls.map(c => (c[1] as FormData).get('client_uuid'))
    expect(ids[0]).toBe(ids[1])                      // R03 : une seule preuve côté serveur
    expect((post.mock.calls[1][1] as FormData).getAll('controls')).toEqual(['c1'])
    expect(jobs.size).toBe(0)
  })

  it('un refus définitif du serveur retire la pièce de la file (pas de boucle infinie)', async () => {
    post.mockRejectedValueOnce(new ApiError(400, { detail: 'Type de fichier non autorisé', code: 'invalid_file_type' }))
    queueUpload(job)
    await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(1))
    await new Promise(r => setTimeout(r, 0))
    expect(jobs.size).toBe(0)
    expect(post).toHaveBeenCalledTimes(1)
  })
})
