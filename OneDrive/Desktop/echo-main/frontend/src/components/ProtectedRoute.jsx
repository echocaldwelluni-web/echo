import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner" />
      </div>
    )
  }

  // Supabase may land on the root URL (its Site URL) instead of /auth/callback.
  // If the implicit-flow tokens arrived in the fragment, forward them to the
  // callback page so they get processed instead of bouncing to /login.
  if (!user && window.location.hash.includes('access_token')) {
    return <Navigate to={`/auth/callback${window.location.hash}`} replace />
  }

  return user ? children : <Navigate to="/login" replace />
}
