import { useAuth } from '../../context/AuthContext'
import { useChat } from '../../context/ChatContext'
import { useLocation, useNavigate } from 'react-router-dom'
import SessionList from './SessionList'
import PipelineModeSwitch from './PipelineModeSwitch'
import BrandIcon from '../BrandIcon'
import ThemeToggle from '../ThemeToggle'
import { CollapseIcon, DialpadIcon, LogoutIcon, MenuIcon, PhoneIcon, PlusIcon, SettingsIcon } from './icons'

export default function ChatSidebar({ collapsed, onToggle }) {
  const { user, logout } = useAuth()
  const { openNewChat, openQuickCall, openManualCall } = useChat()
  const navigate = useNavigate()
  const location = useLocation()
  const settingsActive = location.pathname === '/app/settings'
  const openWorkspaceAction = (action) => {
    if (settingsActive) navigate('/app')
    action()
  }

  if (collapsed) {
    return (
      <aside className="chat-sidebar chat-sidebar--collapsed">
        <button className="rail-btn" onClick={onToggle} aria-label="Expand sidebar">
          <MenuIcon size={20} />
        </button>
        <button className="rail-btn" onClick={() => openWorkspaceAction(openNewChat)} aria-label="New chat">
          <PlusIcon size={20} />
        </button>
        <button className="rail-btn" onClick={() => openWorkspaceAction(openQuickCall)} aria-label="Quick call">
          <PhoneIcon size={20} />
        </button>
        <button className="rail-btn" onClick={() => openWorkspaceAction(openManualCall)} aria-label="Manual calls">
          <DialpadIcon size={20} />
        </button>
        <div className="rail-spacer" />
        <button
          className={`rail-btn${settingsActive ? ' is-active' : ''}`}
          onClick={() => navigate('/app/settings')}
          aria-label="Settings"
          title="Settings"
        >
          <SettingsIcon size={20} />
        </button>
        <ThemeToggle className="rail-theme" />
        <button className="rail-btn" onClick={logout} aria-label="Sign out" title="Sign out">
          <LogoutIcon size={20} />
        </button>
        <Avatar user={user} />
      </aside>
    )
  }

  return (
    <aside className="chat-sidebar">
      <div className="chat-sidebar-header">
        <span className="chat-sidebar-brand">
          <BrandIcon size={18} />
          Echo
        </span>
        <button className="icon-btn" onClick={onToggle} aria-label="Collapse sidebar">
          <CollapseIcon size={18} />
        </button>
      </div>

      <div className="pipeline-mode-row">
        <PipelineModeSwitch />
      </div>

      <button className="new-chat-btn" onClick={() => openWorkspaceAction(openNewChat)}>
        <PlusIcon size={18} />
        <span>New chat</span>
      </button>

      <button className="new-chat-btn quick-call-btn" onClick={() => openWorkspaceAction(openQuickCall)}>
        <PhoneIcon size={18} />
        <span>Quick call</span>
      </button>

      <button className="new-chat-btn quick-call-btn" onClick={() => openWorkspaceAction(openManualCall)}>
        <DialpadIcon size={18} />
        <span>Manual calls</span>
      </button>

      <div className="chat-sidebar-scroll">
        <SessionList />
      </div>

      <button
        type="button"
        className={`new-chat-btn sidebar-settings-btn${settingsActive ? ' is-active' : ''}`}
        onClick={() => navigate('/app/settings')}
        aria-current={settingsActive ? 'page' : undefined}
      >
        <SettingsIcon size={18} />
        <span>Settings</span>
      </button>

      <div className="chat-sidebar-footer">
        <Avatar user={user} />
        <div className="footer-user-info">
          <span className="footer-user-name">{user?.full_name || 'User'}</span>
          <span className="footer-user-email">{user?.email}</span>
        </div>
        <ThemeToggle />
        <button className="icon-btn" onClick={logout} aria-label="Sign out" title="Sign out">
          <LogoutIcon size={18} />
        </button>
      </div>
    </aside>
  )
}

function Avatar({ user }) {
  if (user?.avatar_url) {
    return <img src={user.avatar_url} alt="" className="footer-avatar" referrerPolicy="no-referrer" />
  }
  const initials = getInitials(user?.full_name || user?.email)
  return <div className="footer-avatar footer-avatar--fallback">{initials}</div>
}

function getInitials(name) {
  if (!name) return '?'
  return name
    .split(/[\s@]/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')
}
