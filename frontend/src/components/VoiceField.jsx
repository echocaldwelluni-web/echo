import { useRef, useState } from 'react'
import useSpeechToText from './chat/useSpeechToText'
import { MicIcon } from './chat/icons'

/**
 * Wraps a textarea and adds a voice-to-text mic button in its top-right corner.
 * Speech is appended to whatever `value` already holds; nothing is auto-submitted.
 *
 *   <VoiceField value={text} onChange={setText} disabled={busy}>
 *     <textarea className="qc-textarea" value={text} onChange={...} />
 *   </VoiceField>
 *
 * Renders the children unchanged on browsers without the Web Speech API.
 */
export default function VoiceField({ value, onChange, disabled = false, children }) {
  // Text present before the mic started, so the live transcript appends to it.
  const baseRef = useRef('')
  const [error, setError] = useState('')

  const { listening, toggle, supported } = useSpeechToText({
    onResult: (transcript) => {
      const prefix = baseRef.current
      onChange(prefix ? `${prefix} ${transcript}` : transcript)
    },
    onError: (code) => {
      console.warn('[voice] speech recognition error:', code)
      setError(
        code === 'not-allowed' || code === 'service-not-allowed'
          ? 'Microphone access is blocked. Click the lock icon in the address bar and allow the microphone.'
          : code === 'network'
            ? 'Speech service unreachable. Check your connection or VPN.'
            : code === 'audio-capture'
              ? 'No microphone found. Check your input device in system settings.'
              : `Voice input stopped (${code}). Please try again.`,
      )
    },
  })

  if (!supported) return children

  const handleMic = () => {
    setError('')
    if (!listening) baseRef.current = (value || '').trim()
    toggle()
  }

  return (
    <div className="voice-field">
      {children}
      <button
        type="button"
        className={`voice-mic${listening ? ' listening' : ''}`}
        onClick={handleMic}
        disabled={disabled}
        aria-label={listening ? 'Stop voice input' : 'Start voice input'}
        aria-pressed={listening}
        title={listening ? 'Stop listening' : 'Speak instead of typing'}
      >
        <MicIcon size={17} />
      </button>
      {(listening || error) && (
        <p className={`voice-status${error ? ' error' : ''}`} role="status">
          {error || 'Listening… click the mic again to stop'}
        </p>
      )}
    </div>
  )
}
