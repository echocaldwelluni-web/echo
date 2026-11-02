import { useEffect, useRef, useState } from 'react'
import { useChat } from '../../context/ChatContext'
import { SendIcon, MicIcon } from './icons'
import useSpeechToText from './useSpeechToText'

export default function ChatComposer() {
  const { activeId, sendMessage, startSearch, sending, questionsUsed, maxQuestions, limitReached, draftMessage, setDraftMessage } = useChat()
  const [value, setValue] = useState('')
  const textareaRef = useRef(null)

  // Voice input: remember what was typed before the mic started so
  // the live transcript is appended to it rather than replacing it.
  const baseTextRef = useRef('')
  const [voiceError, setVoiceError] = useState('')

  const resize = () => {
    const el = textareaRef.current
    if (el) {
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight}px`
    }
  }

  const { listening, toggle: toggleMic, supported: micSupported } = useSpeechToText({
    onResult: (transcript) => {
      const prefix = baseTextRef.current
      setValue(prefix ? `${prefix} ${transcript}` : transcript)
      requestAnimationFrame(resize)
    },
    onError: (code) => {
      setVoiceError(code === 'not-allowed'
        ? 'Microphone access was blocked. Allow it in your browser settings.'
        : 'Voice input stopped. Please try again.')
    },
  })

  const handleMic = () => {
    setVoiceError('')
    if (!listening) baseTextRef.current = value.trim()
    toggleMic()
  }

  // In a brand-new chat (no active session), the first message runs a search.
  const isNewChat = !activeId

  // Assisted-mode auto-prefill: apply a suggested draft once, then clear it.
  useEffect(() => {
    if (!draftMessage) return
    setValue(draftMessage)
    setDraftMessage('')
    requestAnimationFrame(() => {
      resize()
      textareaRef.current?.focus()
    })
  }, [draftMessage, setDraftMessage])

  const submit = () => {
    const text = value.trim()
    if (!text || sending || limitReached) return
    if (listening) toggleMic()
    if (isNewChat) startSearch(text)
    else sendMessage(text)
    setValue('')
    if (textareaRef.current) textareaRef.current.style.height = 'auto'
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  const handleInput = (e) => {
    setValue(e.target.value)
    resize()
  }

  if (limitReached) {
    return (
      <div className="composer">
        <div className="composer-limit">
          You've reached the {maxQuestions}-question limit for this chat.
          Start a new chat to continue.
        </div>
      </div>
    )
  }

  return (
    <div className="composer">
      <div className="composer-box">
        <textarea
          ref={textareaRef}
          className="composer-input"
          rows={1}
          placeholder={isNewChat
            ? 'What do you need? e.g. “a plumber in Hoboken who can come today”'
            : 'Ask a follow-up, or say who to call and what to ask…'}
          value={value}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          disabled={sending}
        />
        {micSupported && (
          <button
            type="button"
            className={`composer-mic${listening ? ' listening' : ''}`}
            onClick={handleMic}
            disabled={sending}
            aria-label={listening ? 'Stop voice input' : 'Start voice input'}
            aria-pressed={listening}
            title={listening ? 'Stop listening' : 'Speak your request'}
          >
            <MicIcon size={18} />
          </button>
        )}
        <button
          className="composer-send"
          onClick={submit}
          disabled={!value.trim() || sending}
          aria-label="Send message"
        >
          <SendIcon size={18} />
        </button>
      </div>
      <p className="composer-hint">
        {isNewChat
          ? 'Name a place, or leave it out and Echo searches near you'
          : `${questionsUsed}/${maxQuestions} questions used · Enter to send, Shift+Enter for a new line`}
      <p className={`composer-hint${voiceError ? ' error' : ''}`}>
        {voiceError
          ? voiceError
          : listening
            ? 'Listening… click the mic again to stop'
            : isNewChat
              ? 'Name a place, or leave it out to search near your current location'
              : `${questionsUsed}/${maxQuestions} questions used · Enter to send, Shift+Enter for a new line`}
      </p>
    </div>
  )
}
