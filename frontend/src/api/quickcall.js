import { apiClient } from './client'

const BASE = '/api/v1/quick-call'

export const quickCallApi = {
  // Step 1: work out who to call (number in the prompt, or an Apify lookup).
  resolve: (prompt, coords) =>
    apiClient.post(`${BASE}/resolve`, { prompt, lat: coords?.lat, lng: coords?.lng }),
  // Step 2: dial the resolved target.
  place: (payload) => apiClient.post(BASE, payload),
  status: (callId) => apiClient.get(`${BASE}/${callId}`),
}
