import { useEffect, useRef, useState } from 'react'
import { sessionsApi } from '../../api/sessions'

const POLL_INTERVAL_MS = 2000

/**
 * Polls a session's website-crawl progress (website_summaries).
 * Returns the summary object: { status, total, completed, sites } or null.
 * Polling stops automatically once status is 'done' or 'error'.
 *
 * `onComplete` fires once (edge-triggered) the first time status becomes
 * 'done' for a given session — used to drive Assisted/Autopilot auto-actions.
 */
export function useWebsiteCrawl(sessionId, onComplete) {
  const [data, setData] = useState(null)
  const timerRef = useRef(null)
  const cancelled = useRef(false)
  const completedFired = useRef(null) // sessionId this already fired for

  useEffect(() => {
    cancelled.current = false
    setData(null)
    if (!sessionId) return

    const stop = () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = null
    }

    const poll = async () => {
      if (cancelled.current) return
      try {
        const summary = await sessionsApi.websiteCrawlStatus(sessionId)
        if (cancelled.current) return
        setData(summary)
        if (summary?.status === 'running') {
          timerRef.current = setTimeout(poll, POLL_INTERVAL_MS)
        } else if (summary?.status === 'done' && completedFired.current !== sessionId) {
          completedFired.current = sessionId
          onComplete?.(summary)
        }
      } catch {
        // leave last-known state; stop polling on error
      }
    }

    poll()
    return () => {
      cancelled.current = true
      stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  return data
}
