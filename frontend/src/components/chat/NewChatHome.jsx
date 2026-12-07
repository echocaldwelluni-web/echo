import { useEffect, useRef, useState } from 'react'
import { useChat } from '../../context/ChatContext'
import { SendIcon } from './icons'
import useSpeechToText from './useSpeechToText'

const CARDS = [
  { emoji: '🏨', label: 'Hotels', text: 'A hotel near me that allows dogs over 50 lbs', fill: 'Find a hotel near me that allows dogs over 50 lbs' },
  { emoji: '🍽️', label: 'Restaurants', text: 'A private room for 20 people on Friday', fill: 'Find a restaurant near me with a private room for 20 people on Friday' },
  { emoji: '🩺', label: 'Healthcare', text: 'A dentist that takes my insurance', fill: 'Find a dentist near me that takes Delta Dental, mornings only' },
]

/** The new-chat screen: one question box in the middle, examples, recent chats. */
export default function NewChatHome() {
  const { startSearch, sending, sessions, selectSession, draftMessage, setDraftMessage } = useChat()
  const [value, setValue] = useState('')
  const [voiceError, setVoiceError] = useState('')
  const inputRef = useRef(null)
  // Text typed before the mic started, so speech is appended rather than replacing it.
  const baseTextRef = useRef('')

  const { listening, toggle: toggleMic, supported: speechSupported } = useSpeechToText({
    onResult: (transcript) => {
      const prefix = baseTextRef.current
      setValue(prefix ? `${prefix} ${transcript}` : transcript)
    },
    onError: (code) => {
      console.warn('[voice] speech recognition error:', code)
      setVoiceError(
        code === 'not-allowed' || code === 'service-not-allowed'
          ? 'Microphone access is blocked. Click the lock icon in the address bar and allow the microphone.'
          : code === 'network'
            ? 'Speech service unreachable. Chrome sends audio to Google for recognition, so check your connection or VPN.'
            : code === 'audio-capture'
              ? 'No microphone found. Check your input device in system settings.'
              : `Voice input stopped (${code}). Please try again.`,
      )
    },
  })

  useEffect(() => {
    if (!draftMessage) return
    setValue(draftMessage)
    setDraftMessage('')
    inputRef.current?.focus()
  }, [draftMessage, setDraftMessage])

  const submit = (text = value) => {
    const t = text.trim()
    if (!t || sending) return
    if (listening) toggleMic()
    startSearch(t)
    setValue('')
  }

  const fill = (text) => {
    setValue(text)
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const handleMic = () => {
    setVoiceError('')
    if (!listening) baseTextRef.current = value.trim()
    toggleMic()
  }

  const recent = sessions.slice(0, 3)

  return (
    <div className="home">
      <div className="home-glow" aria-hidden="true" />
      <div className="home-inner">
        <h1 className="home-title">What can I find out for you?</h1>
        <p className="home-sub">Ask for something you can't settle online. Echo searches first, then calls if it has to.</p>

        <form
          className="home-ask"
          onSubmit={(e) => { e.preventDefault(); submit() }}
        >
          <input
            ref={inputRef}
            className="home-input"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Ask anything about a place or a service…"
            disabled={sending}
            autoComplete="off"
            aria-label="What do you need?"
          />
          {speechSupported && (
            <button
              type="button"
              className={`home-mic ${listening ? 'is-on' : ''}`}
              onClick={handleMic}
              aria-pressed={listening}
              aria-label={listening ? 'Stop listening' : 'Speak your request'}
              title={listening ? 'Stop' : 'Speak'}
            >
              <MicIcon />
            </button>
          )}
          <button type="submit" className="home-go" disabled={!value.trim() || sending} aria-label="Ask Echo">
            <SendIcon size={18} />
          </button>
        </form>

        <div className="home-cards">
          {CARDS.map((c) => (
            <button key={c.label} type="button" className="home-card" onClick={() => fill(c.fill)}>
              <span className="home-card-emoji" aria-hidden="true">{c.emoji}</span>
              <span className="home-card-label">{c.label}</span>
              <span className="home-card-text">{c.text}</span>
            </button>
          ))}
        </div>

        {recent.length > 0 && (
          <section className="home-recent" aria-label="Recent activity">
            <div className="home-recent-head"><span>Recent activity</span></div>
            <ul className="home-recent-list">
              {recent.map((s) => (
                <li key={s.id}>
                  <button type="button" className="home-recent-item" onClick={() => selectSession(s.id)}>
                    <span className="home-recent-check" aria-hidden="true"><CheckIcon /></span>
                    <span className="home-recent-body">
                      <span className="home-recent-name">{s.session_name || 'Chat'}</span>
                      <span className="home-recent-meta">{relative(s.updated_at || s.created_at)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className={`home-hint${voiceError ? ' home-hint--error' : ''}`} role="status">
          {voiceError
            ? voiceError
            : listening
              ? 'Listening… click the mic again to stop'
              : 'Leave out the place and Echo searches near you.'}
        </p>
      </div>
    </div>
  )
}

function relative(iso) {
  if (!iso) return ''
  const diff = Date.now() - Date.parse(iso)
  const m = Math.round(diff / 60000)
  if (m < 1) return 'Just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  return d === 1 ? 'Yesterday' : `${d} days ago`
}

function MicIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" />
    </svg>
  )
}
function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12l5 5L20 7" />
    </svg>
  )
}
