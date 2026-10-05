import { useState } from 'react'
import { ChatProvider, useChat } from '../context/ChatContext'
import ChatSidebar from '../components/chat/ChatSidebar'
import ChatWindow from '../components/chat/ChatWindow'
import QuickCallModal from '../components/agent/QuickCallModal'
import ManualCallModal from '../components/agent/ManualCallModal'
import '../styles/chat.css'
import '../styles/agent.css'

function DashboardInner() {
  const [collapsed, setCollapsed] = useState(false)
  const { quickCallOpen, closeQuickCall, manualCallOpen, closeManualCall } = useChat()

  return (
    <div className="chat-layout page-enter">
      <ChatSidebar collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />
      <ChatWindow />
      {quickCallOpen && <QuickCallModal onClose={closeQuickCall} />}
      {manualCallOpen && <ManualCallModal onClose={closeManualCall} />}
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
