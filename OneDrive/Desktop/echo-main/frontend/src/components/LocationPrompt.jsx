import { useEffect, useState } from 'react'
import {
  getGeolocation,
  markLocationAsked,
  queryGeolocationPermission,
  rememberLocation,
  wasLocationAskedThisSession,
} from '../api/search'

/**
 * Shown once per sign-in when the browser hasn't granted location yet.
 * With permission, Echo can search near you when a request names no place.
 * If permission is already granted it quietly records a fix and shows nothing.
 */
export default function LocationPrompt() {
  const [state, setState] = useState('checking') // checking | hidden | ask | denied | working

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (wasLocationAskedThisSession()) return setState('hidden')
      const permission = await queryGeolocationPermission()
      if (cancelled) return
      if (permission === 'granted') {
        const coords = await getGeolocation()
        if (coords) rememberLocation(coords)
        markLocationAsked()
        return setState('hidden')
      }
      setState(permission === 'denied' ? 'denied' : 'ask')
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const allow = async () => {
    setState('working')
    const coords = await getGeolocation(15000)
    markLocationAsked()
    if (coords) {
      rememberLocation(coords)
      setState('hidden')
    } else {
      setState('denied')
    }
  }

  const dismiss = () => {
    markLocationAsked()
    setState('hidden')
  }

  if (state === 'checking' || state === 'hidden') return null

  const denied = state === 'denied'

  return (
    <div className="onb-overlay loc-overlay" role="dialog" aria-modal="true" aria-labelledby="loc-title">
      <div className="onb-card loc-card">
        <div className="onb-header">
          <div className="onb-icon" aria-hidden="true">
            <PinIcon />
          </div>
          <h2 id="loc-title" className="onb-title">
            {denied ? 'Location is blocked' : 'Let Echo know where you are'}
          </h2>
          <p className="onb-subtitle">
            {denied
              ? 'Your browser is blocking location for this site. To search near you without naming a place, allow location in the address-bar site settings, then reload.'
              : 'When a request doesn’t name a place, Echo searches near you. Your location is only used for that, and only while you’re signed in.'}
          </p>
        </div>
        <div className="loc-actions">
          {!denied && (
            <button type="button" className="onb-submit loc-allow" onClick={allow} disabled={state === 'working'}>
              {state === 'working' ? 'Waiting for your browser…' : 'Allow location'}
            </button>
          )}
          <button type="button" className="loc-later" onClick={dismiss}>
            {denied ? 'Got it' : 'Not now'}
          </button>
          <p className="onb-footnote">You can always name a place in your request instead.</p>
        </div>
      </div>
    </div>
  )
}

function PinIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  )
}
