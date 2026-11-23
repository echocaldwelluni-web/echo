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

/** 'light' | 'dark' | 'system' (nothing stored, follow the OS). */
export function getPreference() {
  return getStoredTheme() || 'system'
}

export function setPreference(pref) {
  if (pref === 'system') {
    try {
      localStorage.removeItem(KEY)
    } catch {
      /* storage unavailable */
    }
    applyTheme(getTheme(), { persist: false })
    return
  }
  applyTheme(pref)
}

// Follow OS changes while no explicit choice is stored.
if (typeof window !== 'undefined' && window.matchMedia) {
  try {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (!getStoredTheme()) applyTheme(getTheme(), { persist: false })
    })
  } catch {
    /* older browsers */
  }
}

export function useTheme() {
  const [theme, setLocal] = useState(getTheme)
  const [preference, setPrefLocal] = useState(getPreference)

  useEffect(() => {
    const fn = (t) => {
      setLocal(t)
      setPrefLocal(getPreference())
    }
    listeners.add(fn)
    return () => listeners.delete(fn)
  }, [])

  const setTheme = useCallback((t) => applyTheme(t), [])
  const toggle = useCallback(() => applyTheme(theme === 'dark' ? 'light' : 'dark'), [theme])
  const choose = useCallback((pref) => setPreference(pref), [])

  return { theme, preference, isDark: theme === 'dark', setTheme, toggle, choose }
}
