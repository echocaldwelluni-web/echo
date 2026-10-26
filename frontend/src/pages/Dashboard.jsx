import { useState } from 'react'
import { ChatProvider, useChat } from '../context/ChatContext'
import { useAuth } from '../context/AuthContext'
import { isMockMode } from '../api/devMock'
import ChatSidebar from '../components/chat/ChatSidebar'
import ChatWindow from '../components/chat/ChatWindow'
import QuickCallModal from '../components/agent/QuickCallModal'
import ManualCallModal from '../components/agent/ManualCallModal'
import '../styles/chat.css'
import '../styles/agent.css'

function DemoBanner() {
  const { logout } = useAuth()
  if (!isMockMode()) return null
  return (
    <div className="demo-banner" role="status">
      <span className="demo-banner-dot" aria-hidden="true" />
      <span>Demo mode. Nothing here reaches a real backend.</span>
      <button type="button" className="demo-banner-exit" onClick={logout}>
        Exit demo
      </button>
    </div>
  )
}

function DashboardInner() {
  const [collapsed, setCollapsed] = useState(false)
  const { quickCallOpen, closeQuickCall, manualCallOpen, closeManualCall } = useChat()

  return (
    <div className="chat-layout page-enter">
      <ChatSidebar collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />
      <ChatWindow />
      {quickCallOpen && <QuickCallModal onClose={closeQuickCall} />}
      {manualCallOpen && <ManualCallModal onClose={closeManualCall} />}
      <DemoBanner />
    </div>
  )
}

export default function Dashboard() {
  return (
    <ChatProvider>
      <DashboardInner />
    </ChatProvider>
  )
}
