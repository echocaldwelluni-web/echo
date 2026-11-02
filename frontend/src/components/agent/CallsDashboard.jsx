import { useEffect, useRef } from 'react'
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
          <button className="calls-close" onClick={onClose} aria-label="Close">✕</button>
        </header>

        <div className="calls-grid">
          {calls.map((call, i) => (
            <CallCard key={call.call_id || `f-${i}`} sessionId={sessionId} call={call} />
          ))}
        </div>

        <footer className="calls-footer">
          <span className="calls-foot-hint">When the calls are done, Echo can write up what each place said.</span>
          <button className="calls-summarize" onClick={handleSummarize}>Write the summary</button>
        </footer>
      </div>
    </div>
  )
}

function CallCard({ sessionId, call }) {
  if (!call.call_id) {
    return (
      <div className="call-card">
        <CardHead name={call.name} phone={call.phone} status="failed" />
        <div className="call-card-body call-card-empty">{call.error || 'This call could not be started.'}</div>
      </div>
    )
  }
  return <LiveCallCard sessionId={sessionId} call={call} />
}

function LiveCallCard({ sessionId, call }) {
  const { data } = useCallStatus(sessionId, call.call_id)
  const status = data?.status || 'initiated'
  const completed = data?.completed || DONE.includes(status)
  const transcript = data?.transcript || []
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [transcript.length])

  return (
    <div className={`call-card ${completed ? '' : 'is-live'}`}>
      <CardHead name={call.name} phone={call.phone} status={status} />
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

function CardHead({ name, phone, status }) {
  const completed = DONE.includes(status)
  const isError = ERR.includes(status)
  const tone = isError ? 'err' : completed ? 'done' : 'live'
  return (
    <div className="call-card-head">
      <div className="call-card-id">
        <span className="call-card-name">{name || 'Business'}</span>
        <span className="call-card-phone">{phone}</span>
      </div>
      <span className={`call-badge ${tone}`}>
        {tone === 'live' && <span className="call-badge-dot" />}
        {STATUS_LABELS[status] || status}
      </span>
    </div>
  )
}

function formatDuration(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return m > 0 ? `${m} min ${s} s` : `${s} s`
}
