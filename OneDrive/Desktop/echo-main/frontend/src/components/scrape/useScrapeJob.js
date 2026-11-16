import { useCallback, useEffect, useRef, useState } from 'react'
import { scrapeApi } from '../../api/scrape'

const POLL_INTERVAL_MS = 1500

/**
 * Drives an async scrape job: submit → poll → results.
 *
 * status: 'idle' | 'submitting' | 'running' | 'done' | 'failed'
 * Returns { status, results, resultCount, error, elapsed, start, reset }.
 */
export function useScrapeJob() {
  const [status, setStatus] = useState('idle')
  const [results, setResults] = useState([])
  const [resultCount, setResultCount] = useState(0)
  const [error, setError] = useState(null)
  const [elapsed, setElapsed] = useState(0)

  const timerRef = useRef(null)
  const tickRef = useRef(null)
  const startedAt = useRef(null)
  const cancelled = useRef(false)

  const cleanup = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    if (tickRef.current) clearInterval(tickRef.current)
    timerRef.current = null
    tickRef.current = null
  }, [])

  // Stop everything on unmount.
  useEffect(() => () => { cancelled.current = true; cleanup() }, [cleanup])

  const reset = useCallback(() => {
    cancelled.current = true
    cleanup()
    setStatus('idle')
    setResults([])
    setResultCount(0)
    setError(null)
    setElapsed(0)
  }, [cleanup])

  const start = useCallback(async (params) => {
    cancelled.current = false
    cleanup()
    setStatus('submitting')
    setResults([])
    setResultCount(0)
    setError(null)
    setElapsed(0)
    startedAt.current = Date.now()

    // Live elapsed-seconds counter for the UI.
    tickRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt.current) / 1000))
    }, 1000)

    const poll = async (jobId) => {
      if (cancelled.current) return
      try {
        const res = await scrapeApi.status(jobId)
        if (cancelled.current) return

        // Reflect whatever results exist so far — this streams them in one by one.
        if (res.results) {
          setResults(res.results)
          setResultCount(res.result_count ?? res.results.length)
        }

        if (res.status === 'done') {
          cleanup()
          setStatus('done')
        } else if (res.status === 'failed') {
          cleanup()
          setError('The scrape job failed. Please try again.')
          setStatus('failed')
        } else {
          setStatus('running')
          timerRef.current = setTimeout(() => poll(jobId), POLL_INTERVAL_MS)
        }
      } catch (err) {
        if (cancelled.current) return
        cleanup()
        setError(err.message || 'Failed to check scrape status.')
        setStatus('failed')
      }
    }

    try {
      const { job_id } = await scrapeApi.start(params)
      if (cancelled.current) return
      setStatus('running')
      poll(job_id)
    } catch (err) {
      cleanup()
      setError(err.message || 'Could not start scraping. Is the scraper service running?')
      setStatus('failed')
    }
  }, [cleanup])

  return { status, results, resultCount, error, elapsed, start, reset }
}
