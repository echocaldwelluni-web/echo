import { useChat } from '../../context/ChatContext'
import SessionItem from './SessionItem'

export default function SessionList() {
  const { sessions, loadingSessions } = useChat()

  if (loadingSessions) {
    return <div className="session-list-empty">Loading chats…</div>
  }

  if (sessions.length === 0) {
    return <div className="session-list-empty">No chats yet. Start a new one!</div>
  }

  return (
    <div className="session-list">
      {sessions.map((session) => (
        <SessionItem key={session.id} session={session} />
      ))}
    </div>
  )
}
