import { useEffect, useRef, useState } from 'react'
import { useChat } from '../../context/ChatContext'
import { ChatIcon, EditIcon, MoreIcon, TrashIcon } from './icons'

export default function SessionItem({ session }) {
  const { activeId, selectSession, renameSession, deleteSession } = useChat()
  const [menuOpen, setMenuOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(session.session_name)
  const menuRef = useRef(null)
  const inputRef = useRef(null)

  const isActive = session.id === activeId

  // Close the menu when clicking elsewhere.
  useEffect(() => {
    if (!menuOpen) return
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [menuOpen])

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  const commitRename = async () => {
    const name = draft.trim()
    setEditing(false)
    if (name && name !== session.session_name) {
      try {
        await renameSession(session.id, name)
      } catch {
        setDraft(session.session_name)
      }
    } else {
      setDraft(session.session_name)
    }
  }

  if (editing) {
    return (
      <div className="session-item session-item--editing">
        <input
          ref={inputRef}
          className="session-rename-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitRename}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitRename()
            if (e.key === 'Escape') { setDraft(session.session_name); setEditing(false) }
          }}
        />
      </div>
    )
  }

  return (
    <div
      className={`session-item ${isActive ? 'session-item--active' : ''}`}
      onClick={() => selectSession(session.id)}
    >
      <span className="session-item-icon"><ChatIcon size={16} /></span>
      <span className="session-item-title">{session.session_name}</span>

      <div className="session-item-menu" ref={menuRef}>
        <button
          className="session-item-more"
          onClick={(e) => { e.stopPropagation(); setMenuOpen((v) => !v) }}
          aria-label="Session options"
        >
          <MoreIcon size={16} />
        </button>

        {menuOpen && (
          <div className="session-dropdown" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => { setMenuOpen(false); setEditing(true) }}>
              <EditIcon size={15} /> Rename
            </button>
            <button
              className="session-dropdown-danger"
              onClick={() => {
                setMenuOpen(false)
                if (window.confirm('Delete this chat? This cannot be undone.')) {
                  deleteSession(session.id)
                }
              }}
            >
              <TrashIcon size={15} /> Delete
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
