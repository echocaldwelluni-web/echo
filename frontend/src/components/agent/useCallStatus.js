import { useEffect, useRef, useState } from 'react'
import { sessionsApi } from '../../api/sessions'

const POLL_INTERVAL_MS = 3000

/**
 * Polls a call's live status + transcript until it completes (or fails).
 * Returns { data, error }.
 */
export function useCallStatus(sessionId, callId) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const timerRef = useRef(null)
  const cancelled = useRef(false)

  useEffect(() => {
    cancelled.current = false
    setData(null)
    setError(null)
    if (!sessionId || !callId) return

    const stop = () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = null
    }

    const poll = async () => {
      if (cancelled.current) return
      try {
        const res = await sessionsApi.callStatus(sessionId, callId)
        if (cancelled.current) return
        setData(res)
        const finished = res.completed || ['completed', 'failed', 'no-answer', 'busy', 'error'].includes(res.status)
        if (!finished) {
          timerRef.current = setTimeout(poll, POLL_INTERVAL_MS)
        }
      } catch (err) {
        if (cancelled.current) return
        setError(err.message || 'Could not fetch call status.')
        timerRef.current = setTimeout(poll, POLL_INTERVAL_MS) // keep trying
      }
    }

    poll()
    return () => {
      cancelled.current = true
      stop()
    }
  }, [sessionId, callId])

  return { data, error }
}
