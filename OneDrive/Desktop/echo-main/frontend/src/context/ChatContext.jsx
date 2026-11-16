import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { sessionsApi } from '../api/sessions'
import { searchApi, resolveLocation } from '../api/search'

const ChatContext = createContext(null)

// Max questions (user messages) allowed per chat — mirrors the backend cap.
export const MAX_QUESTIONS = 10

/**
 * Owns all chat state: the session list, the active session and its messages,
 * and the create/select/send/rename/delete actions. Components stay presentational.
 */
export function ChatProvider({ children }) {
  const [sessions, setSessions] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [messages, setMessages] = useState([])
  // Search metadata + places for the active session (drives the context strip).
  const [activeMeta, setActiveMeta] = useState(null)

  const [loadingSessions, setLoadingSessions] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [quickCallOpen, setQuickCallOpen] = useState(false)
  const [manualCallOpen, setManualCallOpen] = useState(false)
  // One-shot suggested text for the composer (used by Assisted-mode auto-prefill).
  const [draftMessage, setDraftMessage] = useState('')

  // Load the sidebar list once on mount.
  useEffect(() => {
    sessionsApi
      .list()
      .then(setSessions)
      .catch(() => setSessions([]))
      .finally(() => setLoadingSessions(false))
  }, [])

  // Select an existing session and load its messages.
  const selectSession = useCallback(async (id) => {
    if (id === activeId) return
    setActiveId(id)
    setMessages([])
    setActiveMeta(null)
    setLoadingMessages(true)
    try {
      const detail = await sessionsApi.get(id)
      setMessages(detail.chat_history || [])
      setActiveMeta(metaFrom(detail.scraped_maps))
    } catch {
      setMessages([])
    } finally {
      setLoadingMessages(false)
    }
  }, [activeId])

  // "New chat" → a fresh draft. The first message runs a conversational search.
  const openNewChat = useCallback(() => {
    setActiveId(null)
    setMessages([])
    setActiveMeta(null)
    setDraftMessage('')
  }, [])

  // Helper: replace the content of the last (assistant) message.
  const setLastAssistant = (updater) => {
    setMessages((prev) => {
      const copy = [...prev]
      const last = copy[copy.length - 1]
      if (last && last.role === 'assistant') {
        copy[copy.length - 1] = { ...last, content: updater(last.content) }
      }
      return copy
    })
  }

  // Send a message and stream the assistant's reply token-by-token.
  const sendMessage = useCallback(async (content) => {
    const text = content.trim()
    if (!text || sending) return

    // Client-side guard: block once the per-chat question limit is hit.
    const userCount = messages.filter((m) => m.role === 'user').length
    if (userCount >= MAX_QUESTIONS) return

    const now = new Date().toISOString()
    // Add the user message + an empty assistant placeholder to stream into.
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: text, created_at: now },
      { role: 'assistant', content: '', created_at: now },
    ])
    setSending(true)

    try {
      let sessionId = activeId
      if (!sessionId) {
        const created = await sessionsApi.create()
        sessionId = created.id
        setActiveId(created.id)
        setSessions((prev) => [created, ...prev])
      }

      await sessionsApi.sendMessageStream(sessionId, text, (event) => {
        if (event.type === 'status') {
          setLastAssistant((c) => (c ? c : `_${event.text}_`))
        } else if (event.type === 'delta') {
          setLastAssistant((c) => (c.startsWith('_') && c.endsWith('_') ? event.text : c + event.text))
        } else if (event.type === 'limit') {
          setLastAssistant(() => event.message)
        } else if (event.type === 'error') {
          setLastAssistant((c) => c || `⚠️ ${event.message}`)
        } else if (event.type === 'done' && event.session) {
          setSessions((prev) => [event.session, ...prev.filter((s) => s.id !== event.session.id)])
        }
      })
    } catch (err) {
      setLastAssistant((c) => c || `⚠️ ${err.message || 'Failed to send message.'}`)
    } finally {
      setSending(false)
    }
  }, [activeId, sending, messages])

  // First message of a new chat: parse it, scrape matching businesses, then
  // stream the assistant's analysis. Uses the user's location if none is named.
  const startSearch = useCallback(async (query) => {
    const text = query.trim()
    if (!text || sending) return

    const now = new Date().toISOString()
    setMessages([
      { role: 'user', content: text, created_at: now },
      { role: 'assistant', content: '🔎 Finding matching businesses…', created_at: now },
    ])
    setSending(true)

    try {
      const coords = await resolveLocation()  // live fix, else the one remembered at sign-in
      const res = await searchApi.run({ query: text, lat: coords?.lat, lng: coords?.lng })

      if (res.needs_location) {
        setLastAssistant(() =>
          "I couldn't detect your location. Please allow location access, or include a place " +
          'in your request — e.g. “plumbers in Brooklyn”.')
        setSending(false)
        return
      }

      const sessionId = res.session_id
      setActiveId(sessionId)
      setActiveMeta({ keyword: res.keyword, location: res.location, result_count: res.result_count, results: [] })
      sessionsApi.get(sessionId).then((d) => setActiveMeta(metaFrom(d.scraped_maps))).catch(() => {})
      setSessions((prev) => [
        { id: sessionId, session_name: res.session_name, status: 'active' },
        ...prev.filter((s) => s.id !== sessionId),
      ])

      // Scrape is done + saved server-side. The backend now reads the websites
      // (reporting progress) and then streams an analysis that includes them.
      setLastAssistant(() => `_Found ${res.result_count} ${res.result_count === 1 ? 'place' : 'places'}. Reading their websites…_`)
      let streamed = false
      await sessionsApi.sendMessageStream(sessionId, text, (event) => {
        if (event.type === 'status') {
          if (!streamed) setLastAssistant(() => `_${event.text}_`)
        } else if (event.type === 'delta') {
          if (!streamed) {
            streamed = true
            setLastAssistant(() => event.text)
          } else {
            setLastAssistant((c) => c + event.text)
          }
        } else if (event.type === 'limit') {
          setLastAssistant(() => event.message)
        } else if (event.type === 'error') {
          setLastAssistant((c) => c || `⚠️ ${event.message}`)
        } else if (event.type === 'done' && event.session) {
          setSessions((prev) => [event.session, ...prev.filter((s) => s.id !== event.session.id)])
        }
      })
    } catch (err) {
      setLastAssistant((c) => (c && !c.startsWith('🔎') && !c.startsWith('_') ? c : `⚠️ ${err.message || 'Search failed.'}`))
    } finally {
      setSending(false)
    }
  }, [sending])

  // Summarize/verify the outcomes of the agent's calls, streamed into the chat.
  const summarizeCalls = useCallback(async (sessionId) => {
    if (!sessionId || sending) return
    setActiveId(sessionId)
    const now = new Date().toISOString()
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: '📞 Summarize and verify the call outcomes.', created_at: now },
      { role: 'assistant', content: '', created_at: now },
    ])
    setSending(true)
    try {
      await sessionsApi.summarizeCalls(sessionId, (event) => {
        if (event.type === 'delta') setLastAssistant((c) => c + event.text)
        else if (event.type === 'error') setLastAssistant((c) => c || `⚠️ ${event.message}`)
      })
    } catch (err) {
      setLastAssistant((c) => c || `⚠️ ${err.message || 'Failed to summarize calls.'}`)
    } finally {
      setSending(false)
    }
  }, [sending])

  const renameSession = useCallback(async (id, name) => {
    const updated = await sessionsApi.rename(id, name)
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, ...updated } : s)))
  }, [])

  const deleteSession = useCallback(async (id) => {
    await sessionsApi.remove(id)
    setSessions((prev) => prev.filter((s) => s.id !== id))
    if (id === activeId) {
      setActiveId(null)
      setMessages([])
    }
  }, [activeId])

  const questionsUsed = messages.filter((m) => m.role === 'user').length
  const limitReached = questionsUsed >= MAX_QUESTIONS

  const value = {
    sessions,
    activeId,
    messages,
    activeMeta,
    loadingSessions,
    loadingMessages,
    sending,
    draftMessage,
    setDraftMessage,
    questionsUsed,
    maxQuestions: MAX_QUESTIONS,
    limitReached,
    quickCallOpen,
    openQuickCall: () => setQuickCallOpen(true),
    closeQuickCall: () => setQuickCallOpen(false),
    manualCallOpen,
    openManualCall: () => setManualCallOpen(true),
    closeManualCall: () => setManualCallOpen(false),
    selectSession,
    openNewChat,
    startSearch,
    sendMessage,
    summarizeCalls,
    renameSession,
    deleteSession,
  }

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
}

function metaFrom(scraped) {
  if (!scraped || typeof scraped !== 'object') return null
  const results = Array.isArray(scraped.results) ? scraped.results : []
  return {
    keyword: scraped.keyword || null,
    location: scraped.location || null,
    intent: scraped.intent || null,
    result_count: scraped.result_count ?? results.length,
    results,
  }
}

export function useChat() {
  const ctx = useContext(ChatContext)
  if (!ctx) throw new Error('useChat must be used within a ChatProvider')
  return ctx
}
