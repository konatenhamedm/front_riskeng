import { LockKeyhole, WifiOff } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { ApiError } from '@/lib/api'
import { session, useUser } from '@/lib/auth'
import { vault, useVault } from '@/lib/vault'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Field'
import { LogoMark } from './Logo'

/** Après un rechargement, la clé du coffre n'existe plus en mémoire : on redemande le mot de passe (valide hors connexion). */
export function VaultGate({ children }: { children: ReactNode }) {
  const state = useVault()
  const user = useUser()
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  if (state !== 'locked' || !user) return <>{children}</>

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try {
      if (await vault.exists(user.id)) {
        if ((await vault.unlock(user.id, pw, false)) === 'bad') setErr('Mot de passe incorrect.')
      } else if (!navigator.onLine) {
        setErr('Première activation : connectez-vous une fois avec du réseau pour créer le coffre hors connexion.')
      } else {
        await session.login(user.email, pw)            // vérifie le mot de passe auprès du serveur puis crée le coffre
        if ((await vault.unlock(user.id, pw)) === 'no-vault') vault.skip()
      }
    } catch (x) { setErr(x instanceof ApiError && x.status !== 0 ? 'Mot de passe incorrect.' : 'Vérification impossible pour le moment.') }
    finally { setBusy(false) }
  }
  const forgot = async () => {
    if (!confirm('Effacer les données hors connexion de cet appareil ? Les envois jamais synchronisés seront perdus.')) return
    await vault.wipe(user.id); setPw(''); setErr('')
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-app p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-surface p-6 shadow-card">
        <div className="flex flex-col items-center gap-2 text-center"><LogoMark className="size-12" />
          <div className="flex items-center gap-2 font-semibold"><LockKeyhole className="size-4 text-brand" /> Session verrouillée</div>
          <p className="text-sm text-muted">Saisissez votre mot de passe pour déverrouiller les données hors connexion de {user.first_name || user.email}.</p></div>
        {!navigator.onLine && <p className="flex items-center gap-2 rounded-lg bg-warn-soft p-2.5 text-xs text-warn"><WifiOff className="size-4" /> Hors connexion : le déverrouillage se fait sur l’appareil.</p>}
        <Input label="Mot de passe" type="password" autoComplete="current-password" autoFocus value={pw} onChange={e => setPw(e.target.value)} />
        {err && <p role="alert" className="text-sm text-bad">{err}</p>}
        <Button type="submit" className="w-full" loading={busy} disabled={!pw}>Déverrouiller</Button>
        <div className="flex justify-between text-xs">
          <button type="button" onClick={() => vault.skip()} className="text-muted underline">Continuer sans hors connexion</button>
          <button type="button" onClick={forgot} className="text-muted underline">Mot de passe oublié ?</button>
        </div>
        <button type="button" onClick={() => { session.logout(); location.assign('/login') }} className="block w-full text-center text-xs text-muted underline">Se déconnecter</button>
      </form>
    </div>
  )
}
