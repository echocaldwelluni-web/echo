import { apiClient } from './client'

const BASE = '/api/v1/quick-call'

export const quickCallApi = {
  // Expand a rough note into a full call plan (editable before the call).
  plan: (prompt) => apiClient.post(`${BASE}/plan`, { prompt }),
  // Step 1: read the number and the instructions out of the note.
  resolve: (prompt) => apiClient.post(`${BASE}/resolve`, { prompt }),
  // Step 2: dial the resolved target.
  place: (payload) => apiClient.post(BASE, payload),
  status: (callId) => apiClient.get(`${BASE}/${callId}`),
}
