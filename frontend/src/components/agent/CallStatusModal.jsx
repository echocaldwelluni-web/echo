import { useCallStatus } from './useCallStatus'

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
}

export default function CallStatusModal({ sessionId, callId, phoneNumber, onClose }) {
  const { data, error } = useCallStatus(sessionId, callId)

  const status = data?.status || 'queued'
  const completed = data?.completed || ['completed', 'failed', 'no-answer', 'busy', 'error'].includes(status)
  const transcript = data?.transcript || []
  const isError = ['failed', 'no-answer', 'busy', 'error'].includes(status)

  return (
    <div className="callstat-overlay" role="dialog" aria-modal="true">
      <div className="callstat-modal">
        <header className="callstat-header">
          <div className="callstat-head-main">
            <span className={`callstat-dot ${completed ? (isError ? 'is-error' : 'is-done') : 'is-live'}`} />
            <div>
              <h2 className="callstat-title">Test call</h2>
              {phoneNumber && <p className="callstat-sub">{phoneNumber}</p>}
            </div>
          </div>
          <div className="callstat-head-right">
            <span className={`callstat-badge ${completed ? (isError ? 'err' : 'done') : 'live'}`}>
              {STATUS_LABELS[status] || status}
            </span>
            <button className="callstat-close" onClick={onClose} aria-label="Close">✕</button>
          </div>
        </header>

        <div className="callstat-body">
          {error && transcript.length === 0 && !data && (
            <div className="callstat-note">{error}</div>
          )}

          {!completed && transcript.length === 0 && (
            <div className="callstat-waiting">
              <div className="callstat-spinner" />
              <p>Connecting the call… the conversation will appear here live.</p>
            </div>
          )}

          {transcript.length > 0 && (
            <div className="callstat-transcript">
              {transcript.map((line, i) => (
                <div key={i} className={`callstat-line callstat-line--${line.role}`}>
                  <span className="callstat-line-role">
                    {line.role === 'user' ? 'Caller' : 'Agent'}
                  </span>
                  <div className="callstat-bubble">{line.text}</div>
                </div>
              ))}
              {!completed && <div className="callstat-typing">●●●</div>}
            </div>
          )}

          {completed && transcript.length === 0 && !isError && (
            <div className="callstat-note">Call ended — no transcript was recorded.</div>
          )}
        </div>

        <footer className="callstat-footer">
          {data?.duration_seconds != null && (
            <span className="callstat-duration">Duration: {formatDuration(data.duration_seconds)}</span>
          )}
          <button className="callstat-btn" onClick={onClose}>
            {completed ? 'Done' : 'Close'}
          </button>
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
