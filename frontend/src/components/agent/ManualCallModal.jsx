import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { manualCallApi } from '../../api/manualcall'
import { useManualCallStatus } from './useQuickCallStatus'
import VoiceField from '../VoiceField'

const DONE = ['completed', 'failed', 'no-answer', 'busy', 'error']
const ERR = ['failed', 'no-answer', 'busy', 'error']
const STATUS_LABELS = {
  queued: 'Queued', ringing: 'Ringing…', 'in-progress': 'In progress',
  in_progress: 'In progress', started: 'In progress', completed: 'Completed',
  failed: 'Failed', 'no-answer': 'No answer', busy: 'Busy', error: 'Error',
  initiated: 'Connecting…',
}

const SLOTS = 5          // five numbers, five boxes
const DIGITS = 10        // US numbers only — the +1 is added for you

const digitsOf = (v) => (v || '').replace(/\D/g, '').slice(0, DIGITS)

/** (415) 555-1234 — formatted as you type. */
function formatDigits(d) {
  if (d.length <= 3) return d
  if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`
}

/**
 * Manual calls: type up to five 10-digit numbers, one context, dial them all.
 * No scraping, no lookup, no AI parsing of who to call.
 */
export default function ManualCallModal({ onClose }) {
  const [slots, setSlots] = useState(Array(SLOTS).fill(''))
  const [context, setContext] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [batch, setBatch] = useState(null)
  const inputs = useRef([])

  // Complete numbers only — a half-typed box is simply ignored.
  const ready = useMemo(() => slots.filter((d) => d.length === DIGITS), [slots])
  const partial = slots.some((d) => d.length > 0 && d.length < DIGITS)
  const canCall = ready.length > 0 && !partial && context.trim() && !submitting

  const setSlot = (i, digits) => setSlots((prev) => prev.map((d, j) => (j === i ? digits : d)))

  const onChange = (i, raw) => {
    const d = digitsOf(raw)
    setSlot(i, d)
    // Jump to the next empty box once this one is full.
    if (d.length === DIGITS && i < SLOTS - 1) inputs.current[i + 1]?.focus()
  }

  // Pasting a list fills the remaining boxes instead of cramming one.
  const onPaste = (i, e) => {
    const chunks = e.clipboardData.getData('text').split(/[^\d+]+/).map(digitsOf).filter((d) => d.length === DIGITS)
    if (chunks.length < 2) return
    e.preventDefault()
    setSlots((prev) => {
      const next = [...prev]
      chunks.forEach((d, k) => { if (i + k < SLOTS) next[i + k] = d })
      return next
    })
    inputs.current[Math.min(i + chunks.length, SLOTS - 1)]?.focus()
  }

  const onKeyDown = (i, e) => {
    if (e.key === 'Backspace' && !slots[i] && i > 0) inputs.current[i - 1]?.focus()
  }

  const callAll = async () => {
    if (!canCall) return
    setSubmitting(true)
    setError(null)
    try {
      setBatch(await manualCallApi.place(ready, context.trim()))
    } catch (err) {
      setError(err.message || 'Could not place the calls.')
      setSubmitting(false)
    }
  }

  if (batch) return <BatchView batch={batch} onClose={onClose} />

  return (
    <div className="qc-overlay" role="dialog" aria-modal="true">
      <div className="qc-modal">
        <header className="qc-header">
          <span className="qc-icon" aria-hidden="true">⌗</span>
          <div className="qc-head-text">
            <h2 className="qc-title">Manual calls</h2>
            <p className="qc-sub">Up to five numbers, one context — dialed all at once.</p>
          </div>
          <button className="qc-close" onClick={onClose} aria-label="Close">✕</button>
        </header>

        <div className="qc-body">
          <div className="mc-field">
            <div className="mc-field-head">
              <label className="qc-label">Phone numbers</label>
              <span className="mc-count">{ready.length} of {SLOTS} ready</span>
            </div>

            <div className="mc-slots">
              {slots.map((d, i) => (
                <div key={i} className={`mc-slot ${d.length === DIGITS ? 'is-full' : ''}`}>
                  <span className="mc-slot-num">{i + 1}</span>
                  <span className="mc-slot-cc">+1</span>
                  <input
                    ref={(el) => { inputs.current[i] = el }}
                    className="mc-slot-input"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="(555) 000-0000"
                    value={formatDigits(d)}
                    onChange={(e) => onChange(i, e.target.value)}
                    onPaste={(e) => onPaste(i, e)}
                    onKeyDown={(e) => onKeyDown(i, e)}
                    autoFocus={i === 0}
                    aria-label={`Phone number ${i + 1}`}
                  />
                  {d.length === DIGITS && <span className="mc-slot-tick">✓</span>}
                </div>
              ))}
            </div>
            <p className="mc-hint">
              Ten digits each — no country code needed. Leave boxes blank to call fewer.
            </p>
          </div>

          <div className="mc-field">
            <label className="qc-label" htmlFor="mc-context">Call context</label>
            <VoiceField value={context} onChange={setContext} disabled={submitting}>
              <textarea
                id="mc-context"
                className="qc-textarea mc-context"
                placeholder="Introduce yourself as calling on my behalf, ask whether they have a two-bedroom unit available from September, and get the monthly rent and the deposit."
                value={context}
                onChange={(e) => setContext(e.target.value)}
                disabled={submitting}
              />
            </VoiceField>
            <p className="mc-hint">Every number gets this same context, word for word.</p>
          </div>

          {error && <div className="qc-error">{error}</div>}
        </div>

        <footer className="qc-footer">
          <span className="qc-kbd-hint">
            {submitting ? 'Dialing…'
              : partial ? 'Finish or clear the partial number'
              : 'All calls start at the same time'}
          </span>
          <div className="qc-actions">
            <button className="qc-btn-ghost" onClick={onClose} disabled={submitting}>Cancel</button>
            <button className="qc-btn-primary" onClick={callAll} disabled={!canCall}>
              {submitting ? 'Dialing…' : ready.length
                ? `Call ${ready.length} number${ready.length === 1 ? '' : 's'}`
                : 'Call'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}

function BatchView({ batch, onClose }) {
  const calls = batch.calls || []
  const live = calls.filter((c) => c.call_id)
  const [statuses, setStatuses] = useState({})   // call_id → status, reported up by cards
  const [summary, setSummary] = useState(null)   // streamed markdown
  const [summarizing, setSummarizing] = useState(false)

  // Stable so the cards' reporting effect doesn't re-fire on every re-render.
  const report = useCallback((callId, status) => {
    setStatuses((prev) => (prev[callId] === status ? prev : { ...prev, [callId]: status }))
  }, [])

  // Only offer the summary once every call has actually finished.
  const allDone = live.length > 0 && live.every((c) => DONE.includes(statuses[c.call_id]))

  const summarize = async () => {
    if (summarizing) return
    setSummarizing(true)
    setSummary('')
    try {
      await manualCallApi.summarize(live, (event) => {
        if (event.type === 'delta') setSummary((s) => (s || '') + event.text)
        else if (event.type === 'error') setSummary((s) => s || `⚠️ ${event.message}`)
      })
    } catch (err) {
      setSummary((s) => s || `⚠️ ${err.message || 'Could not summarize the calls.'}`)
    } finally {
      setSummarizing(false)
    }
  }

  return (
    <div className="calls-overlay" role="dialog" aria-modal="true">
      <div className="calls-modal">
        <header className="calls-header">
          <div>
            <h2 className="calls-title">Manual calls</h2>
            <p className="calls-sub">
              {batch.initiated} call{batch.initiated === 1 ? '' : 's'} placed
              {batch.failed ? ` · ${batch.failed} failed to start` : ''} · transcripts update live
            </p>
          </div>
          <button className="calls-close" onClick={onClose} aria-label="Close">✕</button>
        </header>

        {batch.context && (
          <details className="qc-objective mc-objective">
            <summary>Call context</summary>
            <p>{batch.context}</p>
          </details>
        )}

        <div className="calls-grid">
          {calls.map((call, i) => (
            <ManualCallCard key={call.call_id || `f-${i}`} call={call} onStatus={report} />
          ))}
        </div>

        {summary !== null && (
          <div className="mc-summary">
            <div className="mc-summary-head">
              <span className="mc-summary-title">✦ Summary of results</span>
              {summarizing && <span className="mc-summary-live">writing…</span>}
            </div>
            <div className="msg-markdown mc-summary-body">
              {summary
                ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{summary}</ReactMarkdown>
                : <p className="mc-summary-wait">Reading the transcripts…</p>}
            </div>
          </div>
        )}

        <footer className="calls-footer">
          <span className="calls-foot-hint">
            {allDone
              ? 'All calls finished — have the assistant pull out the answers.'
              : 'Calls end automatically at the duration cap.'}
          </span>
          <div className="qc-actions">
            {live.length > 0 && (
              <button className="calls-summarize" onClick={summarize} disabled={summarizing || !allDone}
                      title={allDone ? '' : 'Available once every call has finished'}>
                {summarizing ? 'Summarizing…' : summary ? '✦ Summarize again' : '✦ Summarize results'}
              </button>
            )}
            <button className="qc-btn-ghost" onClick={onClose}>Close</button>
          </div>
        </footer>
      </div>
    </div>
  )
}

function ManualCallCard({ call, onStatus }) {
  // Numbers Bland refused never get a call id — show why, statically.
  if (!call.call_id) {
    return (
      <div className="call-card">
        <CardHead phone={call.phone} status="failed" />
        <div className="call-card-body call-card-empty">{call.error || 'Could not start this call.'}</div>
      </div>
    )
  }
  return <LiveManualCard call={call} onStatus={onStatus} />
}

function LiveManualCard({ call, onStatus }) {
  const data = useManualCallStatus(call.call_id)
  const status = data?.status || 'initiated'
  const completed = data?.completed || DONE.includes(status)
  const transcript = data?.transcript || []
  const bodyRef = useRef(null)

  useEffect(() => {
    const el = bodyRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [transcript.length])

  // Let the batch know when this call reaches a terminal state.
  useEffect(() => {
    if (completed) onStatus(call.call_id, DONE.includes(status) ? status : 'completed')
  }, [completed, status, call.call_id, onStatus])

  return (
    <div className="call-card">
      <CardHead phone={call.phone} status={status} />
      <div className="call-card-body" ref={bodyRef}>
        {transcript.length === 0 ? (
          <div className="call-card-empty">
            {completed ? 'No transcript recorded.' : 'Waiting for the conversation…'}
          </div>
        ) : (
          <div className="call-lines">
            {transcript.map((line, i) => (
              <div key={i} className={`call-line call-line--${line.role}`}>
                <span className="call-line-role">{line.role === 'user' ? 'Them' : 'Agent'}</span>
                <span className="call-line-text">{line.text}</span>
              </div>
            ))}
            {!completed && <span className="call-typing">●●●</span>}
          </div>
        )}
      </div>
      {data?.duration_seconds != null && (
        <div className="call-card-foot">Duration: {formatDuration(data.duration_seconds)}</div>
      )}
    </div>
  )
}

function CardHead({ phone, status }) {
  const completed = DONE.includes(status)
  const isError = ERR.includes(status)
  return (
    <div className="call-card-head">
      <div className="call-card-id">
        <span className="call-card-name mc-card-phone">{prettyPhone(phone)}</span>
      </div>
      <span className={`call-badge ${isError ? 'err' : completed ? 'done' : 'live'}`}>
        {!completed && !isError && <span className="call-badge-dot" />}
        {STATUS_LABELS[status] || status}
      </span>
    </div>
  )
}

/** +14155551234 → +1 (415) 555-1234 */
function prettyPhone(phone) {
  const m = /^\+1(\d{10})$/.exec(phone || '')
  return m ? `+1 ${formatDigits(m[1])}` : phone
}

function formatDuration(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}
