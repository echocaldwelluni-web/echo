import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import BrandIcon from '../BrandIcon'

const isStatus = (text) => /^_.+_$/s.test((text || '').trim()) || /^🔎/.test(text || '')

export default function MessageBubble({ message }) {
  const isUser = message.role === 'user'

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
      </div>
    </div>
  )
}

function EchoMark() {
  return (
    <div className="msg-mark" aria-hidden="true">
      <BrandIcon size={22} />
    </div>
  )
}
