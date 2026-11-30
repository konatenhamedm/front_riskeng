/** File des pièces à envoyer (photos comprises). Chiffrée dans le coffre quand il est déverrouillé ; sinon conservée en mémoire seulement. */
import { vault } from './vault'

export interface UploadJob {
  id: string                         // = client_uuid : identifiant d'idempotence côté serveur
  siteId: string
  file: Blob
  filename: string
  kind: string
  caption: string
  zone: string | null
  restricted: boolean
  controls: string[]
  takenAt: string
}
type Meta = Omit<UploadJob, 'file'>

const memory = new Map<string, UploadJob>()

export const outbox = {
  async put(job: UploadJob) {
    memory.set(job.id, job)
    if (!vault.unlocked) return
    const { file, ...meta } = job
    await vault.setBlob(`upb:${job.id}`, file).catch(() => {})
    await vault.setJson(`upm:${job.id}`, meta)
  },
  async remove(id: string) {
    memory.delete(id)
    await vault.remove(`upb:${id}`); await vault.remove(`upm:${id}`)
  },
  async all(): Promise<UploadJob[]> {
    const out = new Map(memory)
    for (const n of await vault.names('upm:')) {
      const id = n.slice(4)
      if (out.has(id)) continue
      const [meta, file] = await Promise.all([vault.getJson<Meta>(n), vault.getBlob(`upb:${id}`)])
      if (meta && file) out.set(id, { ...meta, file })
    }
    return [...out.values()]
  },
}
