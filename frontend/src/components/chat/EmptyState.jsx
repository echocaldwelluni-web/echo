import { ChatIcon } from './icons'

export default function EmptyState() {
  return (
    <div className="chat-empty">
      <div className="chat-empty-icon"><ChatIcon size={30} /></div>
      <h2 className="chat-empty-title">What are you looking for?</h2>
      <p className="chat-empty-text">
        Describe the service and place — like <em>“best coffee shops in Brooklyn”</em> or
        <em> “plumbers near me”</em>. I'll find the top options and help you decide.
      </p>
      <p className="chat-empty-hint">
        Leave out the location and I'll search near your current location.
      </p>
    </div>
  )
}
