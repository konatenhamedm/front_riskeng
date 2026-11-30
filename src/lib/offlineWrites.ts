/**
 * Écritures hors connexion : création de zones, de mesures et d'actions (et modification/suppression de mesures).
 * L'objet est créé avec un UUID choisi par l'appareil — le serveur l'accepte tel quel — donc tout ce qui s'y rapporte ensuite
 * (changer la zone d'un contrôle, éditer la mesure) fonctionne avant même la synchronisation. Rejouable : X-Client-Mutation + id.
 *
 * Ordre de renvoi (flush de fieldSync) : phase 1 (zones, mesures) → modifications de contrôles → phase 3 (actions, qui lisent les priorités) → pièces.
 */
import type { QueryClient } from '@tanstack/react-query'
import { api, ApiError } from './api'
import { vault } from './vault'
import type { Action, Control, Measurement, Zone } from './types'

export interface WriteOp { id: string; phase: 1 | 3; method: 'POST' | 'PATCH' | 'DELETE'; path: string; body?: unknown; siteId: string; label: string }

let queue: WriteOp[] = []
let qc: QueryClient | null = null
const listeners = new Set<() => void>()
const failures = new Set<(m: string) => void>()
const emit = () => listeners.forEach(l => l())
const persist = () => { void vault.setJson('writes', queue) }

export const initOfflineWrites = (client: QueryClient) => { qc = client }
export const pendingWrites = () => queue.length
export const onWritesChange = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
export const onWriteFailed = (f: (m: string) => void) => { failures.add(f); return () => { failures.delete(f) } }

export async function hydrateWrites() {
  const stored = (await vault.getJson<WriteOp[]>('writes')) ?? []
  const known = new Set(queue.map(o => o.id))
  queue = [...stored.filter(o => !known.has(o.id)), ...queue]
  emit()
}

const send = (op: WriteOp): Promise<unknown> => {
  const h = { 'X-Client-Mutation': op.id }
  return op.method === 'POST' ? api.post(op.path, op.body, h) : op.method === 'PATCH' ? api.patch(op.path, op.body, h) : api.del(op.path, h)
}
const refreshSite = (siteId: string) => ['zones', 'controls', 'summary', 'actions', 'action-summary'].forEach(k => qc?.invalidateQueries({ queryKey: k === 'actions' ? ['actions'] : [k, siteId] }))

/**
 * Envoie l'écriture tout de suite si possible ; sinon (réseau coupé, ou file non vide pour garder l'ordre) la met en file.
 * `optimistic` met à jour l'affichage dans les deux cas où l'écriture n'est pas encore confirmée.
 * Retourne `{ sent: true, data }` (réponse du serveur) ou `{ sent: false }` si l'écriture est en attente.
 */
export async function writeOrQueue<T = unknown>(op: Omit<WriteOp, 'id'>, optimistic: () => void): Promise<{ sent: boolean; data?: T }> {
  const full: WriteOp = { ...op, id: crypto.randomUUID() }
  const enqueue = () => { queue.push(full); persist(); emit(); optimistic(); return { sent: false } }
  if (!navigator.onLine || queue.length) return enqueue()
  try { const data = (await send(full)) as T; optimistic(); refreshSite(op.siteId); return { sent: true, data } }
  catch (e) {
    if (e instanceof ApiError && e.status === 0) return enqueue()
    throw e                                                                                  // refus du serveur : l'utilisateur doit le voir tout de suite
  }
}

/** Renvoie les écritures de la phase demandée, dans l'ordre. Faux si le réseau est coupé (reprise plus tard). */
export async function flushWrites(phase: 1 | 3): Promise<boolean> {
  for (const op of queue.filter(o => o.phase === phase)) {
    try { await send(op) }
    catch (e) {
      if (e instanceof ApiError && e.status === 0) return false
      failures.forEach(f => f(`« ${op.label} » refusé à la synchronisation : ${e instanceof Error ? e.message : 'erreur'}`))   // abandonné, signalé
    }
    queue = queue.filter(o => o.id !== op.id); persist(); emit(); refreshSite(op.siteId)
  }
  return true
}

/* ───────── Mises à jour optimistes de l'affichage ───────── */
const patchControls = (siteId: string, f: (c: Control) => Control) => qc?.setQueryData<Control[]>(['controls', siteId], l => l?.map(f))

export const optimistic = {
  zone: (z: Zone) => () => qc?.setQueryData<Zone[]>(['zones', z.mission_site], l => [...(l ?? []), z].sort((a, b) => a.name.localeCompare(b.name))),
  addMeasurement: (siteId: string, m: Measurement) => () => patchControls(siteId, c => c.id === m.control ? { ...c, measurements: [...c.measurements, m] } : c),
  editMeasurement: (siteId: string, id: string, f: Partial<Measurement>) => () => patchControls(siteId, c => ({ ...c, measurements: c.measurements.map(m => m.id === id ? { ...m, ...f } : m) })),
  removeMeasurement: (siteId: string, id: string) => () => patchControls(siteId, c => ({ ...c, measurements: c.measurements.filter(m => m.id !== id) })),
  action: (siteId: string, a: Partial<Action>) => () => qc?.setQueryData<{ results: Action[] }>(['actions', 'site', siteId], l => ({ ...(l ?? {}), results: [...(l?.results ?? []), a as Action] })),
}
