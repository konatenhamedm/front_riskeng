/**
 * Envoi fiable de la saisie terrain.
 * - Modifications de contrôle : fusionnées par contrôle, envoyées avec un identifiant de mutation (rejeu sans doublon) ;
 *   conservées chiffrées dans le coffre (lib/vault.ts) tant qu'elles n'ont pas été reçues par le serveur.
 * - Photos / pièces : conservées dans IndexedDB avec leur client_uuid (idempotence R03) jusqu'à confirmation.
 * - État affiché : « Enregistré » · « En cours » · « À renvoyer ».
 */
import { useSyncExternalStore } from 'react'
import { api, ApiError } from './api'
import { outbox, type UploadJob } from './outbox'
import { flushWrites, hydrateWrites, onWriteFailed, onWritesChange, pendingWrites } from './offlineWrites'
import { vault } from './vault'
import type { Control, Evidence } from './types'

const KEY = 'rg_patch_outbox'
interface PendingPatch { controlId: string; siteId: string; mutationId: string; version: number; fields: Record<string, unknown> }
export interface Conflict { controlId: string; mine: Record<string, unknown>; current: Control }

const uuid = () => crypto.randomUUID()
let sending = 0
let uploadsPending = 0
let flushing: Promise<void> | null = null
const listeners = new Set<() => void>()
const events = { saved: new Set<(c: Control) => void>(), uploaded: new Set<(e: Evidence, siteId: string) => void>(), conflict: new Set<(c: Conflict) => void>(), failed: new Set<(m: string) => void>() }
const emit = () => listeners.forEach(l => l())

/** Modifications en attente : en mémoire, et persistées CHIFFRÉES dans le coffre dès qu'il est déverrouillé. */
let patches: Record<string, PendingPatch> = {}
function readPatches(): Record<string, PendingPatch> { return patches }
function writePatches(p: Record<string, PendingPatch>) { patches = p; void vault.setJson('patches', p); emit() }

/** Après déverrouillage : récupère les envois restés en attente (et migre l'ancien stockage non chiffré). */
export async function hydratePending() {
  const stored = (await vault.getJson<Record<string, PendingPatch>>('patches')) ?? {}
  let legacy: Record<string, PendingPatch> = {}
  try { legacy = JSON.parse(localStorage.getItem(KEY) ?? '{}'); localStorage.removeItem(KEY) } catch { /* noop */ }
  patches = { ...stored, ...legacy, ...patches }
  if (Object.keys(legacy).length) void vault.setJson('patches', patches)
  await hydrateWrites()
  const jobs = await outbox.all()
  uploadsPending = jobs.length
  emit()
  if (jobs.length || Object.keys(patches).length || pendingWrites()) void flush()
}

export type SyncState = 'saved' | 'saving' | 'resend'
const snapshot = (): SyncState => sending > 0 ? 'saving' : (Object.keys(readPatches()).length + uploadsPending + pendingWrites() > 0 ? 'resend' : 'saved')
let last: SyncState = 'saved'
const getSnapshot = () => (last = snapshot())
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
export const useSyncState = () => useSyncExternalStore(subscribe, getSnapshot)

export const onControlSaved = (f: (c: Control) => void) => { events.saved.add(f); return () => { events.saved.delete(f) } }
export const onEvidenceUploaded = (f: (e: Evidence, siteId: string) => void) => { events.uploaded.add(f); return () => { events.uploaded.delete(f) } }
export const onConflict = (f: (c: Conflict) => void) => { events.conflict.add(f); return () => { events.conflict.delete(f) } }
export const onFailed = (f: (m: string) => void) => { events.failed.add(f); return () => { events.failed.delete(f) } }

/** Met une modification en file (fusionnée avec la précédente du même contrôle) puis tente l'envoi. */
export function queuePatch(control: Control, fields: Record<string, unknown>) {
  const all = readPatches()
  const prev = all[control.id]
  all[control.id] = prev
    ? { ...prev, fields: { ...prev.fields, ...fields } }                       // même version de base, même identifiant : rejouable
    : { controlId: control.id, siteId: control.mission_site, mutationId: uuid(), version: control.version, fields }
  writePatches(all)
  void flush()
}

export function queueUpload(job: Omit<UploadJob, 'id'>) {
  const full: UploadJob = { ...job, id: uuid() }
  uploadsPending++
  emit()
  void outbox.put(full).then(() => flush())
}

export const pendingCount = () => Object.keys(readPatches()).length
export const hasPendingFor = (controlId: string) => !!readPatches()[controlId]

async function sendPatch(p: PendingPatch) {
  sending++; emit()
  try {
    const updated = await api.patch<Control>(`/inspection/controls/${p.controlId}/`, { version: p.version, ...p.fields }, { 'X-Client-Mutation': p.mutationId })
    const all = readPatches()
    const cur = all[p.controlId]
    if (cur && cur.mutationId === p.mutationId) {
      // Rien de plus saisi pendant l'envoi : terminé. Sinon on renvoie le complément depuis la nouvelle version.
      if (JSON.stringify(cur.fields) === JSON.stringify(p.fields)) delete all[p.controlId]
      else all[p.controlId] = { ...cur, version: updated.version, mutationId: uuid() }
    }
    writePatches(all)
    events.saved.forEach(f => f(updated))
    return true
  } catch (e) {
    if (e instanceof ApiError && e.status === 0) return false            // réseau coupé : on garde en file
    const all = readPatches(); delete all[p.controlId]; writePatches(all)
    if (e instanceof ApiError && e.status === 409 && e.data?.current) events.conflict.forEach(f => f({ controlId: p.controlId, mine: p.fields, current: e.data.current }))
    else events.failed.forEach(f => f(e instanceof Error ? e.message : 'Envoi impossible.'))
    return true
  } finally { sending--; emit() }
}

async function sendUpload(job: UploadJob) {
  sending++; emit()
  try {
    const fd = new FormData()
    fd.append('mission_site', job.siteId); fd.append('client_uuid', job.id); fd.append('kind', job.kind); fd.append('caption', job.caption)
    fd.append('is_restricted', String(job.restricted)); fd.append('taken_at', job.takenAt)
    if (job.zone) fd.append('zone', job.zone)
    job.controls.forEach(c => fd.append('controls', c))
    fd.append('file', new File([job.file], job.filename, { type: job.file.type }))
    const ev = await api.post<Evidence>('/evidence/', fd)               // rejouable : même client_uuid ⇒ même preuve
    await outbox.remove(job.id)
    uploadsPending = Math.max(0, uploadsPending - 1)
    events.uploaded.forEach(f => f(ev, job.siteId))
    return true
  } catch (e) {
    if (e instanceof ApiError && e.status === 0) return false
    await outbox.remove(job.id)
    uploadsPending = Math.max(0, uploadsPending - 1)
    events.failed.forEach(f => f(`Pièce « ${job.filename} » refusée : ${e instanceof Error ? e.message : 'erreur'}`))
    return true
  } finally { sending--; emit() }
}

/** Vide la file dans l'ordre ; s'arrête au premier échec réseau (reprise au retour de la connexion ou via « Renvoyer »). */
export function flush(): Promise<void> {
  flushing ??= (async () => {
    try {
      if (!(await flushWrites(1))) return            // zones et mesures d'abord : un contrôle peut y faire référence
      for (let i = 0; i < 5; i++) {   // plusieurs passes : une modification peut arriver pendant un envoi
        const ps = Object.values(readPatches())
        if (!ps.length) break
        for (const p of ps) if (!(await sendPatch(p))) return
      }
      if (!(await flushWrites(3))) return            // actions ensuite : elles lisent la priorité des contrôles
      const jobs = await outbox.all()
      uploadsPending = jobs.length
      emit()
      for (const j of jobs) if (!(await sendUpload(j))) return
    } finally { flushing = null; emit() }
  })()
  return flushing
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { void flush() })
  vault.onUnlock(() => { void hydratePending() })
  onWritesChange(emit)
  onWriteFailed(m => events.failed.forEach(f => f(m)))
}
