import { ChatProvider } from '../context/ChatContext'
import { Outlet } from 'react-router-dom'

export default function AppWorkspace() {
  return (
    <ChatProvider>
      <Outlet />
    </ChatProvider>
  )
}
