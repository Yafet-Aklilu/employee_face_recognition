import { FirebaseError } from 'firebase/app'
import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import Card from '../../components/ui/Card'
import PillButton from '../../components/ui/PillButton'
import { BRAND } from '../../config/brand'
import { useAuth } from '../../context/AuthContext'

export default function Login() {
  const { user, loading, signIn } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (loading) {
    return (
      <div className="bg-canvas flex min-h-full items-center justify-center">
        <p className="text-sm text-ink-muted">Loading…</p>
      </div>
    )
  }

  if (user) {
    return <Navigate to="/admin" replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      await signIn(email.trim(), password)
      navigate('/admin', { replace: true })
    } catch (err) {
      if (
        err instanceof FirebaseError &&
        (err.code === 'auth/invalid-credential' ||
          err.code === 'auth/wrong-password' ||
          err.code === 'auth/user-not-found' ||
          err.code === 'auth/invalid-email')
      ) {
        setError('Invalid email or password.')
      } else {
        setError('Unable to sign in. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="bg-canvas flex min-h-full items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md" padding="lg">
        <div className="mb-6 flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-primary-gradient text-white">
            <span className="h-4 w-4 rounded-full border-2 border-white" />
          </span>
          <div>
            <p className="text-lg font-semibold text-ink">{BRAND.name}</p>
            <p className="text-sm text-ink-muted">Admin sign in</p>
          </div>
        </div>

        <h1 className="text-2xl font-semibold text-ink">Welcome back</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Access the attendance dashboard.
        </p>

        <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-xs font-medium text-ink-muted"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-[var(--radius-input)] border border-line bg-soft px-4 py-3 text-sm text-ink outline-none transition focus:border-ink"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-xs font-medium text-ink-muted"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-[var(--radius-input)] border border-line bg-soft px-4 py-3 text-sm text-ink outline-none transition focus:border-ink"
            />
          </div>

          {error ? (
            <p className="rounded-[var(--radius-input)] bg-danger-tint px-3 py-2 text-sm text-danger">
              {error}
            </p>
          ) : null}

          <PillButton
            type="submit"
            disabled={submitting}
            className="w-full"
            size="lg"
          >
            {submitting ? 'Signing in…' : 'Sign in'}
          </PillButton>
        </form>
      </Card>
    </div>
  )
}
