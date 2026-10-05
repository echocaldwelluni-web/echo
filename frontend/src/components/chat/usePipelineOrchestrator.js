import { useEffect, useRef, useState } from 'react'
import { useAutomation } from '../../context/AutomationContext'
import { useChat } from '../../context/ChatContext'

const ANALYSIS_PROMPT = 'Analyze these businesses and tell me which ones look best and why.'

/**
 * Drives the Assisted/Autopilot auto-actions across the scrape -> crawl ->
 * chat -> agent pipeline. Manual mode is a no-op here — every gate below is
 * skipped so behavior matches today's fully-manual flow exactly.
 *
 * Gate 1 (crawl finished): Assisted prefills the composer with a suggested
 * analysis prompt; Autopilot sends it immediately.
 * Gate 2 (first analysis reply finished): Assisted surfaces an inline nudge
 * to open Agent mode; Autopilot opens it automatically. Neither mode ever
 * fires the actual call-initiation without an explicit user click — that
 * stays inside AgentModal regardless of mode.
 */
export function usePipelineOrchestrator({ sessionId, crawlData, onOpenAgent }) {
  const { mode } = useAutomation()
  const { sending, questionsUsed, sendMessage, setDraftMessage } = useChat()

  const [agentNudge, setAgentNudge] = useState(false)
  const crawlGateFired = useRef(null)
  const analysisGateFired = useRef(null)

  // Gate 1: crawl finished.
  useEffect(() => {
    if (!sessionId || mode === 'manual') return
    if (!crawlData || crawlData.status !== 'done' || !crawlData.total) return
    if (crawlGateFired.current === sessionId) return
    crawlGateFired.current = sessionId

    if (mode === 'assisted') {
      setDraftMessage(ANALYSIS_PROMPT)
    } else if (mode === 'autopilot') {
      sendMessage(ANALYSIS_PROMPT)
    }
  }, [sessionId, crawlData, mode, sendMessage, setDraftMessage])

  // Gate 2: first analysis reply finished.
  useEffect(() => {
    if (!sessionId || mode === 'manual' || sending) return
    if (questionsUsed < 1) return
    if (analysisGateFired.current === sessionId) return
    analysisGateFired.current = sessionId

    if (mode === 'assisted') {
      setAgentNudge(true)
    } else if (mode === 'autopilot') {
      onOpenAgent?.()
    }
  }, [sessionId, mode, sending, questionsUsed, onOpenAgent])

  // Reset the nudge banner when switching sessions.
  useEffect(() => {
    setAgentNudge(false)
  }, [sessionId])

  return { agentNudge, dismissAgentNudge: () => setAgentNudge(false) }
}
