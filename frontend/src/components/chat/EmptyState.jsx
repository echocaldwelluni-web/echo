import { useChat } from '../../context/ChatContext'
import BrandIcon from '../BrandIcon'

const EXAMPLES = [
  'Find a plumber in Hoboken who can come today for a burst pipe',
  'A dentist that takes Delta Dental, mornings only',
  'Three movers who can do a two-bedroom on the 14th',
  'A vet open on Saturday that sees rabbits',
]

export default function EmptyState() {
  const { setDraftMessage } = useChat()
  return (
    <div className="chat-empty">
      <div className="chat-empty-mark"><BrandIcon size={40} /></div>
      <h2 className="chat-empty-title">What should Echo take care of?</h2>
      <p className="chat-empty-text">
        Say what you need and where. Echo finds the options, reads their websites, and helps
        you decide who to call and what to ask.
      </p>
      <div className="chat-empty-examples">
        {EXAMPLES.map((t) => (
          <button key={t} type="button" className="chat-empty-chip" onClick={() => setDraftMessage(t)}>
            {t}
          </button>
        ))}
      </div>
      <p className="chat-empty-hint">Leave out the place and Echo searches near you.</p>
    </div>
  )
}
