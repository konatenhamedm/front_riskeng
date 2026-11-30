/**
 * Hors connexion : le cache des requêtes de saisie est conservé dans le coffre chiffré et restauré au déverrouillage.
 * « Rendre disponible hors connexion » précharge un dossier complet (contrôles, preuves, zones, actions, miniatures).
 * Périmètre : consultation + saisie des contrôles + photos/pièces. La création d'actions, de zones ou de mesures exige le réseau.
 */
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { QueryClient } from '@tanstack/react-query'
import { api, blobFallback } from './api'
import { fieldQueries } from './fieldQueries'
import { initOfflineWrites } from './offlineWrites'
import { vault } from './vault'
import type { Evidence } from './types'

const ROOTS = new Set(['dossier', 'controls', 'summary', 'evidence', 'zones', 'actions', 'mission-sites'])
interface Cached { key: unknown[]; data: unknown; at: number }
export interface OfflineInfo { at: number; controls: number; photos: number }

const hashKey = (key: unknown[]) => JSON.stringify(key)
let started = false

/** À appeler une fois : persiste chiffré chaque réponse utile, restaure à chaque déverrouillage. */
export function startOfflineCache(qc: QueryClient) {
  if (started) return
  started = true
  initOfflineWrites(qc)
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  qc.getQueryCache().subscribe(ev => {
    if (!vault.unlocked || ev.type !== 'updated' || ev.action.type !== 'success') return
    const key = ev.query.queryKey as unknown[]
    if (!ROOTS.has(String(key[0]))) return
    const h = hashKey(key)
    clearTimeout(timers.get(h))
    timers.set(h, setTimeout(() => { void vault.setJson(`q:${h}`, { key, data: ev.query.state.data, at: Date.now() } satisfies Cached) }, 400))
  })
  vault.onUnlock(async () => {
    for (const n of await vault.names('q:')) {
      const c = await vault.getJson<Cached>(n)
      if (c && qc.getQueryData(c.key) === undefined) qc.setQueryData(c.key, c.data, { updatedAt: c.at })
    }
  })
  blobFallback.get = async path => (/^\/evidence\/[^/]+\/thumbnail\/$/.test(path) ? vault.getBlob(`thumb:${path.split('/')[2]}`) : null)
}

/** Précharge tout ce qu'il faut pour travailler le dossier sans réseau. */
export async function makeAvailableOffline(qc: QueryClient, siteId: string, onStep?: (label: string) => void): Promise<OfflineInfo> {
  if (!vault.unlocked) throw new Error('Déverrouillez le mode hors connexion (mot de passe) pour conserver le dossier sur cet appareil.')
  const q = fieldQueries(siteId)
  onStep?.('Dossier et contrôles…')
  const f = { staleTime: 0 }
  const [, controls, , evidences] = await Promise.all([
    qc.fetchQuery({ ...q.dossier, ...f }), qc.fetchQuery({ ...q.controls, ...f }), qc.fetchQuery({ ...q.summary, ...f }),
    qc.fetchQuery({ ...q.evidences, ...f }), qc.fetchQuery({ ...q.zones, ...f }), qc.fetchQuery({ ...q.actions, ...f }),
  ]).then(r => [r[0], r[1], r[2], r[3]] as const)
  onStep?.('Miniatures des photos…')
  let photos = 0
  for (const e of evidences.filter(x => x.is_image)) {
    try { await vault.setBlob(`thumb:${e.id}`, await fetchBlob(`/evidence/${e.id}/thumbnail/`)); photos++ } catch { /* miniature indisponible : non bloquant */ }
  }
  const info = { at: Date.now(), controls: controls.length, photos }
  await vault.setJson(`ready:${siteId}`, info)
  notify()
  return info
}

async function fetchBlob(path: string): Promise<Blob> { const u = await api.blobUrl(path); const b = await (await fetch(u)).blob(); URL.revokeObjectURL(u); return b }

const subs = new Set<() => void>()
const notify = () => subs.forEach(s => s())

/** Date de dernière préparation hors connexion d'un dossier (null si jamais). */
export function useOfflineInfo(siteId: string): OfflineInfo | null {
  const [info, setInfo] = useState<OfflineInfo | null>(null)
  const unlocked = useSyncExternalStore(vault.subscribe, () => vault.unlocked)
  useEffect(() => {
    let live = true
    const load = () => { if (unlocked) void vault.getJson<OfflineInfo>(`ready:${siteId}`).then(i => { if (live) setInfo(i) }) }
    load(); subs.add(load)
    return () => { live = false; subs.delete(load) }
  }, [siteId, unlocked])
  return info
}
