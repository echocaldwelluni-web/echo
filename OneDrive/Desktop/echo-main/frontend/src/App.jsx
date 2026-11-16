import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { AutomationProvider } from './context/AutomationContext'
import ProtectedRoute from './components/ProtectedRoute'
import OnboardingGate from './components/onboarding/OnboardingGate'
import CookieConsent from './components/CookieConsent'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Settings from './pages/Settings'
import AuthCallback from './pages/AuthCallback'
import AppWorkspace from './components/AppWorkspace'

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
                    <AppWorkspace />
                  </OnboardingGate>
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="settings" element={<Settings />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <CookieConsent />
        </AuthProvider>
      </AutomationProvider>
    </BrowserRouter>
  )
}
