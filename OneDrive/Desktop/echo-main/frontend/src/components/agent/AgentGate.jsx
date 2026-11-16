import { useEffect, useRef, useState } from 'react'
import { billingApi } from '../../api/billing'
import AgentModal from './AgentModal'
import PaymentModal from './PaymentModal'

/**
 * Gates Agent mode behind a saved card. On open it checks billing status:
 *  - has a card  → show the AgentModal
 *  - no card     → show the PaymentModal; once a card is saved, show AgentModal
 */
export default function AgentGate({ sessionId, onClose }) {
  const [state, setState] = useState('checking') // checking | needs_payment | ready | error
  const [error, setError] = useState(null)
  const checked = useRef(false)

  const check = () => {
    billingApi
      .status()
      .then((res) => setState(res.has_payment_method ? 'ready' : 'needs_payment'))
      .catch((err) => {
        setError(err.message || 'Could not check billing status.')
        setState('error')
      })
  }

  useEffect(() => {
    if (checked.current) return
    checked.current = true
    check()
  }, [])

  if (state === 'checking') {
    return (
      <div className="pay-overlay" role="dialog" aria-modal="true">
        <div className="pay-modal">
          <div className="pay-loading" style={{ minHeight: 180 }}>
            <div className="pay-spinner" />
            <span>Checking your billing…</span>
          </div>
        </div>
      </div>
    )
  }

  if (state === 'error') {
    return (
      <div className="pay-overlay" role="dialog" aria-modal="true">
        <div className="pay-modal">
          <header className="pay-header">
            <h2 className="pay-title">Something went wrong</h2>
            <button className="pay-close" onClick={onClose} aria-label="Close">✕</button>
          </header>
          <div className="pay-body"><div className="pay-error">{error}</div></div>
        </div>
      </div>
    )
  }

  if (state === 'needs_payment') {
    return <PaymentModal onSuccess={() => setState('ready')} onClose={onClose} />
  }

  return <AgentModal sessionId={sessionId} onClose={onClose} />
}
