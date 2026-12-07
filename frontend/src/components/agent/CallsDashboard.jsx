import { useCallback, useEffect, useRef, useState } from 'react'
import { sessionsApi } from '../../api/sessions'
import { useCallStatus } from './useCallStatus'
import { useChat } from '../../context/ChatContext'
import { Transcript } from './CallStatusModal'

const DONE = ['completed', 'failed', 'no-answer', 'busy', 'error']
const ERR = ['failed', 'no-answer', 'busy', 'error']

const STATUS_LABELS = {
  queued: 'Queued',
  initiated: 'Connecting',
  ringing: 'Ringing',
  'in-progress': 'On the call',
  in_progress: 'On the call',
  started: 'On the call',
  completed: 'Finished',
  failed: 'Failed',
  'no-answer': 'No answer',
  busy: 'Busy',
  error: 'Error',
}

/** Every call Echo placed for this chat, each with its live transcript. */
export default function CallsDashboard({ sessionId, calls, onClose }) {
  const { summarizeCalls } = useChat()
  // Which calls are still going, reported up by each card as it polls.
  const [live, setLive] = useState({})
  const [hangingUp, setHangingUp] = useState(false)
  const [hangupError, setHangupError] = useState(null)
  const reportLive = useCallback((callId, isLive) => {
    setLive((prev) => (prev[callId] === isLive ? prev : { ...prev, [callId]: isLive }))
  }, [])
  const liveIds = Object.keys(live).filter((id) => live[id])

  const hangUp = async (ids) => {
    if (!ids.length) return
    setHangingUp(true)
    setHangupError(null)
    try {
      const res = await sessionsApi.stopCalls(sessionId, ids)
      const stopped = new Set(res.results.filter((r) => r.stopped).map((r) => r.call_id))
      setLive((prev) => { const next = { ...prev }; stopped.forEach((id) => { next[id] = false }); return next })
      window.dispatchEvent(new CustomEvent('echo:calls-stopped', { detail: [...stopped] }))
      if (res.failed) setHangupError(`${res.failed} ${res.failed === 1 ? 'call' : 'calls'} could not be ended.`)
    } catch (err) {
      setHangupError(err.message || 'Could not end the calls.')
    } finally {
      setHangingUp(false)
    }
  }

  const handleSummarize = () => {
    summarizeCalls(sessionId)
    onClose()
  }

  return (
    <div className="calls-overlay" role="dialog" aria-modal="true" aria-labelledby="calls-title">
      <div className="calls-modal">
        <header className="calls-header">
          <div>
            <h2 id="calls-title" className="calls-title">Calls</h2>
            <p className="calls-sub">{calls.length} {calls.length === 1 ? 'call' : 'calls'}. Transcripts update as the calls happen.</p>
          </div>
          <div className="calls-header-actions">
            <button
              type="button"
              className="calls-hangup"
              onClick={() => hangUp(liveIds)}
              disabled={hangingUp || liveIds.length === 0}
              title={liveIds.length ? `End ${liveIds.length} ${liveIds.length === 1 ? 'call' : 'calls'}` : 'No calls in progress'}
            >
              <HangupIcon />
              {hangingUp ? 'Ending…' : liveIds.length > 1 ? `Hang up all (${liveIds.length})` : 'Hang up'}
            </button>
            <button className="calls-close" onClick={onClose} aria-label="Close">✕</button>
          </div>
        </header>

        <div className="calls-grid">
          {calls.map((call, i) => (
            <CallCard key={call.call_id || `f-${i}`} sessionId={sessionId} call={call} onLive={reportLive} onHangUp={() => hangUp([call.call_id])} />
          ))}
        </div>

        <footer className="calls-footer">
          <span className="calls-foot-hint">{hangupError ? <span className="calls-foot-err">{hangupError}</span> : 'When the calls are done, Echo can write up what each place said.'}</span>
          <button className="calls-summarize" onClick={handleSummarize}>Write the summary</button>
        </footer>
      </div>
    </div>
  )
}

function CallCard({ sessionId, call, onLive, onHangUp }) {
  if (!call.call_id) {
    return (
      <div className="call-card">
        <CardHead name={call.name} status="failed" />
        <div className="call-card-body call-card-empty">{call.error || 'This call could not be started.'}</div>
      </div>
    )
  }
  return <LiveCallCard sessionId={sessionId} call={call} onLive={onLive} onHangUp={onHangUp} />
}

function LiveCallCard({ sessionId, call, onLive, onHangUp }) {
  const { data } = useCallStatus(sessionId, call.call_id)
  const [hungUp, setHungUp] = useState(false)
  const status = hungUp && !data?.completed ? 'completed' : (data?.status || 'initiated')
  const completed = hungUp || data?.completed || DONE.includes(status)
  const transcript = data?.transcript || []
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [transcript.length])

  // Tell the dashboard whether this call is still going (drives "Hang up all").
  useEffect(() => { onLive?.(call.call_id, !completed) }, [call.call_id, completed, onLive])

  // Flip to ended as soon as a hang-up succeeds, before the next poll confirms it.
  useEffect(() => {
    const onStopped = (e) => { if ((e.detail || []).includes(call.call_id)) setHungUp(true) }
    window.addEventListener('echo:calls-stopped', onStopped)
    return () => window.removeEventListener('echo:calls-stopped', onStopped)
  }, [call.call_id])

  return (
    <div className={`call-card ${completed ? '' : 'is-live'}`}>
      <CardHead name={call.name} status={status} onHangUp={!completed ? onHangUp : null} />
      <div className="call-card-body">
        {transcript.length === 0 ? (
          <div className="call-card-empty">
            {completed ? 'No transcript was recorded.' : 'Waiting for the conversation to start.'}
          </div>
        ) : (
          <Transcript lines={transcript} live={!completed} endRef={endRef} compact />
        )}
      </div>
      {data?.duration_seconds != null && (
        <div className="call-card-foot">{formatDuration(data.duration_seconds)}</div>
      )}
    </div>
  )
}

function CardHead({ name, status, onHangUp = null }) {
  const completed = DONE.includes(status)
  const isError = ERR.includes(status)
  const tone = isError ? 'err' : completed ? 'done' : 'live'
  return (
    <div className="call-card-head">
      <div className="call-card-id">
        <span className="call-card-name">{name || 'Business'}</span>
      </div>
      <div className="call-card-head-right">
        {onHangUp && (
          <button type="button" className="call-card-hangup" onClick={onHangUp} title="End this call" aria-label={`End the call with ${name || 'this business'}`}>
            <HangupIcon size={13} />
          </button>
        )}
        <span className={`call-badge ${tone}`}>
          {tone === 'live' && <span className="call-badge-dot" />}
          {STATUS_LABELS[status] || status}
        </span>
      </div>
    </div>
  )
}

function HangupIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92V20a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3.09a2 2 0 0 1 2 1.72c.13.96.37 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91" />
      <line x1="23" y1="1" x2="1" y2="23" />
    </svg>
  )
}

function formatDuration(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return m > 0 ? `${m} min ${s} s` : `${s} s`
}
