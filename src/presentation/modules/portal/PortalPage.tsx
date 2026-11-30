import { useMutation } from '@tanstack/react-query'
import { Download, FileText, Lock, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { ApiError } from '@/lib/api'
import { fmtDate } from '@/lib/format'
import { portal, type PortalInfo } from '@/lib/portal'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Field'
import { LogoMark } from '../../layout/Logo'

/** Page publique du portail client : le destinataire saisit le code d'accès reçu à part, puis télécharge. */
export function PortalPage({ token }: { token: string }) {
  const [code, setCode] = useState('')
  const [info, setInfo] = useState<PortalInfo | null>(null)
  const [error, setError] = useState('')
  const open = useMutation({ mutationFn: () => portal.open(token, code), onSuccess: setInfo, onError: e => setError(e instanceof ApiError ? e.message : 'Connexion impossible.') })
  const get = useMutation({
    mutationFn: (fmt: 'PDF' | 'DOCX') => portal.download(token, code, fmt, `${info!.reference}-ed${info!.edition}.${fmt.toLowerCase()}`),
    onSuccess: () => open.mutate(), onError: e => setError(e instanceof ApiError ? e.message : 'Téléchargement impossible.'),
  })
  return (
    <div className="grid min-h-dvh place-items-center bg-app p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="flex flex-col items-center gap-2"><LogoMark className="size-14" /><span className="text-lg font-semibold">RISE<span className="text-brand">’ING</span> · Espace destinataire</span></div>
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-card">
          {!info ? (
            <form className="space-y-4" onSubmit={e => { e.preventDefault(); setError(''); open.mutate() }}>
              <div className="flex items-center gap-2 text-sm font-semibold"><Lock className="size-4 text-brand" /> Accès sécurisé</div>
              <p className="text-sm text-muted">Saisissez le code d’accès que votre interlocuteur vous a communiqué (téléphone, message). Il n’est pas dans l’e-mail.</p>
              <Input label="Code d’accès" value={code} onChange={e => setCode(e.target.value.toUpperCase())} autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} maxLength={12} className="text-center font-mono text-lg tracking-[0.3em]" />
              {error && <p role="alert" className="text-sm text-bad">{error}</p>}
              <Button type="submit" className="w-full" loading={open.isPending} disabled={code.trim().length < 6}>Accéder au rapport</Button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-3"><FileText className="mt-0.5 size-6 text-brand" />
                <div><div className="font-semibold">{info.title}</div>
                  <div className="text-sm text-muted">{info.reference}{info.site ? ` · ${info.site}` : ' · Synthèse de groupe'} · Édition {info.edition}{info.is_partial ? ' (partielle)' : ''}</div>
                  <div className="text-xs text-subtle">Publié le {fmtDate(info.published_at)} · disponible jusqu’au {fmtDate(info.expires_at)} · {info.downloads_left} téléchargement(s) restant(s)</div></div></div>
              <div className="flex flex-col gap-2">
                {info.formats.map(f => <Button key={f} variant={f === 'PDF' ? 'primary' : 'secondary'} icon={<Download className="size-4" />} loading={get.isPending && get.variables === f} disabled={info.downloads_left < 1} onClick={() => { setError(''); get.mutate(f) }}>Télécharger le {f === 'PDF' ? 'PDF' : 'Word'}</Button>)}
              </div>
              {info.encrypted_pdf && info.formats.includes('PDF') && <p className="flex gap-2 rounded-lg bg-brand-soft p-3 text-xs text-brand"><ShieldCheck className="mt-0.5 size-4 shrink-0" /> Le PDF est chiffré : pour l’ouvrir, saisissez le même code d’accès comme mot de passe.</p>}
              {error && <p role="alert" className="text-sm text-bad">{error}</p>}
            </div>
          )}
        </div>
        <p className="text-center text-xs text-subtle">Les pièces à diffusion restreinte ne figurent pas dans ce document. Lien personnel : ne le transférez pas.</p>
      </div>
    </div>
  )
}
