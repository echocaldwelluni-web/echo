import { useEffect, useRef } from 'react'
import { useCallStatus } from './useCallStatus'
import BrandIcon from '../BrandIcon'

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
const DONE = ['completed', 'failed', 'no-answer', 'busy', 'error']
const ERR = ['failed', 'no-answer', 'busy', 'error']

export default function CallStatusModal({ sessionId, callId, phoneNumber, onClose }) {
  const { data, error } = useCallStatus(sessionId, callId)
  const endRef = useRef(null)

  const status = data?.status || 'queued'
  const completed = data?.completed || DONE.includes(status)
  const transcript = data?.transcript || []
  const isError = ERR.includes(status)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [transcript.length, completed])

  const tone = completed ? (isError ? 'err' : 'done') : 'live'

  return (
    <div className="callstat-overlay" role="dialog" aria-modal="true" aria-labelledby="callstat-title">
      <div className="callstat-modal">
        <header className="callstat-header">
          <div className="callstat-head-main">
            <span className={`callstat-dot is-${tone}`} />
            <div>
              <h2 id="callstat-title" className="callstat-title">Test call to you</h2>
              {phoneNumber && <p className="callstat-sub">{phoneNumber}</p>}
            </div>
          </div>
          <div className="callstat-head-right">
            <span className={`callstat-badge ${tone}`}>{STATUS_LABELS[status] || status}</span>
            <button className="callstat-close" onClick={onClose} aria-label="Close">✕</button>
          </div>
        </header>

        <div className="callstat-body">
          {error && transcript.length === 0 && !data && <div className="callstat-note">{error}</div>}

          {!completed && transcript.length === 0 && (
            <div className="callstat-waiting">
              <div className="callstat-spinner" />
              <p>Dialing. The conversation appears here as it happens.</p>
            </div>
          )}

          {transcript.length > 0 && (
            <Transcript lines={transcript} live={!completed} endRef={endRef} />
          )}

          {completed && transcript.length === 0 && !isError && (
            <div className="callstat-note">The call ended before anything was said.</div>
          )}
          {completed && isError && transcript.length === 0 && (
            <div className="callstat-note">{STATUS_LABELS[status] || 'The call did not connect.'}</div>
          )}
        </div>

        <footer className="callstat-footer">
          <span className="callstat-duration">
            {data?.duration_seconds != null ? formatDuration(data.duration_seconds) : completed ? '' : 'Live'}
          </span>
          <button className="callstat-btn" onClick={onClose}>{completed ? 'Done' : 'Close'}</button>
        </footer>
      </div>
    </div>
  )
}

/** Shared transcript view: Echo on the left with its mark, the other party on the right. */
export function Transcript({ lines, live, endRef, compact = false }) {
  return (
    <div className={`tr ${compact ? 'tr--compact' : ''}`}>
      {lines.map((line, i) => {
        const echo = line.role !== 'user'
        return (
          <div key={i} className={`tr-line ${echo ? 'tr-line--echo' : 'tr-line--other'}`}>
            {echo && <span className="tr-mark" aria-hidden="true"><BrandIcon size={16} /></span>}
            <div className="tr-bubble">
              <span className="tr-role">{echo ? 'Echo' : 'Business'}</span>
              {line.text}
            </div>
          </div>
        )
      })}
      {live && (
        <div className="tr-line tr-line--echo">
          <span className="tr-mark" aria-hidden="true"><BrandIcon size={16} /></span>
          <div className="tr-bubble tr-bubble--typing"><span /><span /><span /></div>
        </div>
      )}
      <div ref={endRef} />
    </div>
  )
}

function formatDuration(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return m > 0 ? `${m} min ${s} s` : `${s} s`
}
