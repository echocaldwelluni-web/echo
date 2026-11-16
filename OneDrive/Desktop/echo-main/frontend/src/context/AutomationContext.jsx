import { createContext, useContext, useEffect, useState } from 'react'

const AutomationContext = createContext(null)

const STORAGE_KEY = 'echo.pipelineMode'
export const MODES = ['manual', 'assisted', 'autopilot']

function readStoredMode() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return MODES.includes(stored) ? stored : 'manual'
  } catch {
    return 'manual'
  }
}

/**
 * App-wide pipeline automation level — a pure client preference, independent
 * of any single chat session. Manual: nothing runs on its own (today's
 * behavior). Assisted: the app suggests/pre-fills each step but still waits
 * for a click. Autopilot: the app runs the analysis + agent setup on its
 * own, but never fires the final call-initiation without an explicit click.
 */
export function AutomationProvider({ children }) {
  const [mode, setModeState] = useState(readStoredMode)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, mode)
    } catch {
      // ignore storage failures (e.g. private browsing)
    }
  }, [mode])

  const setMode = (next) => {
    if (MODES.includes(next)) setModeState(next)
  }

  const value = { mode, setMode, isManual: mode === 'manual', isAssisted: mode === 'assisted', isAutopilot: mode === 'autopilot' }

  return <AutomationContext.Provider value={value}>{children}</AutomationContext.Provider>
}

export function useAutomation() {
  const ctx = useContext(AutomationContext)
  if (!ctx) throw new Error('useAutomation must be used within an AutomationProvider')
  return ctx
}
