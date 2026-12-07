import { useEffect, useRef, useState } from 'react'
import { useAutomation } from '../../context/AutomationContext'
import { useChat } from '../../context/ChatContext'

/**
 * Drives the Assisted/Autopilot helper after the first analysis. Manual mode
 * is a no-op. Nothing here ever sends a message or opens a panel on the
 * user's behalf: once the first analysis is done it shows the inline "ready
 * for calls" nudge. Agent mode opens only on a click, so the billing check
 * inside the agent gate only runs when the user asks for it.
 */
export function usePipelineOrchestrator({ sessionId }) {
  const { mode } = useAutomation()
  const { sending, questionsUsed } = useChat()

  const [agentNudge, setAgentNudge] = useState(false)
  const analysisGateFired = useRef(null)

  // First analysis finished → offer agent mode (never open it).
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
