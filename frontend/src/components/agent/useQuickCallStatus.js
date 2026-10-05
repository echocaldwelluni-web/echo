import { useEffect, useRef, useState } from 'react'
import { quickCallApi } from '../../api/quickcall'
import { manualCallApi } from '../../api/manualcall'

const POLL_INTERVAL_MS = 3000
const DONE = ['completed', 'failed', 'no-answer', 'busy', 'error']

/**
 * Polls a session-less call's status + transcript until it finishes.
 * `fetcher` must be a stable module-level function taking the call id.
 */
export function useStandaloneCallStatus(callId, fetcher) {
  const [data, setData] = useState(null)
  const timerRef = useRef(null)
  const cancelled = useRef(false)

  useEffect(() => {
    cancelled.current = false
    setData(null)
    if (!callId) return

    const stop = () => { if (timerRef.current) clearTimeout(timerRef.current); timerRef.current = null }

    const poll = async () => {
      if (cancelled.current) return
      try {
        const res = await fetcher(callId)
        if (cancelled.current) return
        setData(res)
        const finished = res.completed || DONE.includes(res.status)
        if (!finished) timerRef.current = setTimeout(poll, POLL_INTERVAL_MS)
      } catch {
        timerRef.current = setTimeout(poll, POLL_INTERVAL_MS)
      }
    }

    poll()
    return () => { cancelled.current = true; stop() }
  }, [callId, fetcher])

  return data
}

export const useQuickCallStatus = (callId) => useStandaloneCallStatus(callId, quickCallApi.status)
export const useManualCallStatus = (callId) => useStandaloneCallStatus(callId, manualCallApi.status)
