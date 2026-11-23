import { apiClient } from './client'

const BASE = '/api/v1/billing'

export const billingApi = {
  status: () => apiClient.get(`${BASE}/status`),
  createSetupIntent: () => apiClient.post(`${BASE}/setup-intent`, {}),
  setDefault: (paymentMethodId) => apiClient.post(`${BASE}/default`, { payment_method_id: paymentMethodId }),
  updateCard: (fields) => apiClient.patch(`${BASE}/card`, fields),
  removeCard: () => apiClient.del(`${BASE}/card`),
}
