/**
 * Вход (/login): почта и пароль, после входа — обратно туда, откуда пришли.
 */
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ApiError } from '../api'
import { useAuth } from '../auth/AuthContext'
import { Button, TextField } from '../ui/kit'

export default function LoginPage() {
  const { login, user, ready } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const next = params.get('next') || '/characters'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (ready && user) return <Navigate to={next} replace />

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await login({ email: email.trim(), password })
      navigate(next, { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError('Неверный email или пароль.')
      } else {
        setError(err instanceof Error ? err.message : 'Не удалось войти.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-card">
        <h1 className="section-title gold-text">Вход</h1>
        <p className="auth-lead">Войдите, чтобы открыть свои листы персонажей.</p>
        <form className="auth-form" onSubmit={onSubmit}>
          <TextField
            look="plain"
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <TextField
            look="plain"
            label="Пароль"
            type="password"
            autoComplete="current-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && <p className="auth-error">{error}</p>}
          <Button type="submit" variant="primary" className="auth-submit-btn" disabled={busy}>
            {busy ? 'Входим…' : 'Войти'}
          </Button>
        </form>
        <p className="auth-switch">
          Нет аккаунта? <Link to={`/register?next=${encodeURIComponent(next)}`}>Регистрация</Link>
        </p>
      </div>
    </section>
  )
}
