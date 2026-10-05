import { apiClient } from './client'

const BASE = '/api/v1/manual-call'

export const manualCallApi = {
  // Dial every number with one shared context. No lookup, no scraping.
  place: (phoneNumbers, context) => apiClient.post(BASE, { phone_numbers: phoneNumbers, context }),
  status: (callId) => apiClient.get(`${BASE}/${callId}`),
  // Streams a Claude summary of the batch's transcripts.
  summarize: (calls, onEvent) => apiClient.postStream(`${BASE}/summarize`, { calls }, onEvent),
}
