import { useNavigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { api, ApiError } from '@/lib/api'
import { Button } from '@/presentation/components/ui/Button'
import { Input } from '@/presentation/components/ui/Field'
import { useToast } from '@/presentation/components/ui/Toast'
import { AuthLayout } from './AuthLayout'

export function AcceptInvitePage({ token }: { token: string }) {
  const nav = useNavigate()
  const toast = useToast()
  const [f, setF] = useState({ first_name: '', last_name: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(v => ({ ...v, [k]: e.target.value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (f.password !== f.confirm) return setError('Les mots de passe ne correspondent pas.')
    setError(''); setLoading(true)
    try {
      await api.post('/auth/accept-invitation/', { token, first_name: f.first_name, last_name: f.last_name, password: f.password })
      toast.success('Compte créé. Vous pouvez vous connecter.'); await nav({ to: '/login' })
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Création impossible.') }
    finally { setLoading(false) }
  }

  return (
    <AuthLayout title="Créer mon compte" subtitle="Vous avez été invité(e) à rejoindre RISE’ING. Renseignez vos informations.">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input label="Prénom" required value={f.first_name} onChange={set('first_name')} />
          <Input label="Nom" required value={f.last_name} onChange={set('last_name')} />
        </div>
        <Input label="Mot de passe" type="password" autoComplete="new-password" required value={f.password} onChange={set('password')} hint="10 caractères minimum." />
        <Input label="Confirmation" type="password" autoComplete="new-password" required value={f.confirm} onChange={set('confirm')} />
        {error && <div role="alert" className="rounded-xl border border-bad/25 bg-bad-soft px-4 py-3 text-sm text-bad">{error}</div>}
        <Button type="submit" size="lg" loading={loading} className="w-full">Créer mon compte</Button>
      </form>
    </AuthLayout>
  )
}
