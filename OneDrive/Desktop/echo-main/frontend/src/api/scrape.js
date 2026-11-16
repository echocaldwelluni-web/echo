import { apiClient } from './client'

const BASE = '/api/v1/scrape'

export const scrapeApi = {
  // Submit a scrape job — resolves to { job_id, status }.
  start: (params) => apiClient.post(BASE, params),
  // Poll a job — resolves to { job_id, status, result_count, results }.
  status: (jobId) => apiClient.get(`${BASE}/${jobId}`),
}
