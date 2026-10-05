import { useEffect, useMemo, useState } from 'react'
import { sessionsApi } from '../../api/sessions'
import { useAutomation } from '../../context/AutomationContext'
import { rankBusinesses } from './rankBusinesses'
import CallStatusModal from './CallStatusModal'
import CallsDashboard from './CallsDashboard'

export default function AgentModal({ sessionId, onClose }) {
  const { mode } = useAutomation()
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [callContext, setCallContext] = useState('')
  const [extraInfo, setExtraInfo] = useState('')
  const [businesses, setBusinesses] = useState([])
  const [selected, setSelected] = useState(() => new Set())
  const [regenerating, setRegenerating] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [result, setResult] = useState(null)
  const [testNote, setTestNote] = useState(null)
  const [testing, setTesting] = useState(false)
  const [activeCall, setActiveCall] = useState(null)
  const [initiatedCalls, setInitiatedCalls] = useState(null)

  // Load derived call context + businesses on open.
  useEffect(() => {
    let active = true
    sessionsApi
      .getAgentData(sessionId)
      .then((data) => {
        if (!active) return
        setCallContext(data.call_context || '')
        setBusinesses(data.businesses || [])
        // Manual: pre-select every callable business. Assisted/Autopilot:
        // pre-select a ranked shortlist so the user reviews a curated list.
        const list = data.businesses || []
        const preset = new Set(
          mode === 'manual'
            ? list.map((b, i) => (b.callable ? i : null)).filter((i) => i !== null)
            : rankBusinesses(list),
        )
        setSelected(preset)
      })
      .catch((err) => active && setLoadError(err.message || 'Failed to load'))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [sessionId])

  // Combine the derived context with the user's must-not-miss additions.
  const buildContext = () => {
    const extra = extraInfo.trim()
    return extra
      ? `${callContext}\n\nMUST NOT MISS — be sure to cover on every call:\n${extra}`
      : callContext
  }

  // Re-derive the call context from the latest chat.
  const regenerate = async () => {
    setRegenerating(true)
    try {
      const data = await sessionsApi.getAgentData(sessionId)
      setCallContext(data.call_context || '')
    } catch {
      // keep current text on failure
    } finally {
      setRegenerating(false)
    }
  }

  const callableIndices = useMemo(
    () => businesses.map((b, i) => (b.callable ? i : null)).filter((i) => i !== null),
    [businesses],
  )
  const recommended = useMemo(
    () => (mode === 'manual' ? new Set() : new Set(rankBusinesses(businesses))),
    [businesses, mode],
  )
  const allSelected = callableIndices.length > 0 && callableIndices.every((i) => selected.has(i))

  const toggleOne = (i) => {
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(i) ? next.delete(i) : next.add(i)
      return next
    })
  }

  const toggleAll = () => {
    setSelected(allSelected ? new Set() : new Set(callableIndices))
  }

  const handleInitiate = async () => {
    setSubmitError(null)
    setSubmitting(true)
    try {
      const chosen = [...selected].map((i) => ({
        name: businesses[i]?.name,
        phone: businesses[i]?.phone,
      }))
      const res = await sessionsApi.initiateAgent(sessionId, {
        call_context: buildContext(),
        businesses: chosen,
      })
      setInitiatedCalls(res.calls || [])
    } catch (err) {
      setSubmitError(err.message || 'Failed to initiate agent.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleTestCall = async () => {
    if (testing || !callContext.trim()) return
    setTesting(true)
    setTestNote(null)
    try {
      const res = await sessionsApi.testCall(sessionId, { call_context: buildContext() })
      if (res.call_id) {
        // Open the live status + transcript modal.
        setActiveCall({ callId: res.call_id, phone: res.phone_number })
      } else {
        setTestNote(res.message || 'Test call initiated.')
      }
    } catch (err) {
      setTestNote(err.message || 'Test call failed.')
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="agent-overlay" role="dialog" aria-modal="true">
      <div className="agent-modal">
        <header className="agent-modal-header">
          <div>
            <h2 className="agent-modal-title">Agent mode</h2>
            <p className="agent-modal-subtitle">
              Review the call context, pick which businesses to call, and launch the agent.
            </p>
          </div>
          <div className="agent-header-actions">
            <button
              className="agent-testcall"
              onClick={handleTestCall}
              disabled={testing || loading || !callContext.trim()}
            >
              {testing ? 'Calling…' : (<><PhoneIcon /> Test call</>)}
            </button>
            <button className="agent-close" onClick={onClose} aria-label="Close">✕</button>
          </div>
        </header>

        {testNote && (
          <div className="agent-test-note">
            <span>{testNote}</span>
            <button onClick={() => setTestNote(null)} aria-label="Dismiss">✕</button>
          </div>
        )}

        {loading ? (
          <div className="agent-loading">
            <div className="agent-spinner" />
            <span>Reading your conversation to build the call context…</span>
          </div>
        ) : loadError ? (
          <div className="agent-error-box">{loadError}</div>
        ) : result ? (
          <SuccessView result={result} count={selected.size} onClose={onClose} />
        ) : (
          <div className="agent-modal-body">
            {/* Left: call context (AI-derived from the chat) */}
            <section className="agent-script">
              <div className="agent-targets-head">
                <label className="agent-section-label" htmlFor="agent-context">Call context</label>
                <button
                  type="button"
                  className="agent-regen"
                  onClick={regenerate}
                  disabled={regenerating}
                >
                  {regenerating ? 'Deriving…' : '↻ Regenerate from chat'}
                </button>
              </div>
              <p className="agent-context-hint">Auto-derived from your conversation — edit if needed.</p>
              <textarea
                id="agent-context"
                className="agent-script-input"
                value={callContext}
                onChange={(e) => setCallContext(e.target.value)}
                placeholder="What's the goal of these calls? (derived from your chat)"
                disabled={regenerating}
              />

              <label className="agent-section-label agent-extra-label" htmlFor="agent-extra">
                Must-not-miss info <span className="agent-optional">optional</span>
              </label>
              <p className="agent-context-hint">
                Anything the caller must ask or mention on every call — e.g. hours, pricing, availability.
              </p>
              <textarea
                id="agent-extra"
                className="agent-extra-input"
                value={extraInfo}
                onChange={(e) => setExtraInfo(e.target.value)}
                placeholder="e.g. Always ask if they offer weekend appointments and confirm pricing."
              />
            </section>

            {/* Right: business selection */}
            <section className="agent-targets">
              <div className="agent-targets-head">
                <span className="agent-section-label">Businesses</span>
                <label className="agent-selectall">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} />
                  Select all
                </label>
              </div>

              <div className="agent-list">
                {businesses.map((biz, i) => (
                  <label
                    key={i}
                    className={`agent-item ${!biz.callable ? 'is-disabled' : ''} ${selected.has(i) ? 'is-selected' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(i)}
                      disabled={!biz.callable}
                      onChange={() => toggleOne(i)}
                    />
                    <div className="agent-item-info">
                      <span className="agent-item-name">{biz.name || 'Unnamed business'}</span>
                      <span className="agent-item-meta">
                        {biz.callable ? biz.phone : 'No phone number'}
                        {biz.rating ? ` · ★ ${biz.rating}` : ''}
                      </span>
                    </div>
                    {recommended.has(i) && <span className="agent-item-badge">AI pick</span>}
                  </label>
                ))}
              </div>
            </section>
          </div>
        )}

        {!loading && !loadError && !result && (
          <footer className="agent-modal-footer">
            {submitError && <span className="agent-footer-error">{submitError}</span>}
            <span className="agent-selected-count">{selected.size} selected</span>
            <button className="agent-btn-ghost" onClick={onClose} disabled={submitting}>Cancel</button>
            <button
              className="agent-btn-primary"
              onClick={handleInitiate}
              disabled={submitting || selected.size === 0 || !callContext.trim()}
            >
              {submitting ? 'Launching…' : `Initiate agent (${selected.size})`}
            </button>
          </footer>
        )}
      </div>

      {activeCall && (
        <CallStatusModal
          sessionId={sessionId}
          callId={activeCall.callId}
          phoneNumber={activeCall.phone}
          onClose={() => setActiveCall(null)}
        />
      )}

      {initiatedCalls && (
        <CallsDashboard sessionId={sessionId} calls={initiatedCalls} onClose={onClose} />
      )}
    </div>
  )
}

function PhoneIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  )
}

function SuccessView({ result, count, onClose }) {
  return (
    <div className="agent-success">
      <div className="agent-success-check">✓</div>
      <h3 className="agent-success-title">{result.message || `Queued ${count} calls`}</h3>
      <p className="agent-success-text">
        The selected businesses have been queued and the script saved. The agent will
        work through the list.
      </p>
      <button className="agent-btn-primary" onClick={onClose}>Done</button>
    </div>
  )
}
