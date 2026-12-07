import { useEffect, useRef, useState } from 'react'
import { quickCallApi } from '../../api/quickcall'
import { useQuickCallStatus } from './useQuickCallStatus'
import { Transcript } from './CallStatusModal'
import VoiceField from '../VoiceField'

const DONE = ['completed', 'failed', 'no-answer', 'busy', 'error']
const ERR = ['failed', 'no-answer', 'busy', 'error']
const STATUS_LABELS = {
  queued: 'Queued', ringing: 'Ringing…', 'in-progress': 'In progress',
  in_progress: 'In progress', started: 'In progress', completed: 'Completed',
  failed: 'Failed', 'no-answer': 'No answer', busy: 'Busy', error: 'Error',
  initiated: 'Connecting…',
}

const EXAMPLES = [
  'Call +1 415 555 1234 and ask whether they have appointments this week.',
  "Call Joe's Pizza at (212) 555 0199 and ask if they cater for 30 people next Friday.",
  'Call 201 555 0100, cancel my gym membership, they always push back.',
]

/**
 * Standalone quick call: describe the call in plain language → we resolve the
 * target (a number in the prompt, or a Google Maps lookup via Apify) → dial it
 * and stream the transcript live.
 */
export default function QuickCallModal({ onClose }) {
  const [prompt, setPrompt] = useState('')
  // When Echo writes the plan, the box shows the plan and `source` keeps the
  // rough note, which is what we still use to work out who to call.
  const [source, setSource] = useState('')
  const [planned, setPlanned] = useState(false)
  const [planning, setPlanning] = useState(false)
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
      const who = (planned && source.trim()) ? source.trim() : text
      const resolved = await quickCallApi.resolve(who)
      setTarget(resolved)

      setStep('dialing')
      // The box holds the plan (or the raw request); that is what Echo follows.
      const context = planned ? text : resolved.context
      const placed = await quickCallApi.place({
        prompt: who,
        phone_number: resolved.phone_number,
        context,
        business: resolved.business,
      })
      setCall({
        callId: placed.call_id,
        phone: placed.phone_number,
        business: resolved.business,
        context,
      })
      setPhase('live')
    } catch (err) {
      setError(err.message || 'Could not place the call.')
      setPhase('compose')
      setStep(null)
    }
  }

  const plan = async () => {
    const text = prompt.trim()
    if (!text || planning) return
    setPlanning(true)
    setError(null)
    try {
      const res = await quickCallApi.plan(text)
      if (res?.context && res.context.trim() && res.context.trim() !== text) {
        if (!planned) setSource(text)
        setPrompt(res.context.trim())
        setPlanned(true)
      }
    } catch (err) {
      setError(err.message || 'Could not write the plan.')
    } finally {
      setPlanning(false)
    }
  }

  const startOver = () => {
    setPrompt(source)
    setSource('')
    setPlanned(false)
  }

  if (phase === 'live' && call) return <LiveView call={call} onClose={onClose} />

  return (
    <div className="qc-overlay" role="dialog" aria-modal="true">
      <div className="qc-modal">
        <header className="qc-header">
          <span className="qc-icon" aria-hidden="true">📞</span>
          <div className="qc-head-text">
            <h2 className="qc-title">Quick call</h2>
            <p className="qc-sub">Give the number and what to say. Echo dials it and reports back.</p>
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
              onPlan={plan}
              planning={planning}
              planned={planned}
              onStartOver={startOver}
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

function ComposeBody({ prompt, setPrompt, error, onSubmit, onPlan, planning, planned, onStartOver }) {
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
      <label className="qc-label" htmlFor="qc-prompt">
        {planned ? 'Echo\u2019s call plan' : 'What should we do on this call?'}
      </label>
      <VoiceField value={prompt} onChange={setPrompt} disabled={planning}>
        <textarea
          id="qc-prompt"
          ref={ref}
          className={`qc-textarea ${planned ? 'qc-textarea--plan' : ''}`}
          placeholder={"Include the number. e.g. \"call 512 555 0142, dentist, cleaning soon, no insurance, what does it cost\""}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={onKeyDown}
          rows={planned ? 14 : 6}
          disabled={planning}
        />
      </VoiceField>

      <div className="qc-plan-row">
        {planned ? (
          <>
            <span className="qc-plan-note">
              Echo turned your note into a brief: the main question first, then the follow-ups one at a time, with fallbacks. Edit anything, then place the call. Echo greets and introduces itself on its own.
            </span>
            <div className="qc-plan-actions">
              <button type="button" className="qc-plan-btn qc-plan-btn--ghost" onClick={onStartOver}>Start over</button>
              <button type="button" className="qc-plan-btn" onClick={onPlan} disabled={planning}>{planning ? 'Rewriting…' : 'Rewrite'}</button>
            </div>
          </>
        ) : (
          <>
            <span className="qc-plan-note">
              Write a rough note and let Echo write the brief, the same way it does from a chat: the main question first, one question at a time, and what to do if the answer is no.
            </span>
            <button type="button" className="qc-plan-btn" onClick={onPlan} disabled={planning || !prompt.trim()}>
              {planning ? <><span className="qc-plan-spinner" /> Writing…</> : 'Let Echo write it'}
            </button>
          </>
        )}
      </div>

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
          Quick call dials a number you give it. To have Echo find a business first, start a
          chat instead and it will look the places up for you.
        </p>
      </div>
    </div>
  )
}

const STEPS = [
  { key: 'reading', label: 'Reading your note for the number and what to ask', done: 'Got the number and the ask' },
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
  const endRef = useRef(null)

  return (
    <div className="qc-overlay" role="dialog" aria-modal="true">
      <div className="qc-modal qc-modal--live">
        <header className="qc-header">
          <span className={`qc-live-dot ${completed ? (isError ? 'is-error' : 'is-done') : 'is-live'}`} />
          <div className="qc-head-text">
            <h2 className="qc-title">{name || 'Quick call'}</h2>
            <p className="qc-sub">
              <a className="qc-number" href={`tel:${call.phone}`} title="Copy or dial this number">
                {completed ? 'Called' : 'Calling'} {call.phone}
              </a>
              {call.business?.address ? <span className="qc-sub-addr"> · {call.business.address}</span> : null}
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
            <Transcript lines={transcript} live={!completed} endRef={endRef} />
          )}
        </div>

        <footer className="qc-footer">
          <span className="qc-kbd-hint">
            {data?.duration_seconds != null
              ? `${call.phone} · ${formatDuration(data.duration_seconds)}`
              : completed ? call.phone : `Live · ${call.phone}`}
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
