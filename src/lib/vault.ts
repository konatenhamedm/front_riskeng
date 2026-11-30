/**
 * Coffre hors connexion chiffré.
 * - Clé AES-GCM 256 dérivée du mot de passe (PBKDF2-SHA256, 310 000 itérations, sel propre à l'appareil et à l'utilisateur) ;
 *   la clé n'est jamais stockée : elle vit en mémoire, non exportable. Recharger l'app demande de la déverrouiller.
 * - Tout ce qui est écrit sur l'appareil (cache de dossier, modifications en attente, photos) passe par ce coffre.
 * - Un « vérificateur » chiffré permet de contrôler le mot de passe sans réseau.
 */
import { useSyncExternalStore } from 'react'

const DB = 'rg_vault', STORE = 'kv', ITER = 310_000
const VERIFIER = 'rg-vault-ok'

interface Sealed { iv: Uint8Array; ct: ArrayBuffer; type?: string }
interface Meta { salt: Uint8Array; iter: number; verifier: Sealed }

let key: CryptoKey | null = null
let uid: string | null = null
let skipped = false
const listeners = new Set<() => void>()
const unlockHandlers = new Set<() => void>()
const emit = () => listeners.forEach(l => l())

/* ───────── Chiffrement (fonctions pures, testables) ───────── */
export async function deriveKey(password: string, salt: Uint8Array, iter = ITER): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}
export async function seal(k: CryptoKey, data: ArrayBuffer | Uint8Array, aad = ''): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(aad) }, k, data as BufferSource)
  return { iv, ct }
}
export async function open(k: CryptoKey, s: Sealed, aad = ''): Promise<ArrayBuffer> {
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: s.iv as BufferSource, additionalData: new TextEncoder().encode(aad) }, k, s.ct)
}

/* ───────── Stockage IndexedDB ───────── */
function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}
async function raw<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db()
  return new Promise((resolve, reject) => { const req = fn(d.transaction(STORE, mode).objectStore(STORE)); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error) })
}
const k = (name: string) => `d:${uid}:${name}`

export type UnlockResult = 'created' | 'ok' | 'bad' | 'no-vault'

export const vault = {
  get unlocked() { return key !== null },
  get skipped() { return skipped },
  get userId() { return uid },
  /** Continuer sans hors-ligne : rien n'est conservé sur l'appareil au-delà de la session en cours. */
  skip() { skipped = true; emit() },
  async exists(userId: string | number): Promise<boolean> { try { return !!(await raw('readonly', s => s.get(`meta:${userId}`))) } catch { return false } },

  /** Déverrouille (ou crée) le coffre de l'utilisateur. `create: false` : ne crée rien (utilisé hors connexion). */
  async unlock(userId: string | number, password: string, create = true): Promise<UnlockResult> {
    try {
      const id = String(userId)
      const meta = await raw<Meta | undefined>('readonly', s => s.get(`meta:${id}`))
      if (!meta) {
        if (!create) return 'no-vault'
        const salt = crypto.getRandomValues(new Uint8Array(32))
        const kk = await deriveKey(password, salt)
        const verifier = await seal(kk, new TextEncoder().encode(VERIFIER), 'verifier')
        await raw('readwrite', s => s.put({ salt, iter: ITER, verifier } satisfies Meta, `meta:${id}`))
        key = kk; uid = id; emit(); unlockHandlers.forEach(h => h())
        return 'created'
      }
      const kk = await deriveKey(password, meta.salt, meta.iter)
      try { if (new TextDecoder().decode(await open(kk, meta.verifier, 'verifier')) !== VERIFIER) return 'bad' } catch { return 'bad' }
      key = kk; uid = id; emit(); unlockHandlers.forEach(h => h())
      return 'ok'
    } catch { return 'no-vault' }          // IndexedDB indisponible (navigation privée) : pas de hors-ligne
  },
  lock() { key = null; uid = null; skipped = false; emit() },
  onUnlock(h: () => void) { unlockHandlers.add(h); return () => { unlockHandlers.delete(h) } },
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l) } },

  async setBlob(name: string, blob: Blob) {
    if (!key) return
    const s = await seal(key, await blob.arrayBuffer(), name)
    await raw('readwrite', st => st.put({ ...s, type: blob.type }, k(name)))
  },
  async getBlob(name: string): Promise<Blob | null> {
    if (!key) return null
    try {
      const s = await raw<Sealed | undefined>('readonly', st => st.get(k(name)))
      return s ? new Blob([await open(key, s, name)], { type: s.type ?? '' }) : null
    } catch { return null }
  },
  async setJson(name: string, value: unknown) { if (key) await vault.setBlob(name, new Blob([JSON.stringify(value)], { type: 'application/json' })).catch(() => {}) },
  async getJson<T>(name: string): Promise<T | null> {
    const b = await vault.getBlob(name)
    if (!b) return null
    try { return JSON.parse(await b.text()) as T } catch { return null }
  },
  async remove(name: string) { if (uid) await raw('readwrite', st => st.delete(k(name))).catch(() => {}) },
  /** Noms (sans préfixe) des entrées de l'utilisateur commençant par `prefix`. */
  async names(prefix: string): Promise<string[]> {
    if (!uid) return []
    const base = k('')
    try {
      const all = await raw<IDBValidKey[]>('readonly', st => st.getAllKeys())
      return all.map(String).filter(x => x.startsWith(base + prefix)).map(x => x.slice(base.length))
    } catch { return [] }
  },
  /** Changement de mot de passe : rechiffre tout le coffre avec la nouvelle clé (rien n'est perdu). */
  async rekey(newPassword: string) {
    if (!key || !uid) return
    const id = uid, old = key
    const plain: { n: string; data: ArrayBuffer; type: string }[] = []
    for (const n of await vault.names('')) {
      const sealed = await raw<Sealed | undefined>('readonly', st => st.get(k(n)))
      if (sealed) plain.push({ n, data: await open(old, sealed, n), type: sealed.type ?? '' })
    }
    const salt = crypto.getRandomValues(new Uint8Array(32))
    const kk = await deriveKey(newPassword, salt)
    const rewritten = await Promise.all(plain.map(async p => ({ n: p.n, rec: { ...(await seal(kk, p.data, p.n)), type: p.type } })))
    const verifier = await seal(kk, new TextEncoder().encode(VERIFIER), 'verifier')
    for (const r of rewritten) await raw('readwrite', st => st.put(r.rec, `d:${id}:${r.n}`))
    await raw('readwrite', st => st.put({ salt, iter: ITER, verifier } satisfies Meta, `meta:${id}`))
    key = kk
  },
  /** Efface toutes les données hors connexion d'un utilisateur sur cet appareil (poste partagé, fin de mission). */
  async wipe(userId: string | number) {
    const id = String(userId)
    try {
      const all = await raw<IDBValidKey[]>('readonly', st => st.getAllKeys())
      for (const x of all.map(String)) if (x === `meta:${id}` || x.startsWith(`d:${id}:`)) await raw('readwrite', st => st.delete(x))
    } catch { /* noop */ }
    if (uid === id) vault.lock()
  },
}

export const useVault = () => useSyncExternalStore(vault.subscribe, () => (key ? 'unlocked' : skipped ? 'skipped' : 'locked'))
