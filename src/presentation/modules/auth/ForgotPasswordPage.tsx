import { Link } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { api, ApiError } from '@/lib/api'
import { Button } from '@/presentation/components/ui/Button'
import { Input } from '@/presentation/components/ui/Field'
import { AuthLayout } from './AuthLayout'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(''); setLoading(true)
    try { await api.post('/auth/password-reset/', { email: email.trim() }); setSent(true) }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Envoi impossible.') }
    finally { setLoading(false) }
  }

  return (
    <AuthLayout title="Mot de passe oublié" subtitle="Saisissez votre e-mail : si un compte existe, vous recevrez un lien valable 1 heure.">
      {sent ? (
        <div className="space-y-4">
          <div role="status" className="rounded-xl border border-ok/25 bg-ok-soft px-4 py-3 text-sm text-ok">Si un compte correspond à cette adresse, un e-mail vient d’être envoyé.</div>
          <Link to="/login" className="block text-center text-sm font-medium text-brand hover:underline">Retour à la connexion</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          <Input label="Adresse e-mail" type="email" required value={email} onChange={e => setEmail(e.target.value)} />
          {error && <div role="alert" className="rounded-xl border border-bad/25 bg-bad-soft px-4 py-3 text-sm text-bad">{error}</div>}
          <Button type="submit" size="lg" loading={loading} className="w-full">Envoyer le lien</Button>
          <Link to="/login" className="block text-center text-sm font-medium text-brand hover:underline">Retour à la connexion</Link>
        </form>
      )}
    </AuthLayout>
  )
}
