import { Link, useNavigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { api, ApiError } from '@/lib/api'
import { Button } from '@/presentation/components/ui/Button'
import { Input } from '@/presentation/components/ui/Field'
import { useToast } from '@/presentation/components/ui/Toast'
import { AuthLayout } from './AuthLayout'

export function ResetPasswordPage({ uid, token }: { uid: string; token: string }) {
  const nav = useNavigate()
  const toast = useToast()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (password !== confirm) return setError('Les mots de passe ne correspondent pas.')
    setError(''); setLoading(true)
    try { await api.post('/auth/password-reset/confirm/', { uid, token, password }); toast.success('Mot de passe modifié. Connectez-vous.'); await nav({ to: '/login' }) }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Réinitialisation impossible.') }
    finally { setLoading(false) }
  }

  return (
    <AuthLayout title="Nouveau mot de passe" subtitle="Choisissez un mot de passe d’au moins 10 caractères.">
      <form onSubmit={submit} className="space-y-5">
        <Input label="Nouveau mot de passe" type="password" autoComplete="new-password" required value={password} onChange={e => setPassword(e.target.value)} />
        <Input label="Confirmation" type="password" autoComplete="new-password" required value={confirm} onChange={e => setConfirm(e.target.value)} />
        {error && <div role="alert" className="rounded-xl border border-bad/25 bg-bad-soft px-4 py-3 text-sm text-bad">{error}</div>}
        <Button type="submit" size="lg" loading={loading} className="w-full">Enregistrer</Button>
        <Link to="/login" className="block text-center text-sm font-medium text-brand hover:underline">Retour à la connexion</Link>
      </form>
    </AuthLayout>
  )
}
