import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { AutomationProvider } from './context/AutomationContext'
import ProtectedRoute from './components/ProtectedRoute'
import OnboardingGate from './components/onboarding/OnboardingGate'
import CookieConsent from './components/CookieConsent'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import AuthCallback from './pages/AuthCallback'

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AutomationProvider>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route
              path="/app"
              element={
                <ProtectedRoute>
                  <OnboardingGate>
                    <Dashboard />
                  </OnboardingGate>
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <CookieConsent />
        </AuthProvider>
      </AutomationProvider>
    </BrowserRouter>
  )
}
