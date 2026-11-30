import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Copy, KeyRound, Send, ShieldOff } from 'lucide-react'
import { useState } from 'react'
import { api, type Page } from '@/lib/api'
import { fmtDate, fmtDateTime } from '@/lib/format'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Input, Toggle } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'

interface Share { id: string; recipient_email: string; recipient_name: string; formats: string[]; expires_at: string; downloads: number; max_downloads: number; failed_attempts: number; last_access_at: string | null; status: 'active' | 'expired' | 'revoked' | 'locked' }
interface Created extends Share { url: string; access_code: string }
const TONE = { active: 'ok', expired: 'neutral', revoked: 'bad', locked: 'warn' } as const
const LABEL = { active: 'Actif', expired: 'Expiré', revoked: 'Révoqué', locked: 'Verrouillé' } as const

function CopyBtn({ text, label }: { text: string; label: string }) {
  const [ok, setOk] = useState(false)
  return <Button size="sm" variant="secondary" icon={ok ? <Check className="size-4" /> : <Copy className="size-4" />} onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500) } catch { /* presse-papiers indisponible */ } }}>{label}</Button>
}

/** Partage d'une édition publiée avec un destinataire externe (portail chiffré) — réservé au responsable de la mission. */
export function SharesCard({ reportId }: { reportId: string }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [created, setCreated] = useState<{ url: string; code: string; email: string } | null>(null)
  const [f, setF] = useState({ email: '', name: '', days: '14', word: false, encrypt: true })
  const list = useQuery({ queryKey: ['shares', reportId], queryFn: async () => (await api.get<Page<Share>>('/portal/shares/', { report: reportId, page_size: 50 })).results })
  const reload = () => qc.invalidateQueries({ queryKey: ['shares', reportId] })
  const create = useMutation({
    mutationFn: () => api.post<Created>('/portal/shares/', { report: reportId, recipient_email: f.email, recipient_name: f.name, days: Number(f.days), formats: f.word ? ['PDF', 'DOCX'] : ['PDF'], encrypt_pdf: f.encrypt }),
    onSuccess: x => { setOpen(false); setCreated({ url: x.url, code: x.access_code, email: x.recipient_email }); setF({ email: '', name: '', days: '14', word: false, encrypt: true }); reload() }, onError: e => toast.error(e),
  })
  const revoke = useMutation({ mutationFn: (id: string) => api.post(`/portal/shares/${id}/revoke/`), onSuccess: () => { toast.success('Partage révoqué.'); reload() }, onError: e => toast.error(e) })
  const reset = useMutation({ mutationFn: (s: Share) => api.post<{ access_code: string }>(`/portal/shares/${s.id}/reset-code/`).then(r => ({ r, s })), onSuccess: ({ r, s }) => { setCreated({ url: '', code: r.access_code, email: s.recipient_email }); reload() }, onError: e => toast.error(e) })
  return (
    <Card>
      <CardHeader title="Partage externe" subtitle="Le destinataire reçoit un lien par e-mail ; le code d’accès se transmet par un autre canal. Accès limité dans le temps, tracé et révocable."
        action={<Button size="sm" icon={<Send className="size-4" />} onClick={() => setOpen(true)}>Partager</Button>} />
      {list.data?.length ? (
        <ul className="divide-y divide-line">{list.data.map(s => (
          <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
            <div className="min-w-0 flex-1"><div className="truncate font-medium">{s.recipient_name || s.recipient_email}</div>
              <div className="text-xs text-muted">{s.recipient_email} · {s.formats.join(' + ')} · jusqu’au {fmtDate(s.expires_at)} · {s.downloads}/{s.max_downloads} téléch.{s.last_access_at ? ` · dernier accès ${fmtDateTime(s.last_access_at)}` : ''}</div></div>
            <Badge tone={TONE[s.status]}>{LABEL[s.status]}</Badge>
            {s.status !== 'revoked' && <Button size="sm" variant="secondary" icon={<KeyRound className="size-4" />} onClick={() => reset.mutate(s)}>Nouveau code</Button>}
            {s.status !== 'revoked' && <Button size="sm" variant="secondary" icon={<ShieldOff className="size-4" />} onClick={() => revoke.mutate(s.id)}>Révoquer</Button>}
          </li>))}</ul>
      ) : <p className="px-5 py-4 text-sm text-muted">Aucun partage pour cette édition.</p>}

      <Modal open={open} onClose={() => setOpen(false)} title="Partager cette édition" description="Les pièces à diffusion restreinte sont déjà exclues du document publié."
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Annuler</Button><Button loading={create.isPending} disabled={!f.email.includes('@')} onClick={() => create.mutate()}>Créer le partage</Button></>}>
        <div className="space-y-3">
          <Input label="E-mail du destinataire" type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
          <Input label="Nom (facultatif)" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
          <Input label="Validité (jours, 1 à 90)" type="number" min={1} max={90} value={f.days} onChange={e => setF({ ...f, days: e.target.value })} />
          <Toggle label="Inclure aussi le Word modifiable" checked={f.word} onChange={v => setF({ ...f, word: v })} />
          <Toggle label="Chiffrer le PDF avec le code d’accès" checked={f.encrypt} onChange={v => setF({ ...f, encrypt: v })} />
        </div>
      </Modal>
      <Modal open={!!created} onClose={() => setCreated(null)} title="Code d’accès" description="Affiché une seule fois. Communiquez-le par téléphone ou message, jamais dans le même e-mail que le lien."
        footer={<Button onClick={() => setCreated(null)}>J’ai noté le code</Button>}>
        {created && <div className="space-y-3 text-sm">
          <div className="rounded-xl bg-brand-soft p-4 text-center"><div className="font-mono text-3xl font-bold tracking-[0.3em] text-brand">{created.code}</div></div>
          <div className="flex flex-wrap gap-2"><CopyBtn text={created.code} label="Copier le code" />{created.url && <CopyBtn text={created.url} label="Copier le lien" />}</div>
          <p className="text-muted">{created.url ? <>Un e-mail avec le lien a été envoyé à <b>{created.email}</b>.</> : <>Nouveau code pour <b>{created.email}</b> : l’ancien ne fonctionne plus.</>}</p>
        </div>}
      </Modal>
    </Card>
  )
}
