import { useEffect, useRef, useState } from 'react'
import { apiClient } from '../../api/client'
import OnboardingModal from './OnboardingModal'
import LocationPrompt from '../LocationPrompt'

/**
 * Wraps protected content. On mount it loads the client profile and, if the
 * onboarding-required fields are missing, overlays the onboarding modal.
 *
 * States: 'loading' | 'needed' | 'complete' | 'error'
 * On 'error' the app is NOT blocked — children render so a transient API hiccup
 * can't lock the user out.
 */
export default function OnboardingGate({ children }) {
  const [status, setStatus] = useState('loading')
  const [profile, setProfile] = useState(null)
  const fetched = useRef(false)

  useEffect(() => {
    if (fetched.current) return
    fetched.current = true

    apiClient
      .get('/api/v1/client/profile')
      .then((data) => {
        setProfile(data)
        setStatus(data.onboarding_complete ? 'complete' : 'needed')
      })
      .catch(() => setStatus('error'))
  }, [])

  if (status === 'loading') {
    return (
      <div className="loading-screen">
        <div className="loading-spinner" />
      </div>
    )
  }

  return (
    <>
      {children}
      {status !== 'needed' && <LocationPrompt />}
      {status === 'needed' && (
        <OnboardingModal
          profile={profile}
          onComplete={(updated) => {
            setProfile(updated)
            setStatus('complete')
          }}
        />
      )}
    </>
  )
}
