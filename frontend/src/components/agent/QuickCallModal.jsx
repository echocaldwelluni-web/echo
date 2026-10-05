import { useEffect, useRef, useState } from 'react'
import { quickCallApi } from '../../api/quickcall'
import { getGeolocation } from '../../api/search'
import { useQuickCallStatus } from './useQuickCallStatus'

const DONE = ['completed', 'failed', 'no-answer', 'busy', 'error']
const ERR = ['failed', 'no-answer', 'busy', 'error']
const STATUS_LABELS = {
  queued: 'Queued', ringing: 'Ringing…', 'in-progress': 'In progress',
  in_progress: 'In progress', started: 'In progress', completed: 'Completed',
  failed: 'Failed', 'no-answer': 'No answer', busy: 'Busy', error: 'Error',
  initiated: 'Connecting…',
}

const EXAMPLES = [
  'Call the highest-rated emergency plumber in Brooklyn and ask what they charge for a burst pipe tonight.',
  "Call Joe's Pizza in Manhattan and ask if they cater for 30 people next Friday.",
  'Call +1 415 555 1234 and ask whether they have appointments this week.',
]

/**
 * Standalone quick call: describe the call in plain language → we resolve the
 * target (a number in the prompt, or a Google Maps lookup via Apify) → dial it
 * and stream the transcript live.
 */
export default function QuickCallModal({ onClose }) {
  const [prompt, setPrompt] = useState('')
  const [phase, setPhase] = useState('compose') // compose | working | live
  const [step, setStep] = useState(null)        // reading | searching | dialing
  const [target, setTarget] = useState(null)    // resolved { phone_number, business, context }
  const [error, setError] = useState(null)
  const [call, setCall] = useState(null)        // { callId, phone, business, context }

  const run = async () => {
    const text = prompt.trim()
    if (!text || phase === 'working') return
    setError(null)
    setTarget(null)
    setPhase('working')
    setStep('reading')

    try {
      const coords = await getGeolocation() // best-effort; only used if no place is named
      setStep('searching')
      const resolved = await quickCallApi.resolve(text, coords)
      setTarget(resolved)

      setStep('dialing')
      const placed = await quickCallApi.place({
        prompt: text,
        phone_number: resolved.phone_number,
        context: resolved.context,
        business: resolved.business,
      })
      setCall({
        callId: placed.call_id,
        phone: placed.phone_number,
        business: resolved.business,
        context: resolved.context,
      })
      setPhase('live')
    } catch (err) {
      setError(err.message || 'Could not place the call.')
      setPhase('compose')
      setStep(null)
    }
  }

  if (phase === 'live' && call) return <LiveView call={call} onClose={onClose} />

  return (
    <div className="qc-overlay" role="dialog" aria-modal="true">
      <div className="qc-modal">
        <header className="qc-header">
          <span className="qc-icon" aria-hidden="true">📞</span>
          <div className="qc-head-text">
            <h2 className="qc-title">Quick call</h2>
            <p className="qc-sub">Describe the call — we find the business and dial it for you.</p>
          </div>
          <button className="qc-close" onClick={onClose} aria-label="Close">✕</button>
        </header>

        {phase === 'working'
          ? <WorkingBody step={step} target={target} />
          : (
            <ComposeBody
              prompt={prompt}
              setPrompt={setPrompt}
              error={error}
              onSubmit={run}
            />
          )}

        <footer className="qc-footer">
          <span className="qc-kbd-hint">
            {phase === 'working' ? 'This takes a few seconds…' : <><kbd>⌘</kbd><kbd>↵</kbd> to call</>}
          </span>
          <div className="qc-actions">
            <button className="qc-btn-ghost" onClick={onClose}>Cancel</button>
            <button
              className="qc-btn-primary"
              onClick={run}
              disabled={!prompt.trim() || phase === 'working'}
            >
              {phase === 'working' ? 'Working…' : 'Place call'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}

function ComposeBody({ prompt, setPrompt, error, onSubmit }) {
  const ref = useRef(null)
  useEffect(() => { ref.current?.focus() }, [])

  const onKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      onSubmit()
    }
  }

  return (
    <div className="qc-body">
      <label className="qc-label" htmlFor="qc-prompt">What should we do on this call?</label>
      <textarea
        id="qc-prompt"
        ref={ref}
        className="qc-textarea"
        placeholder={"Call the best-rated dentist in Austin and ask for their earliest opening for a cleaning, plus what it costs without insurance."}
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={onKeyDown}
        rows={7}
      />

      <div className="qc-examples">
        <span className="qc-examples-label">Try</span>
        {EXAMPLES.map((ex, i) => (
          <button key={i} type="button" className="qc-chip" onClick={() => setPrompt(ex)}>
            {ex.length > 52 ? `${ex.slice(0, 52)}…` : ex}
          </button>
        ))}
      </div>

      {error && <div className="qc-error">{error}</div>}

      <div className="qc-note">
        <span aria-hidden="true">✦</span>
        <p>
          Give a phone number, or just name a business and where it is — we look it up on
          Google Maps, then the agent calls and reports back with exactly what you asked for.
        </p>
      </div>
    </div>
  )
}

const STEPS = [
  { key: 'reading', label: 'Reading your request', done: 'Understood what to ask' },
  { key: 'searching', label: 'Finding the business on Google Maps', done: 'Found the business' },
  { key: 'dialing', label: 'Placing the call', done: 'Call placed' },
]

function WorkingBody({ step, target }) {
  const idx = STEPS.findIndex((s) => s.key === step)

  return (
    <div className="qc-body qc-body--working">
      <ol className="qc-steps">
        {STEPS.map((s, i) => {
          const state = i < idx ? 'done' : i === idx ? 'active' : 'todo'
          return (
            <li key={s.key} className={`qc-step is-${state}`}>
              <span className="qc-step-marker">
                {state === 'done' ? '✓' : state === 'active' ? <span className="qc-step-spinner" /> : ''}
              </span>
              <span className="qc-step-label">{state === 'done' ? s.done : s.label}</span>
            </li>
          )
        })}
      </ol>

      {target?.business && <BusinessCard business={target.business} phone={target.phone_number} />}
      {target && !target.business && (
        <div className="qc-found qc-found--plain">
          <span className="qc-found-label">Calling</span>
          <span className="qc-found-phone">{target.phone_number}</span>
        </div>
      )}
    </div>
  )
}

function BusinessCard({ business, phone }) {
  const rating = business.review_rating
  return (
    <div className="qc-found">
      <div className="qc-found-head">
        <h3 className="qc-found-name">{business.title}</h3>
        {rating != null && (
          <span className="qc-found-rating">
            ★ {rating}
            {business.review_count != null && <em> ({business.review_count})</em>}
          </span>
        )}
      </div>
      {business.category && <p className="qc-found-meta">{business.category}</p>}
      {business.address && <p className="qc-found-meta">{business.address}</p>}
      <p className="qc-found-phone">{phone || business.phone}</p>
    </div>
  )
}

function LiveView({ call, onClose }) {
  const data = useQuickCallStatus(call.callId)
  const status = data?.status || 'initiated'
  const completed = data?.completed || DONE.includes(status)
  const isError = ERR.includes(status)
  const transcript = data?.transcript || []
  const scrollRef = useRef(null)

  // Keep the newest line in view as the transcript streams in.
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [transcript.length])

  const name = call.business?.title

  return (
    <div className="qc-overlay" role="dialog" aria-modal="true">
      <div className="qc-modal qc-modal--live">
        <header className="qc-header">
          <span className={`qc-live-dot ${completed ? (isError ? 'is-error' : 'is-done') : 'is-live'}`} />
          <div className="qc-head-text">
            <h2 className="qc-title">{name || 'Quick call'}</h2>
            <p className="qc-sub">
              {call.phone}
              {call.business?.address ? ` · ${call.business.address}` : ''}
            </p>
          </div>
          <span className={`qc-badge ${completed ? (isError ? 'err' : 'done') : 'live'}`}>
            {STATUS_LABELS[status] || status}
          </span>
          <button className="qc-close" onClick={onClose} aria-label="Close">✕</button>
        </header>

        {call.context && (
          <details className="qc-objective">
            <summary>Call objective</summary>
            <p>{call.context}</p>
          </details>
        )}

        <div className="qc-body qc-body--live" ref={scrollRef}>
          {transcript.length === 0 ? (
            <div className="qc-waiting">
              <div className="qc-spinner" />
              <p>Connecting{name ? ` to ${name}` : ''}… the conversation appears here live.</p>
            </div>
          ) : (
            <div className="callstat-transcript">
              {transcript.map((line, i) => (
                <div key={i} className={`callstat-line callstat-line--${line.role}`}>
                  <span className="callstat-line-role">{line.role === 'user' ? 'Them' : 'Agent'}</span>
                  <div className="callstat-bubble">{line.text}</div>
                </div>
              ))}
              {!completed && <div className="callstat-typing">●●●</div>}
            </div>
          )}
        </div>

        <footer className="qc-footer">
          <span className="qc-kbd-hint">
            {data?.duration_seconds != null
              ? `Duration ${formatDuration(data.duration_seconds)}`
              : completed ? '' : 'Live'}
          </span>
          <div className="qc-actions">
            <button className="qc-btn-primary" onClick={onClose}>{completed ? 'Done' : 'Close'}</button>
          </div>
        </footer>
      </div>
    </div>
  )
}

function formatDuration(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}
