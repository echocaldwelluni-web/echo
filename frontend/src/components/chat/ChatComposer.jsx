import { useEffect, useRef, useState } from 'react'
import { useChat } from '../../context/ChatContext'
import { SendIcon } from './icons'

export default function ChatComposer() {
  const { activeId, sendMessage, startSearch, sending, questionsUsed, maxQuestions, limitReached, draftMessage, setDraftMessage } = useChat()
  const [value, setValue] = useState('')
  const textareaRef = useRef(null)

  // In a brand-new chat (no active session), the first message runs a search.
  const isNewChat = !activeId

  // Assisted-mode auto-prefill: apply a suggested draft once, then clear it.
  useEffect(() => {
    if (!draftMessage) return
    setValue(draftMessage)
    setDraftMessage('')
    requestAnimationFrame(() => {
      const el = textareaRef.current
      if (el) {
        el.style.height = 'auto'
        el.style.height = `${el.scrollHeight}px`
        el.focus()
      }
    })
  }, [draftMessage, setDraftMessage])

  const submit = () => {
    const text = value.trim()
    if (!text || sending || limitReached) return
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
    const el = textareaRef.current
    if (el) {
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight}px`
    }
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
      </p>
    </div>
  )
}
