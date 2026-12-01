import { Link, useNavigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { ApiError } from '@/lib/api'
import { vault } from '@/lib/vault'
import { session } from '@/lib/auth'
import { Button } from '@/presentation/components/ui/Button'
import { Input } from '@/presentation/components/ui/Field'
import { AuthLayout } from './AuthLayout'

export function LoginPage() {
  const nav = useNavigate()
  const [email, setEmail] = useState(import.meta.env.DEV ? 'admin@riseing.test' : '')
  const [password, setPassword] = useState(import.meta.env.DEV ? 'Password_Demo_1' : '')
  const [otp, setOtp] = useState('')
  const [needOtp, setNeedOtp] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(''); setLoading(true)
    try { const u = await session.login(email.trim(), password, otp.trim()); await vault.unlock(u.id, password); await nav({ to: '/' }) }
    catch (err) {
      if (err instanceof ApiError && err.code === 'otp_required') setNeedOtp(true)
      else setError(err instanceof ApiError ? err.message : 'Connexion impossible.')
    }
    finally { setLoading(false) }
  }

  return (
    <AuthLayout title="Bon retour" subtitle="Connectez-vous avec votre identifiant personnel pour accéder à vos missions.">
      <form onSubmit={submit} className="space-y-4">
        <Input label="Adresse e-mail" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@riskeng.site" />
        <Input label="Mot de passe" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" />
        {needOtp && <Input label="Code de vérification" inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={6} value={otp} onChange={e => setOtp(e.target.value)} placeholder="123456" hint="Code à 6 chiffres de votre application d’authentification." />}
        {error && <div role="alert" className="rounded-xl border border-bad/25 bg-bad-soft px-4 py-3 text-sm text-bad">{error}</div>}
        <div className="-mt-1 text-right"><Link to="/forgot-password" className="text-sm font-medium text-brand hover:underline">Mot de passe oublié ?</Link></div>
        <Button type="submit" size="lg" loading={loading} className="w-full">Se connecter</Button>
      </form>
      {import.meta.env.DEV && <p className="mt-6 rounded-xl bg-surface-2 p-3 text-center text-xs text-muted">Mode développement : compte démo pré-rempli (<code>seed_demo</code>).</p>}
    </AuthLayout>
  )
}
