import { useEffect, useRef } from 'react'
import { useChat } from '../../context/ChatContext'
import MessageBubble from './MessageBubble'

export default function MessageList() {
  const { messages, sending, loadingMessages } = useChat()
  const bottomRef = useRef(null)

  // Auto-scroll to the newest message.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  if (loadingMessages) {
    return (
      <div className="msg-list">
        <div className="msg-loading">Loading conversation…</div>
      </div>
    )
  }

  return (
    <div className="msg-list">
      <div className="msg-list-inner">
        {messages.map((message, i) => (
          <MessageBubble key={i} message={message} />
        ))}
        {sending && (
          <div className="msg-row msg-row--assistant">
            <div className="msg-avatar msg-avatar--ai">AI</div>
            <div className="msg-bubble msg-bubble--typing">
              <span /><span /><span />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
