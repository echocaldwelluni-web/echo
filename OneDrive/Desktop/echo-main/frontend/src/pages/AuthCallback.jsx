import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiClient } from '../api/client'

export default function AuthCallback() {
  const navigate = useNavigate()
  const { setUser } = useAuth()
  const done = useRef(false)
  const [error, setError] = useState(null)
  const [debug, setDebug] = useState(null)

  useEffect(() => {
    // React StrictMode mounts twice in dev — only run once.
    if (done.current) return
    done.current = true

    // Implicit flow: Supabase returns tokens in the URL fragment (#...).
    const hash = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash
    const hashParams = new URLSearchParams(hash)
    const queryParams = new URLSearchParams(window.location.search)

    const accessToken = hashParams.get('access_token')
    const refreshToken = hashParams.get('refresh_token')

    // Supabase reports auth errors in either the fragment or the query string.
    const errDesc =
      hashParams.get('error_description') || queryParams.get('error_description')
    if (errDesc) {
      setError(decodeURIComponent(errDesc))
      return
    }

    if (!accessToken) {
      // Nothing usable came back — show exactly what we received so we can diagnose.
      setError('No access token in the redirect. See details below.')
      setDebug({
        fullUrl: window.location.href,
        search: window.location.search || '(empty)',
        hash: window.location.hash || '(empty)',
      })
      return
    }

    localStorage.setItem('access_token', accessToken)
    if (refreshToken) localStorage.setItem('refresh_token', refreshToken)
    // Clean the tokens out of the address bar.
    window.history.replaceState(null, '', '/auth/callback')

    // Create/update the users-table row, then load the profile.
    apiClient
      .post('/api/v1/auth/sync', {})
      .then((profile) => {
        setUser(profile)
        navigate('/app', { replace: true })
      })
      .catch((err) => {
        setError(`Sign-in succeeded but profile sync failed: ${err.message}`)
      })
  }, [])

  if (error) {
    return (
      <div style={panelStyle}>
        <h2 style={{ color: '#dc2626', margin: 0 }}>Sign-in problem</h2>
        <p style={{ maxWidth: 520, textAlign: 'center' }}>{error}</p>
        {debug && (
          <pre style={preStyle}>{JSON.stringify(debug, null, 2)}</pre>
        )}
        <button style={btnStyle} onClick={() => navigate('/login', { replace: true })}>
          Back to login
        </button>
      </div>
    )
  }

  return (
    <div style={panelStyle}>
      <div style={spinnerStyle} />
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
      <span style={{ color: '#6b7280' }}>Completing sign-in…</span>
    </div>
  )
}

const panelStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  height: '100vh',
  gap: '16px',
  fontFamily: 'system-ui, sans-serif',
  padding: '24px',
}

const spinnerStyle = {
  width: 32,
  height: 32,
  border: '3px solid #e5e7eb',
  borderTopColor: '#3b82f6',
  borderRadius: '50%',
  animation: 'spin 0.8s linear infinite',
}

const preStyle = {
  background: '#f3f4f6',
  border: '1px solid #e5e7eb',
  borderRadius: 8,
  padding: 16,
  fontSize: 12,
  maxWidth: 640,
  overflowX: 'auto',
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-all',
}

const btnStyle = {
  padding: '10px 20px',
  borderRadius: 8,
  border: 'none',
  background: '#3b82f6',
  color: 'white',
  fontWeight: 600,
  cursor: 'pointer',
}
