import { useCallback, useEffect, useRef, useState } from 'react'

const SpeechRecognition =
  typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)

export const speechSupported = Boolean(SpeechRecognition)

/**
 * Browser speech-to-text via the Web Speech API.
 * onResult(text, isFinal) fires as the user talks; `text` is the full
 * transcript for the current listening session (interim + final so far).
 */
export default function useSpeechToText({ onResult, onError, lang = 'en-US' } = {}) {
  const [listening, setListening] = useState(false)
  const recRef = useRef(null)
  const finalRef = useRef('')
  const cbRef = useRef({ onResult, onError })
  cbRef.current = { onResult, onError }

  const stop = useCallback(() => {
    recRef.current?.stop()
  }, [])

  const start = useCallback(() => {
    if (!speechSupported || recRef.current) return
    const rec = new SpeechRecognition()
    rec.lang = lang
    rec.continuous = true
    rec.interimResults = true
    finalRef.current = ''

    rec.onresult = (e) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript
        if (e.results[i].isFinal) finalRef.current += t + ' '
        else interim += t
      }
      cbRef.current.onResult?.((finalRef.current + interim).trim(), !interim)
    }
    rec.onerror = (e) => {
      // "no-speech" and "aborted" are normal; surface the rest.
      if (e.error !== 'no-speech' && e.error !== 'aborted') cbRef.current.onError?.(e.error)
    }
    rec.onend = () => {
      recRef.current = null
      setListening(false)
    }

    recRef.current = rec
    setListening(true)
    rec.start()
  }, [lang])

  const toggle = useCallback(() => (listening ? stop() : start()), [listening, start, stop])

  // Stop the mic if the component unmounts mid-session.
  useEffect(() => () => recRef.current?.abort(), [])

  return { listening, start, stop, toggle, supported: speechSupported }
}
