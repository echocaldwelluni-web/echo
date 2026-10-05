import { apiClient } from './client'

export const searchApi = {
  run: ({ query, lat, lng }) =>
    apiClient.post('/api/v1/search', { query, lat: lat ?? null, lng: lng ?? null }),
}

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
      { timeout: timeoutMs },
    )
  })
}
