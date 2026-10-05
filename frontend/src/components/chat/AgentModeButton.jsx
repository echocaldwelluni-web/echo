export default function AgentModeButton({ onClick, disabled }) {
  return (
    <button className="agent-btn" onClick={onClick} disabled={disabled} title="Open agent mode">
      <BoltIcon />
      <span>Agent mode</span>
    </button>
  )
}

function BoltIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
      <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />
    </svg>
  )
}
