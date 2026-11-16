/* Dev-only demo mode: lets the app run past login with zero backend, using
   an in-memory mock API (see mockServer.js). Structurally impossible in a
   production build — `import.meta.env.DEV` is compiled to `false` by Vite
   for `npm run build`, so this whole branch (and its callers) is dropped. */
const FLAG_KEY = 'echo.devMock'

export function isMockMode() {
  return import.meta.env.DEV && localStorage.getItem(FLAG_KEY) === '1'
}

export function enableMockMode() {
  localStorage.setItem(FLAG_KEY, '1')
  localStorage.setItem('access_token', 'dev-mock-token')
}

export function disableMockMode() {
  localStorage.removeItem(FLAG_KEY)
  localStorage.removeItem('access_token')
  localStorage.removeItem('refresh_token')
}
