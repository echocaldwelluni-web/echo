import { useEffect, useRef, useState } from 'react'
import { useChat } from '../../context/ChatContext'
import { sessionsApi } from '../../api/sessions'
import MessageList from './MessageList'
import ChatComposer from './ChatComposer'
import EmptyState from './EmptyState'
import WebsiteCrawlPanel from './WebsiteCrawlPanel'
import AgentModeButton from './AgentModeButton'
import AgentGate from '../agent/AgentGate'
import CallsDashboard from '../agent/CallsDashboard'
import { useWebsiteCrawl } from './useWebsiteCrawl'
import { usePipelineOrchestrator } from './usePipelineOrchestrator'

export default function ChatWindow() {
  const { activeId, messages, sessions } = useChat()
  const [agentOpen, setAgentOpen] = useState(false)
  const [pastCalls, setPastCalls] = useState([])
  const [pastOpen, setPastOpen] = useState(false)

  const crawlData = useWebsiteCrawl(activeId)
  const { agentNudge, dismissAgentNudge } = usePipelineOrchestrator({
    sessionId: activeId,
    crawlData,
    onOpenAgent: () => setAgentOpen(true),
  })

  // Load past calls whenever the active session changes.
  const loadedFor = useRef(null)
  useEffect(() => {
    setPastCalls([])
    if (!activeId || loadedFor.current === activeId) return
    loadedFor.current = activeId
    sessionsApi
      .listCalls(activeId)
      .then((res) => setPastCalls(res.calls || []))
      .catch(() => setPastCalls([]))
  }, [activeId])

  const activeSession = sessions.find((s) => s.id === activeId)
  const showEmpty = !activeId && messages.length === 0

  return (
    <main className="chat-window">
      <header className="chat-window-header">
        <h1 className="chat-window-title">
          {activeSession?.session_name || 'New chat'}
        </h1>
        <div className="chat-header-actions">
          {activeId && pastCalls.length > 0 && (
            <button className="past-calls-btn" onClick={() => setPastOpen(true)}>
              📞 Past calls ({pastCalls.length})
            </button>
          )}
          <AgentModeButton onClick={() => setAgentOpen(true)} disabled={!activeId} />
        </div>
      </header>

      {activeId && <WebsiteCrawlPanel data={crawlData} />}

      {agentNudge && !agentOpen && (
        <div className="agent-nudge">
          <span>Ready to set up outbound calls based on this analysis.</span>
          <div className="agent-nudge-actions">
            <button className="agent-nudge-btn" onClick={() => { dismissAgentNudge(); setAgentOpen(true) }}>
              Open Agent Mode
            </button>
            <button className="agent-nudge-dismiss" onClick={dismissAgentNudge} aria-label="Dismiss">✕</button>
          </div>
        </div>
      )}

      {showEmpty ? <EmptyState /> : <MessageList />}

      <ChatComposer />

      {agentOpen && activeId && (
        <AgentGate sessionId={activeId} onClose={() => setAgentOpen(false)} />
      )}

      {pastOpen && activeId && (
        <CallsDashboard sessionId={activeId} calls={pastCalls} onClose={() => setPastOpen(false)} />
      )}
    </main>
  )
}
