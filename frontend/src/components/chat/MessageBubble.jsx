import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export default function MessageBubble({ message }) {
  const isUser = message.role === 'user'

  return (
    <div className={`msg-row ${isUser ? 'msg-row--user' : 'msg-row--assistant'}`}>
      <div className={`msg-avatar ${isUser ? 'msg-avatar--user' : 'msg-avatar--ai'}`}>
        {isUser ? 'You' : 'AI'}
      </div>
      <div className="msg-bubble">
        {isUser ? (
          <span className="msg-plain">{message.content}</span>
        ) : (
          <div className="msg-markdown">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  )
}
