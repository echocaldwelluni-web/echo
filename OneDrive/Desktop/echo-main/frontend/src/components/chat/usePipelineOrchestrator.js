import { useEffect, useRef, useState } from 'react'
import { useAutomation } from '../../context/AutomationContext'
import { useChat } from '../../context/ChatContext'

const FOLLOW_UP_SUGGESTION =
  'Now that all the websites are read, who should Echo call first and what should it ask?'

/**
 * Drives the Assisted/Autopilot helpers across search → websites → chat → agent.
 * Manual mode is a no-op.
 *
 * Nothing here ever sends a message or opens a panel on the user's behalf.
 *
 * Gate 1 only fires when the website reading finished AFTER the first reply
 * was written (so the reply couldn't use it): a follow-up question is placed
 * in the composer as a suggestion. The user sends it, edits it, or clears it.
 *
 * Gate 2 (first analysis done): show the inline "ready for calls" nudge.
 * Agent mode opens only on a click, so the billing check inside the agent
 * gate only runs when the user asks for it.
 */
export function usePipelineOrchestrator({ sessionId, crawlData }) {
  const { mode } = useAutomation()
  const { sending, questionsUsed, messages, setDraftMessage } = useChat()

  const [agentNudge, setAgentNudge] = useState(false)
  const crawlGateFired = useRef(null)
  const analysisGateFired = useRef(null)

  // Gate 1: crawl finished after the first reply.
  useEffect(() => {
    if (!sessionId || mode === 'manual' || sending) return
    if (!crawlData || crawlData.status !== 'done' || !crawlData.total) return
    if (questionsUsed < 1) return
    if (crawlGateFired.current === sessionId) return

    const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant' && m.content)
    const replyAt = lastAssistant?.created_at ? Date.parse(lastAssistant.created_at) : 0
    const crawlAt = crawlData.finished_at ? Date.parse(crawlData.finished_at) : 0
    crawlGateFired.current = sessionId
    if (!replyAt || !crawlAt || crawlAt <= replyAt) return // the reply already used it

    setDraftMessage(FOLLOW_UP_SUGGESTION)
  }, [sessionId, crawlData, mode, sending, questionsUsed, messages, setDraftMessage])

  // Gate 2: first analysis finished → offer agent mode (never open it).
  useEffect(() => {
    if (!sessionId || mode === 'manual' || sending) return
    if (questionsUsed < 1) return
    if (analysisGateFired.current === sessionId) return
    analysisGateFired.current = sessionId
    setAgentNudge(true)
  }, [sessionId, mode, sending, questionsUsed])

  useEffect(() => {
    setAgentNudge(false)
  }, [sessionId])

  return { agentNudge, dismissAgentNudge: () => setAgentNudge(false) }
}
