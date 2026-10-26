import { apiClient } from './client'

export const searchApi = {
  run: ({ query, lat, lng }) =>
    apiClient.post('/api/v1/search', { query, lat: lat ?? null, lng: lng ?? null }),
}

const LOCATION_KEY = 'echo.lastLocation'
const ASKED_KEY = 'echo.locationAsked'
const MAX_AGE_MS = 6 * 60 * 60 * 1000 // a remembered fix is good for six hours

/**
 * Best-effort browser geolocation. Resolves to {lat, lng} or null (denied/
 * unavailable). Never rejects — the backend decides if a location is required.
 */
export function getGeolocation(timeoutMs = 8000) {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(null),
      { timeout: timeoutMs, maximumAge: 5 * 60 * 1000 },
    )
  })
}

/** 'granted' | 'prompt' | 'denied' | 'unknown' (browsers without the Permissions API). */
export async function queryGeolocationPermission() {
  if (!navigator.geolocation) return 'denied'
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' })
    return status.state
  } catch {
    return 'unknown'
  }
}

export function rememberLocation(coords) {
  try {
    sessionStorage.setItem(LOCATION_KEY, JSON.stringify({ ...coords, ts: Date.now() }))
  } catch {
    /* storage unavailable */
  }
}

export function getRememberedLocation() {
  try {
    const raw = sessionStorage.getItem(LOCATION_KEY)
    if (!raw) return null
    const { lat, lng, ts } = JSON.parse(raw)
    if (typeof lat !== 'number' || typeof lng !== 'number') return null
    if (Date.now() - ts > MAX_AGE_MS) return null
    return { lat, lng }
  } catch {
    return null
  }
}

/** Live position if the browser gives one, else the fix remembered at sign-in. */
export async function resolveLocation() {
  const live = await getGeolocation()
  if (live) {
    rememberLocation(live)
    return live
  }
  return getRememberedLocation()
}

export function wasLocationAskedThisSession() {
  try {
    return sessionStorage.getItem(ASKED_KEY) === '1'
  } catch {
    return false
  }
}

export function markLocationAsked() {
  try {
    sessionStorage.setItem(ASKED_KEY, '1')
  } catch {
    /* storage unavailable */
  }
}

/** Called on sign-out so the next sign-in asks again. */
export function forgetLocationState() {
  try {
    sessionStorage.removeItem(ASKED_KEY)
    sessionStorage.removeItem(LOCATION_KEY)
  } catch {
    /* storage unavailable */
  }
}
