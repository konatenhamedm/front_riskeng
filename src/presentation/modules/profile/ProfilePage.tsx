import { useMutation } from '@tanstack/react-query'
import { KeyRound, ShieldCheck, UserCircle } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { api } from '@/lib/api'
import { session, useUser } from '@/lib/auth'
import { vault, useVault } from '@/lib/vault'
import { ROLE_LABEL } from '@/lib/format'
import type { User } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Input } from '../../components/ui/Field'
import { PageHeader } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'

function PasswordCard() {
  const toast = useToast()
  const [f, setF] = useState({ old_password: '', new_password: '', confirm: '' })
  const m = useMutation({
    mutationFn: () => api.post<{ access: string; refresh: string }>('/auth/change-password/', { old_password: f.old_password, new_password: f.new_password }),
    onSuccess: d => { session.setTokens(d.access, d.refresh); void vault.rekey(f.new_password); setF({ old_password: '', new_password: '', confirm: '' }); toast.success('Mot de passe modifié. Vos autres sessions sont fermées.') },
    onError: e => toast.error(e),
  })
  const submit = (e: FormEvent) => { e.preventDefault(); if (f.new_password !== f.confirm) return toast.error(new Error('Les mots de passe ne correspondent pas.')); m.mutate() }
  return (
    <Card>
      <CardHeader title="Mot de passe" subtitle="Changer votre mot de passe ferme vos autres sessions." />
      <form onSubmit={submit} className="space-y-4 p-5">
        <Input label="Mot de passe actuel" type="password" autoComplete="current-password" required value={f.old_password} onChange={e => setF({ ...f, old_password: e.target.value })} />
        <Input label="Nouveau mot de passe" type="password" autoComplete="new-password" required value={f.new_password} onChange={e => setF({ ...f, new_password: e.target.value })} hint="10 caractères minimum." />
        <Input label="Confirmation" type="password" autoComplete="new-password" required value={f.confirm} onChange={e => setF({ ...f, confirm: e.target.value })} />
        <Button type="submit" loading={m.isPending} icon={<KeyRound className="size-4" />}>Modifier</Button>
      </form>
    </Card>
  )
}

function OfflineCard({ user }: { user: User }) {
  const toast = useToast()
  const state = useVault()
  return (
    <Card>
      <CardHeader title="Données hors connexion" subtitle="Dossiers, saisies en attente et photos sont chiffrés sur cet appareil (clé dérivée de votre mot de passe)." />
      <div className="space-y-3 p-5 text-sm">
        <p>État : <Badge tone={state === 'unlocked' ? 'ok' : 'warn'}>{state === 'unlocked' ? 'Actif' : 'Désactivé pour cette session'}</Badge></p>
        <p className="text-muted">À effacer sur un appareil partagé ou en fin de mission. Les envois jamais synchronisés seraient perdus.</p>
        <Button variant="secondary" onClick={async () => { if (confirm('Effacer toutes les données hors connexion de cet appareil ?')) { await vault.wipe(user.id); toast.success('Données hors connexion effacées.') } }}>Effacer les données de cet appareil</Button>
      </div>
    </Card>
  )
}

function MfaCard({ user }: { user: User }) {
  const toast = useToast()
  const [setup, setSetup] = useState<{ secret: string; otpauth_uri: string } | null>(null)
  const [code, setCode] = useState('')
  const start = useMutation({ mutationFn: () => api.post<{ secret: string; otpauth_uri: string }>('/auth/mfa/setup/'), onSuccess: setSetup, onError: e => toast.error(e) })
  const enable = useMutation({
    mutationFn: () => api.post<User>('/auth/mfa/enable/', { code }),
    onSuccess: u => { session.setUser(u); setSetup(null); setCode(''); toast.success('Double authentification activée.') },
    onError: e => toast.error(e),
  })
  return (
    <Card>
      <CardHeader title="Double authentification (TOTP)" subtitle={user.role === 'ADMIN' ? 'Obligatoire pour les administrateurs.' : 'Recommandée.'}
        action={user.mfa_enabled ? <Badge tone="ok" dot>Activée</Badge> : <Badge tone={user.mfa_setup_required ? 'bad' : 'neutral'}>Non activée</Badge>} />
      <div className="space-y-4 p-5">
        {user.mfa_enabled && <p className="text-sm text-muted">Un code de votre application d’authentification est demandé à chaque connexion.</p>}
        {!user.mfa_enabled && !setup && <Button onClick={() => start.mutate()} loading={start.isPending} icon={<ShieldCheck className="size-4" />}>Activer la double authentification</Button>}
        {setup && (
          <div className="space-y-3">
            <p className="text-sm text-muted">Dans votre application (Google Authenticator, Microsoft Authenticator, 1Password…), ajoutez un compte avec cette clé :</p>
            <code className="block break-all rounded-xl border border-line bg-surface-2 p-3 text-sm font-semibold tracking-wider">{setup.secret}</code>
            <a href={setup.otpauth_uri} className="text-xs font-medium text-brand hover:underline">Ouvrir dans l’application d’authentification</a>
            <Input label="Code à 6 chiffres" inputMode="numeric" maxLength={6} value={code} onChange={e => setCode(e.target.value)} />
            <Button onClick={() => enable.mutate()} loading={enable.isPending} disabled={code.length < 6}>Confirmer et activer</Button>
          </div>
        )}
      </div>
    </Card>
  )
}

export function ProfilePage() {
  const user = useUser()
  if (!user) return null
  return (
    <div className="space-y-4">
      <PageHeader icon={<UserCircle className="size-5" />} title="Mon profil" subtitle={`${user.full_name} · ${user.email}`} />
      <div className="flex flex-wrap gap-2">
        <Badge tone="brand">{ROLE_LABEL[user.role]}</Badge>
        {user.can_sign_technical_opinion && <Badge tone="ok" dot>Habilité à signer un avis technique</Badge>}
      </div>
      <div className="grid gap-4 lg:grid-cols-2"><PasswordCard /><MfaCard user={user} /><OfflineCard user={user} /></div>
    </div>
  )
}
