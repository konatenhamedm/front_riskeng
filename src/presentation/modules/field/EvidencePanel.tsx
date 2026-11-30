import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Camera, FileUp, Lock, Trash2, Unlock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'
import { queueUpload } from '@/lib/fieldSync'
import { MODE_LABEL, type Control, type Evidence, type VerificationMode } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input, Select, Toggle } from '../../components/ui/Field'
import { useToast } from '../../components/ui/Toast'

function Thumb({ ev }: { ev: Evidence }) {
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    let url: string | undefined
    if (ev.is_image) api.blobUrl(`/evidence/${ev.id}/thumbnail/`).then(u => { url = u; setSrc(u) }).catch(() => {})
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [ev.id, ev.is_image])
  const open = async () => { const u = await api.blobUrl(`/evidence/${ev.id}/file/`); window.open(u, '_blank', 'noopener') }
  return (
    <button type="button" onClick={open} className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-surface-2 text-[10px] font-bold uppercase text-muted" aria-label={`Ouvrir ${ev.original_name}`}>
      {src ? <img src={src} alt={ev.caption || ev.original_name} className="size-full object-cover" /> : (ev.mime === 'application/pdf' ? 'PDF' : 'Fichier')}
    </button>
  )
}

export function EvidencePanel({ control, siteControls, evidences, readOnly }: { control: Control; siteControls: Control[]; evidences: Evidence[]; readOnly: boolean }) {
  const toast = useToast()
  const qc = useQueryClient()
  const cameraRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [caption, setCaption] = useState('')
  const [kind, setKind] = useState<VerificationMode>(control.verification_mode || 'DIRECT_OBSERVATION')
  const [restricted, setRestricted] = useState(false)
  const [extra, setExtra] = useState<string[]>([])
  const mine = evidences.filter(e => e.controls.includes(control.id))
  const sameTheme = siteControls.filter(c => c.theme === control.theme && c.id !== control.id)
  const refresh = () => { qc.invalidateQueries({ queryKey: ['evidence', control.mission_site] }); qc.invalidateQueries({ queryKey: ['controls', control.mission_site] }) }
  const patch = useMutation({ mutationFn: ({ e, f }: { e: Evidence; f: Partial<Evidence> }) => api.patch(`/evidence/${e.id}/`, f), onSuccess: refresh, onError: e => toast.error(e) })
  const del = useMutation({ mutationFn: (e: Evidence) => api.del(`/evidence/${e.id}/`), onSuccess: () => { toast.success('Pièce supprimée.'); refresh() }, onError: e => toast.error(e) })

  const pick = (f?: File | null) => { if (f) { setFile(f); setCaption(''); setExtra([]) } }
  const send = () => {
    if (!file) return
    queueUpload({ siteId: control.mission_site, file, filename: file.name, kind, caption, zone: control.zone, restricted, controls: [control.id, ...extra], takenAt: new Date().toISOString() })
    toast.info('Pièce en cours d’envoi…'); setFile(null)
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><span className="text-[13px] font-medium">Preuves ({mine.length})</span>
        {!readOnly && <div className="flex gap-2">
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e => { pick(e.target.files?.[0]); e.target.value = '' }} />
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,application/pdf" className="hidden" onChange={e => { pick(e.target.files?.[0]); e.target.value = '' }} />
          <Button size="sm" icon={<Camera className="size-4" />} onClick={() => cameraRef.current?.click()}>Photo</Button>
          <Button size="sm" variant="secondary" icon={<FileUp className="size-4" />} onClick={() => fileRef.current?.click()}>Importer</Button>
        </div>}
      </div>
      {file && (
        <div className="space-y-3 rounded-xl border border-brand/30 bg-brand-soft/40 p-3">
          <div className="truncate text-sm font-semibold">{file.name} <span className="font-normal text-muted">({Math.round(file.size / 1024)} Ko)</span></div>
          <Input label="Légende" value={caption} onChange={e => setCaption(e.target.value)} placeholder="Ex. Centrale de détection, bâtiment A" />
          <Select label="Nature de la preuve" value={kind} onChange={e => setKind(e.target.value as VerificationMode)}>
            {(Object.keys(MODE_LABEL) as VerificationMode[]).map(k => <option key={k} value={k}>{MODE_LABEL[k]}</option>)}
          </Select>
          <Toggle checked={restricted} onChange={setRestricted} label="Diffusion restreinte" hint="Exclue des exports externes (Word et PDF)." />
          {sameTheme.length > 0 && (
            <details><summary className="cursor-pointer text-xs font-semibold text-brand">Aussi rattacher à d’autres contrôles ({extra.length})</summary>
              <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">{sameTheme.map(c => (
                <label key={c.id} className="flex items-start gap-2 text-xs"><input type="checkbox" className="mt-0.5 accent-[var(--brand)]" checked={extra.includes(c.id)} onChange={() => setExtra(x => x.includes(c.id) ? x.filter(i => i !== c.id) : [...x, c.id])} /><span><b>{c.code}</b> {c.question_label}</span></label>))}</div></details>
          )}
          <div className="flex justify-end gap-2"><Button size="sm" variant="secondary" onClick={() => setFile(null)}>Annuler</Button><Button size="sm" onClick={send}>Envoyer</Button></div>
        </div>
      )}
      {mine.length === 0 && !file && <p className="text-xs text-muted">Aucune preuve rattachée à ce contrôle.</p>}
      <ul className="space-y-2">{mine.map(e => (
        <li key={e.id} className="flex gap-3 rounded-xl border border-line p-2.5">
          <Thumb ev={e} />
          <div className="min-w-0 flex-1 space-y-1">
            <input defaultValue={e.caption} disabled={readOnly} placeholder="Légende" aria-label="Légende" className="w-full rounded-lg border border-transparent bg-transparent px-1 py-0.5 text-sm font-medium hover:border-line focus:border-brand focus:outline-none"
              onBlur={ev => { if (ev.target.value !== e.caption) patch.mutate({ e, f: { caption: ev.target.value } }) }} />
            <div className="flex flex-wrap items-center gap-1.5"><Badge>{MODE_LABEL[e.kind]}</Badge>{e.is_restricted && <Badge tone="warn"><Lock className="size-3" />Restreinte</Badge>}{e.controls.length > 1 && <Badge tone="info">{e.controls.length} contrôles</Badge>}</div>
            <div className="text-[11px] text-muted">{e.author_name ?? '—'}{e.zone_name ? ` · ${e.zone_name}` : ''}</div>
          </div>
          {!readOnly && <div className="flex flex-col gap-1">
            <button onClick={() => patch.mutate({ e, f: { is_restricted: !e.is_restricted } })} aria-label={e.is_restricted ? 'Lever la restriction' : 'Restreindre la diffusion'} title="Diffusion restreinte" className="rounded-lg p-2 text-muted hover:bg-surface-2">{e.is_restricted ? <Lock className="size-4" /> : <Unlock className="size-4" />}</button>
            <button onClick={() => del.mutate(e)} aria-label="Supprimer la pièce" className="rounded-lg p-2 text-muted hover:bg-bad-soft hover:text-bad"><Trash2 className="size-4" /></button>
          </div>}
        </li>))}</ul>
    </div>
  )
}
