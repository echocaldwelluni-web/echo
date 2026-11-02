import { useCallback, useEffect, useState } from 'react'

/**
 * Site-wide light/dark theme. The `dark` class on <html> drives both the
 * landing page's Tailwind `dark:` styles and the app's CSS tokens
 * (src/styles/tokens.css). index.html applies the stored choice before
 * first paint so there is no flash.
 */
const KEY = 'echo-theme'
const listeners = new Set()

export function getStoredTheme() {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'dark' || v === 'light') return v
  } catch {
    /* storage unavailable */
  }
  return null
}

export function getTheme() {
  const stored = getStoredTheme()
  if (stored) return stored
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark'
  return 'light'
}

export function applyTheme(theme, { persist = true } = {}) {
  const el = document.documentElement
  el.classList.toggle('dark', theme === 'dark')
  el.style.colorScheme = theme
  if (persist) {
    try {
      localStorage.setItem(KEY, theme)
    } catch {
      /* storage unavailable */
    }
  }
  listeners.forEach((fn) => fn(theme))
}

export function useTheme() {
  const [theme, setLocal] = useState(getTheme)

  useEffect(() => {
    listeners.add(setLocal)
    return () => listeners.delete(setLocal)
  }, [])

  const setTheme = useCallback((t) => applyTheme(t), [])
  const toggle = useCallback(() => applyTheme(theme === 'dark' ? 'light' : 'dark'), [theme])

  return { theme, isDark: theme === 'dark', setTheme, toggle }
}
