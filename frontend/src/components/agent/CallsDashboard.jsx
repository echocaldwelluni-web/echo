import { useCallStatus } from './useCallStatus'
import { useChat } from '../../context/ChatContext'

const DONE = ['completed', 'failed', 'no-answer', 'busy', 'error']
const ERR = ['failed', 'no-answer', 'busy', 'error']

const STATUS_LABELS = {
  queued: 'Queued',
  ringing: 'Ringing…',
  'in-progress': 'In progress',
  in_progress: 'In progress',
  started: 'In progress',
  completed: 'Completed',
  failed: 'Failed',
  'no-answer': 'No answer',
  busy: 'Busy',
  error: 'Error',
  initiated: 'Connecting…',
}

/**
 * Live dashboard of every call the agent placed — each card polls its own
 * status + transcript and updates in real time.
 */
export default function CallsDashboard({ sessionId, calls, onClose }) {
  const { summarizeCalls } = useChat()

  const handleSummarize = () => {
    // Return to the chat, then stream the verification summary there.
    summarizeCalls(sessionId)
    onClose()
  }

  return (
    <div className="calls-overlay" role="dialog" aria-modal="true">
      <div className="calls-modal">
        <header className="calls-header">
          <div>
            <h2 className="calls-title">Agent calls</h2>
            <p className="calls-sub">{calls.length} call{calls.length === 1 ? '' : 's'} · live transcripts update automatically</p>
          </div>
          <button className="calls-close" onClick={onClose} aria-label="Close">✕</button>
        </header>

        <div className="calls-grid">
          {calls.map((call, i) => (
            <CallCard key={call.call_id || `f-${i}`} sessionId={sessionId} call={call} />
          ))}
        </div>

        <footer className="calls-footer">
          <span className="calls-foot-hint">Done calling? Have the assistant review what each business said.</span>
          <button className="calls-summarize" onClick={handleSummarize}>
            ✦ Summarize &amp; verify responses
          </button>
        </footer>
      </div>
    </div>
  )
}

function CallCard({ sessionId, call }) {
  // Calls that failed to even start (no call_id) render statically.
  if (!call.call_id) {
    return (
      <div className="call-card">
        <CardHead name={call.name} phone={call.phone} status="failed" />
        <div className="call-card-body call-card-empty">
          {call.error || 'Could not start this call.'}
        </div>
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

  return (
    <div className="call-card">
      <CardHead name={call.name} phone={call.phone} status={status} />
      <div className="call-card-body">
        {transcript.length === 0 ? (
          <div className="call-card-empty">
            {completed ? 'No transcript recorded.' : 'Waiting for the conversation…'}
          </div>
        ) : (
          <div className="call-lines">
            {transcript.map((line, i) => (
              <div key={i} className={`call-line call-line--${line.role}`}>
                <span className="call-line-role">{line.role === 'user' ? 'Caller' : 'Agent'}</span>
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

function CardHead({ name, phone, status }) {
  const completed = DONE.includes(status)
  const isError = ERR.includes(status)
  return (
    <div className="call-card-head">
      <div className="call-card-id">
        <span className="call-card-name">{name || 'Business'}</span>
        <span className="call-card-phone">{phone}</span>
      </div>
      <span className={`call-badge ${isError ? 'err' : completed ? 'done' : 'live'}`}>
        {!completed && !isError && <span className="call-badge-dot" />}
        {STATUS_LABELS[status] || status}
      </span>
    </div>
  )
}

function formatDuration(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}
