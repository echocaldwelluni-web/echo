import { useEffect, useRef, useState } from 'react'
import { useChat } from '../../context/ChatContext'
import { sessionsApi } from '../../api/sessions'
import MessageList from './MessageList'
import ChatComposer from './ChatComposer'
import NewChatHome from './NewChatHome'
import ContextPanel from './ContextPanel'
import AgentModeButton from './AgentModeButton'
import ThemeToggle from '../ThemeToggle'
import SettingsModal from '../settings/SettingsModal'
import AgentGate from '../agent/AgentGate'
import CallsDashboard from '../agent/CallsDashboard'
import { useWebsiteCrawl } from './useWebsiteCrawl'
import { usePipelineOrchestrator } from './usePipelineOrchestrator'

const PANEL_KEY = 'echo.detailsPanel'

export default function ChatWindow() {
  const { activeId, messages, sessions, activeMeta, agentOpen, openAgent, closeAgent } = useChat()
  const [pastCalls, setPastCalls] = useState([])
  const [pastOpen, setPastOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [panelOpen, setPanelOpen] = useState(() => {
    try { return localStorage.getItem(PANEL_KEY) !== '0' } catch { return true }
  })

  const crawlData = useWebsiteCrawl(activeId)
  const { agentNudge, dismissAgentNudge } = usePipelineOrchestrator({ sessionId: activeId, crawlData })

  useEffect(() => {
    try { localStorage.setItem(PANEL_KEY, panelOpen ? '1' : '0') } catch { /* ignore */ }
  }, [panelOpen])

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
  const hasDetails = Boolean(activeId && (activeMeta?.results?.length || crawlData?.total))

  return (
    <main className="chat-window">
      <header className="chat-window-header">
        <div className="chat-window-heading">
          {showEmpty ? (
            <p className="chat-window-tagline">No calls. No waiting. No chasing people down.</p>
          ) : (
            <>
              <h1 className="chat-window-title">{activeSession?.session_name || 'New chat'}</h1>
              {activeMeta?.intent && <p className="chat-window-sub">{activeMeta.intent}</p>}
            </>
          )}
        </div>
        <div className="chat-header-actions">
          {activeId && pastCalls.length > 0 && (
            <button className="past-calls-btn" onClick={() => setPastOpen(true)}>
              Past calls ({pastCalls.length})
            </button>
          )}
          {hasDetails && !panelOpen && (
            <button type="button" className="details-btn" onClick={() => setPanelOpen(true)}>
              Details
            </button>
          )}
          {!showEmpty && <AgentModeButton onClick={openAgent} disabled={!activeId} />}
          <ThemeToggle />
          <button type="button" className="icon-btn settings-btn" onClick={() => setSettingsOpen(true)} aria-label="Settings" title="Settings">
            <GearIcon />
          </button>
        </div>
      </header>

      <div className="chat-body">
        <section className="chat-main">
          {agentNudge && !agentOpen && (
            <div className="agent-nudge">
              <span>Ready when you are: open Agent mode to pick who Echo calls.</span>
              <div className="agent-nudge-actions">
                <button className="agent-nudge-btn" onClick={() => { dismissAgentNudge(); openAgent() }}>
                  Open Agent mode
                </button>
                <button className="agent-nudge-dismiss" onClick={dismissAgentNudge} aria-label="Dismiss">✕</button>
              </div>
            </div>
          )}
          {showEmpty ? (
            <NewChatHome />
          ) : (
            <>
              <MessageList />
              <ChatComposer />
            </>
          )}
        </section>

        {hasDetails && panelOpen && (
          <ContextPanel crawlData={crawlData} onClose={() => setPanelOpen(false)} />
        )}
      </div>

      {agentOpen && activeId && (
        <AgentGate sessionId={activeId} onClose={closeAgent} />
      )}
      {pastOpen && activeId && (
        <CallsDashboard sessionId={activeId} calls={pastCalls} onClose={() => setPastOpen(false)} />
      )}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </main>
  )
}

function GearIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </svg>
  )
}
