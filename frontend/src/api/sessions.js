import { apiClient } from './client'

const BASE = '/api/v1/sessions'

// Thin, typed-by-convention wrapper around the sessions endpoints.
export const sessionsApi = {
  list: () => apiClient.get(BASE),
  create: (sessionName, scrapedMaps) =>
    apiClient.post(BASE, {
      session_name: sessionName ?? null,
      scraped_maps: scrapedMaps ?? null,
    }),
  get: (id) => apiClient.get(`${BASE}/${id}`),
  rename: (id, sessionName) => apiClient.patch(`${BASE}/${id}`, { session_name: sessionName }),
  remove: (id) => apiClient.del(`${BASE}/${id}`),
  sendMessage: (id, content) => apiClient.post(`${BASE}/${id}/messages`, { content }),
  sendMessageStream: (id, content, onEvent, coords) =>
    apiClient.postStream(`${BASE}/${id}/messages/stream`, { content, lat: coords?.lat ?? null, lng: coords?.lng ?? null }, onEvent),
  startWebsiteCrawl: (id) => apiClient.post(`${BASE}/${id}/crawl-websites`, {}),
  websiteCrawlStatus: (id) => apiClient.get(`${BASE}/${id}/crawl-websites`),
  getAgentData: (id, { regenerate = false } = {}) =>
    apiClient.get(`${BASE}/${id}/agent${regenerate ? '?regenerate=true' : ''}`),
  initiateAgent: (id, payload) => apiClient.post(`${BASE}/${id}/agent/initiate`, payload),
  testCall: (id, payload) => apiClient.post(`${BASE}/${id}/agent/test-call`, payload),
  callStatus: (id, callId) => apiClient.get(`${BASE}/${id}/agent/call/${callId}`),
  listCalls: (id) => apiClient.get(`${BASE}/${id}/calls`),
  summarizeCalls: (id, onEvent) =>
    apiClient.postStream(`${BASE}/${id}/agent/summarize-calls`, {}, onEvent),
}
