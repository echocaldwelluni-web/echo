import { apiClient } from './client'

const BASE = '/api/v1/billing'

export const billingApi = {
  status: () => apiClient.get(`${BASE}/status`),
  createSetupIntent: () => apiClient.post(`${BASE}/setup-intent`, {}),
}
