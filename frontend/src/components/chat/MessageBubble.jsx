import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import BrandIcon from '../BrandIcon'
import { useChat } from '../../context/ChatContext'

// A reply that points at making a call gets an Agent mode button under it.
const suggestsCall = (text) => /\b(call|calls|calling|dial|phone them|ring)\b/i.test(text || '')

const isStatus = (text) => /^_.+_$/s.test((text || '').trim()) || /^🔎/.test(text || '')

export default function MessageBubble({ message, isLatest = false }) {
  const isUser = message.role === 'user'
  const { activeId, openAgent, activeMeta, sending } = useChat()
  // Offer Agent mode only on the newest reply, so an old greeting doesn't grow a button once places turn up.
  const canCall = isLatest && Boolean(activeId) && (activeMeta?.results || []).some((b) => (b.phone || '').trim())

  if (isUser) {
    return (
      <div className="msg msg--user">
        <div className="msg-user-bubble">{message.content}</div>
      </div>
    )
  }

  if (isStatus(message.content)) {
    const text = message.content.trim().replace(/^_|_$/g, '').replace(/^🔎\s*/, '')
    return (
      <div className="msg msg--echo">
        <EchoMark />
        <div className="msg-body">
          <div className="msg-status">
            <span className="msg-status-spinner" />
            {text}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="msg msg--echo">
      <EchoMark />
      <div className="msg-body">
        <div className="msg-meta">Echo</div>
        <div className="msg-markdown">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
        </div>
        {canCall && !sending && suggestsCall(message.content) && (
          <div className="msg-cta-row">
            <button type="button" className="msg-cta" onClick={openAgent}>
              <BoltIcon />
              Agent mode
            </button>
            <span className="msg-cta-hint">Pick who Echo calls and send it off</span>
          </div>
        )}
      </div>
    </div>
  )
}

function BoltIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />
    </svg>
  )
}

function EchoMark() {
  return (
    <div className="msg-mark" aria-hidden="true">
      <BrandIcon size={22} />
    </div>
  )
}
