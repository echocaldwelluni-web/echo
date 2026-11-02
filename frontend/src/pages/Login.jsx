import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiClient } from '../api/client'
import { enableMockMode } from '../api/devMock'
import BrandIcon from '../components/BrandIcon'
import ThemeToggle from '../components/ThemeToggle'

const MODES = {
  signin: { title: 'Welcome back', subtitle: 'Sign in, tell Echo who to call, and read the transcript when it’s done.', submit: 'Sign in' },
  signup: { title: 'Create your account', subtitle: 'A minute to set up. Then Echo starts making calls for you.', submit: 'Create account' },
}

export default function Login() {
  const { user, loading, setUser } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const mode = params.get('mode') === 'signup' ? 'signup' : 'signin'

  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)

  useEffect(() => {
    if (!loading && user) navigate('/app', { replace: true })
  }, [user, loading, navigate])

  const switchMode = (next) => {
    setError(null)
    setNotice(null)
    setParams(next === 'signup' ? { mode: 'signup' } : {}, { replace: true })
  }

  const onChange = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const finishSignIn = async (tokens) => {
    localStorage.setItem('access_token', tokens.access_token)
    if (tokens.refresh_token) localStorage.setItem('refresh_token', tokens.refresh_token)
    const profile = await apiClient.post('/api/v1/auth/sync', {})
    setUser(profile)
    navigate('/app', { replace: true })
  }

  const submit = async (e) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setBusy(true)
    try {
      if (mode === 'signup') {
        const res = await apiClient.post('/api/v1/auth/signup', {
          email: form.email.trim(),
          password: form.password,
          full_name: form.name.trim(),
        })
        if (res.needs_confirmation) {
          setNotice('Check your inbox and confirm your email, then sign in.')
          switchMode('signin')
          return
        }
        await finishSignIn(res)
      } else {
        const res = await apiClient.post('/api/v1/auth/login', {
          email: form.email.trim(),
          password: form.password,
        })
        await finishSignIn(res)
      }
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const handleGoogleSignIn = async () => {
    setBusy(true)
    setError(null)
    try {
      const { url } = await apiClient.get('/api/v1/auth/google')
      window.location.href = url
    } catch (err) {
      setError(err.message || 'Could not start sign-in. Is the backend running?')
      setBusy(false)
    }
  }

  const handleDevDemo = () => {
    enableMockMode()
    window.location.assign('/app')
  }

  if (loading) return null

  const copy = MODES[mode]

  return (
    <div className="login-root page-enter">
      <div className="login-bg" aria-hidden="true">
        <span className="login-orb login-orb--1" />
        <span className="login-orb login-orb--2" />
        <span className="login-orb login-orb--3" />
        <div className="login-rings">
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>

      <div className="login-topbar">
        <Link to="/" className="login-home">
          <BackIcon />
          Back to Echo
        </Link>
        <ThemeToggle showLabel />
      </div>

      <main className="login-card">
        <div className="login-brand">
          <BrandIcon size={32} />
          <span className="login-brand-name">Echo</span>
        </div>

        <div className="login-tabs" role="tablist" aria-label="Sign in or create an account">
          <button type="button" role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'is-active' : ''} onClick={() => switchMode('signin')}>
            Sign in
          </button>
          <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'is-active' : ''} onClick={() => switchMode('signup')}>
            Create account
          </button>
        </div>

        <h1 className="login-title">{copy.title}</h1>
        <p className="login-subtitle">{copy.subtitle}</p>

        {notice && <div className="login-notice" role="status">{notice}</div>}
        {error && <div className="login-error" role="alert">{error}</div>}

        <form className="login-form" onSubmit={submit} noValidate>
          {mode === 'signup' && (
            <label className="login-field">
              <span>Your name</span>
              <input
                type="text"
                autoComplete="name"
                placeholder="Alex Rivera"
                value={form.name}
                onChange={onChange('name')}
                required
              />
            </label>
          )}
          <label className="login-field">
            <span>Email</span>
            <input
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={onChange('email')}
              required
            />
          </label>
          <label className="login-field">
            <span>Password</span>
            <input
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
              minLength={8}
              value={form.password}
              onChange={onChange('password')}
              required
            />
          </label>
          <button className="login-submit" type="submit" disabled={busy}>
            {busy ? 'One moment…' : copy.submit}
          </button>
        </form>

        <div className="login-divider"><span>or</span></div>

        <button className="google-btn" type="button" onClick={handleGoogleSignIn} disabled={busy}>
          <GoogleIcon />
          <span>Continue with Google</span>
        </button>

        {import.meta.env.DEV && (
          <button type="button" className="login-dev-btn" onClick={handleDevDemo}>
            Continue as demo user (dev only)
          </button>
        )}

        <p className="login-switch">
          {mode === 'signup' ? (
            <>Already have an account? <button type="button" onClick={() => switchMode('signin')}>Sign in</button></>
          ) : (
            <>New to Echo? <button type="button" onClick={() => switchMode('signup')}>Create an account</button></>
          )}
        </p>

        <p className="login-terms">By continuing, you agree to our Terms of Service and Privacy Policy.</p>
      </main>

      <p className="login-foot">Echo always says it&rsquo;s an assistant when it calls.</p>
    </div>
  )
}

function BackIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  )
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  )
}
