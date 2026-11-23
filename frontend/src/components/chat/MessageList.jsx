import { useEffect, useRef } from 'react'
import { useChat } from '../../context/ChatContext'
import MessageBubble from './MessageBubble'

// While a reply is streaming the last assistant message already shows text,
// so the typing dots only appear before the first token arrives.
function lastIsStreaming(messages) {
  // Any text in the last assistant slot (reply or a progress chip) means the
  // dots would only duplicate it.
  const last = messages[messages.length - 1]
  return last && last.role === 'assistant' && (last.content || '').trim().length > 0
}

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
          <MessageBubble key={i} message={message} isLatest={i === messages.length - 1} />
        ))}
        {sending && !lastIsStreaming(messages) && (
          <div className="msg msg--echo">
            <div className="msg-mark" aria-hidden="true" />
            <div className="msg-body">
              <div className="msg-typing"><span /><span /><span /></div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
