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
  // Numbers the user adds by hand, alongside the businesses Echo found.
  // Numbers the user corrected on listed businesses, by index. Used in place
  // of the listing's number when the calls start.
  const [phoneEdits, setPhoneEdits] = useState({})
  const [manual, setManual] = useState([])
  const [manualSelected, setManualSelected] = useState(() => new Set())
  const [draft, setDraft] = useState({ name: '', phone: '', note: '' })
  const [draftError, setDraftError] = useState(null)

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [result, setResult] = useState(null)
  const [testNote, setTestNote] = useState(null)
  const [testing, setTesting] = useState(false)
  const [activeCall, setActiveCall] = useState(null)
  const [initiatedCalls, setInitiatedCalls] = useState(null)

  // Load the call context (prepared in the background during the chat) and
  // the businesses. If the stored context is a step behind the latest
  // messages, quietly re-fetch a few times until the refresh has caught up.
  useEffect(() => {
    let active = true
    let timer = null
    let tries = 0
    const refetchIfStale = (data) => {
      if (data.fresh || tries >= 4) return
      tries += 1
      timer = setTimeout(() => {
        sessionsApi
          .getAgentData(sessionId)
          .then((next) => {
            if (!active) return
            setCallContext((current) => (current === data.call_context ? next.call_context || current : current))
            refetchIfStale(next)
          })
          .catch(() => {})
      }, 3000)
    }
    sessionsApi
      .getAgentData(sessionId)
      .then((data) => {
        if (!active) return
        refetchIfStale(data)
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
    return () => {
      active = false
      if (timer) clearTimeout(timer)
    }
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
      const data = await sessionsApi.getAgentData(sessionId, { regenerate: true })
      setCallContext(data.call_context || '')
    } catch {
      // keep current text on failure
    } finally {
      setRegenerating(false)
    }
  }

  const phoneFor = (i) => (phoneEdits[i] !== undefined ? phoneEdits[i] : businesses[i]?.phone) || ''
  const isCallable = (i) => Boolean(phoneFor(i).trim())
  const callableIndices = useMemo(
    () => businesses.map((b, i) => ((phoneEdits[i] !== undefined ? phoneEdits[i] : b.phone) ? i : null)).filter((i) => i !== null),
    [businesses, phoneEdits],
  )

  const setListedPhone = (i, phone) => {
    const hadNumber = isCallable(i)
    setPhoneEdits((prev) => ({ ...prev, [i]: phone }))
    // Adding a number to a listing that had none selects it; clearing deselects.
    if (phone && !hadNumber) setSelected((prev) => new Set(prev).add(i))
    if (!phone) setSelected((prev) => { const next = new Set(prev); next.delete(i); return next })
  }
  const setManualPhone = (id, phone) => {
    setManual((prev) => prev.map((m) => (m.id === id ? { ...m, phone, name: m.name === m.phone ? phone : m.name } : m)))
  }
  const recommended = useMemo(
    () => (mode === 'manual' ? new Set() : new Set(rankBusinesses(businesses))),
    [businesses, mode],
  )
  const allSelected = callableIndices.length > 0 && callableIndices.every((i) => selected.has(i))
  const totalSelected = selected.size + manualSelected.size

  const addManual = (e) => {
    e?.preventDefault()
    const phone = draft.phone.replace(/[^\d+]/g, '')
    if (phone.replace(/\D/g, '').length < 7) {
      setDraftError('Enter a phone number with at least 7 digits.')
      return
    }
    const tail = (v) => String(v || '').replace(/\D/g, '').slice(-10)
    if (manual.some((m) => tail(m.phone) === tail(phone)) || businesses.some((b, i) => tail(phoneFor(i)) === tail(phone))) {
      setDraftError('That number is already in the list.')
      return
    }
    const entry = { id: `m-${Date.now()}`, name: draft.name.trim() || phone, phone, note: draft.note.trim() }
    setManual((prev) => [...prev, entry])
    setManualSelected((prev) => new Set(prev).add(entry.id))
    setDraft({ name: '', phone: '', note: '' })
    setDraftError(null)
  }

  const removeManual = (id) => {
    setManual((prev) => prev.filter((m) => m.id !== id))
    setManualSelected((prev) => { const next = new Set(prev); next.delete(id); return next })
  }

  const toggleManual = (id) => {
    setManualSelected((prev) => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next })
  }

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
      const chosen = [
        ...[...selected].map((i) => ({ name: businesses[i]?.name, phone: phoneFor(i).trim() })),
        ...manual.filter((m) => manualSelected.has(m.id)).map((m) => ({ name: m.name, phone: m.phone, note: m.note || undefined })),
      ]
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
              Check the brief, choose who Echo calls, and send it off.
            </p>
          </div>
          <div className="agent-header-actions">
            <button
              className="agent-testcall"
              onClick={handleTestCall}
              disabled={testing || loading || !callContext.trim()}
            >
              {testing ? 'Calling you…' : (<><PhoneIcon /> Test on my phone</>)}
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
            <span>Preparing the call brief…</span>
          </div>
        ) : loadError ? (
          <div className="agent-error-box">{loadError}</div>
        ) : result ? (
          <SuccessView result={result} count={totalSelected} onClose={onClose} />
        ) : (
          <div className="agent-modal-body">
            {/* Left: call context (AI-derived from the chat) */}
            <section className="agent-script">
              <div className="agent-targets-head">
                <label className="agent-section-label" htmlFor="agent-context">Call brief</label>
                <button
                  type="button"
                  className="agent-regen"
                  onClick={regenerate}
                  disabled={regenerating}
                >
                  {regenerating ? 'Rewriting…' : 'Rewrite from the chat'}
                </button>
              </div>
              <p className="agent-context-hint">What Echo will say and ask on every call. Written from your conversation; edit anything.</p>
              <textarea
                id="agent-context"
                className="agent-script-input"
                value={callContext}
                onChange={(e) => setCallContext(e.target.value)}
                placeholder="What should Echo say and find out on these calls?"
                disabled={regenerating}
              />

              <label className="agent-section-label agent-extra-label" htmlFor="agent-extra">
                Always ask <span className="agent-optional">optional</span>
              </label>
              <p className="agent-context-hint">
                Anything Echo must cover on every call, such as hours, price, or availability.
              </p>
              <textarea
                id="agent-extra"
                className="agent-extra-input"
                value={extraInfo}
                onChange={(e) => setExtraInfo(e.target.value)}
                placeholder="e.g. Ask about weekend appointments and confirm the price."
              />
            </section>

            {/* Right: business selection */}
            <section className="agent-targets">
              <div className="agent-targets-head">
                <span className="agent-section-label">Who to call <span className="agent-count">{totalSelected} of {callableIndices.length + manual.length}</span></span>
                <button type="button" className="agent-selectall" onClick={toggleAll}>
                  {allSelected ? 'Clear all' : 'Select all'}
                </button>
              </div>

              <div className="agent-list">
                {businesses.map((biz, i) => (
                  <label
                    key={i}
                    className={`agent-item ${!isCallable(i) ? 'is-disabled' : ''} ${selected.has(i) ? 'is-selected' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(i)}
                      disabled={!isCallable(i)}
                      onChange={() => toggleOne(i)}
                    />
                    <span className="agent-check" aria-hidden="true" />
                    <div className="agent-item-info">
                      <span className="agent-item-name">{biz.name || 'Unnamed business'}</span>
                      <span className="agent-item-meta">
                        <PhoneField
                          value={phoneFor(i)}
                          edited={phoneEdits[i] !== undefined && phoneEdits[i] !== (biz.phone || '')}
                          onSave={(phone) => setListedPhone(i, phone)}
                          onReset={biz.phone && phoneEdits[i] !== undefined ? () => setPhoneEdits((prev) => { const next = { ...prev }; delete next[i]; return next }) : null}
                          label={biz.name || 'this business'}
                        />
                        {biz.rating ? <> <span className="agent-item-dot">·</span> ★ {biz.rating}</> : null}
                      </span>
                    </div>
                    {recommended.has(i) && <span className="agent-item-badge">Echo's pick</span>}
                  </label>
                ))}

                {manual.map((m) => (
                  <label key={m.id} className={`agent-item ${manualSelected.has(m.id) ? 'is-selected' : ''}`}>
                    <input type="checkbox" checked={manualSelected.has(m.id)} onChange={() => toggleManual(m.id)} />
                    <span className="agent-check" aria-hidden="true" />
                    <div className="agent-item-info">
                      <span className="agent-item-name">{m.name}</span>
                      <span className="agent-item-meta">
                        <PhoneField value={m.phone} onSave={(phone) => setManualPhone(m.id, phone)} label={m.name} />
                        {m.note ? <> <span className="agent-item-dot">·</span> {m.note}</> : null}
                      </span>
                    </div>
                    <span className="agent-item-badge agent-item-badge--manual">Added</span>
                    <button type="button" className="agent-item-remove" onClick={(e) => { e.preventDefault(); removeManual(m.id) }} aria-label={`Remove ${m.name}`}>✕</button>
                  </label>
                ))}
              </div>

              <form className="agent-add" onSubmit={addManual}>
                <div className="agent-add-head">
                  <span className="agent-add-title">Add a number</span>
                  <span className="agent-add-hint">Anyone else Echo should call with the same brief.</span>
                </div>
                <div className="agent-add-row">
                  <input
                    className="agent-add-input"
                    placeholder="Name (optional)"
                    value={draft.name}
                    onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                    aria-label="Name"
                  />
                  <input
                    className="agent-add-input agent-add-input--phone"
                    placeholder="+1 201 555 0100"
                    inputMode="tel"
                    autoComplete="tel"
                    value={draft.phone}
                    onChange={(e) => { setDraft((d) => ({ ...d, phone: e.target.value })); setDraftError(null) }}
                    aria-label="Phone number"
                    required
                  />
                </div>
                <input
                  className="agent-add-input"
                  placeholder="Anything specific for this call, e.g. ask for Maria (optional)"
                  value={draft.note}
                  onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
                  aria-label="Note for this call"
                />
                <div className="agent-add-foot">
                  {draftError ? <span className="agent-add-error">{draftError}</span> : <span />}
                  <button type="submit" className="agent-add-btn" disabled={!draft.phone.trim()}>Add to the list</button>
                </div>
              </form>
            </section>
          </div>
        )}

        {!loading && !loadError && !result && (
          <footer className="agent-modal-footer">
            {submitError && <span className="agent-footer-error">{submitError}</span>}
            <span className="agent-selected-count">
              {totalSelected === 0 ? 'Pick at least one number' : `Echo will call ${totalSelected} ${totalSelected === 1 ? 'number' : 'numbers'}`}
            </span>
            <button className="agent-btn-ghost" onClick={onClose} disabled={submitting}>Cancel</button>
            <button
              className="agent-btn-primary"
              onClick={handleInitiate}
              disabled={submitting || totalSelected === 0 || !callContext.trim()}
            >
              {submitting ? 'Starting calls…' : totalSelected === 1 ? 'Start the call' : `Start ${totalSelected} calls`}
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

/**
 * A phone number with an inline editor, used inside the "Who to call" rows.
 * Lives inside a <label>, so every click is stopped from toggling the checkbox.
 */
function PhoneField({ value, onSave, onReset = null, edited = false, label = '' }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value || '')
  const [err, setErr] = useState(null)

  const stop = (e) => { e.preventDefault(); e.stopPropagation() }
  const open = (e) => { stop(e); setDraft(value || ''); setErr(null); setEditing(true) }
  const cancel = (e) => { if (e) stop(e); setEditing(false); setErr(null) }
  const save = (e) => {
    if (e) stop(e)
    const phone = draft.replace(/[^\d+]/g, '')
    if (phone.replace(/\D/g, '').length < 7) { setErr('At least 7 digits.'); return }
    onSave(phone)
    setEditing(false)
    setErr(null)
  }

  if (editing) {
    return (
      <span className="agent-phone-edit" onClick={(e) => e.stopPropagation()}>
        <input
          className="agent-phone-input"
          type="tel"
          inputMode="tel"
          autoFocus
          value={draft}
          placeholder="+1 555 123 4567"
          aria-label={`Phone number for ${label}`}
          onChange={(e) => { setDraft(e.target.value); setErr(null) }}
          onKeyDown={(e) => { if (e.key === 'Enter') save(e); else if (e.key === 'Escape') cancel(e) }}
        />
        <button type="button" className="agent-phone-btn agent-phone-btn--save" onClick={save}>Save</button>
        <button type="button" className="agent-phone-btn" onClick={cancel}>Cancel</button>
        {err && <span className="agent-phone-err">{err}</span>}
      </span>
    )
  }

  return (
    <span className="agent-phone">
      {value ? <span className="agent-phone-num">{value}</span> : <span className="agent-phone-missing">No phone number listed</span>}
      {edited && <span className="agent-phone-tag">edited</span>}
      <button type="button" className="agent-phone-link" onClick={open} aria-label={`${value ? 'Edit' : 'Add'} phone number for ${label}`}>
        {value ? 'Edit' : 'Add number'}
      </button>
      {onReset && <button type="button" className="agent-phone-link" onClick={(e) => { stop(e); onReset() }}>Use listed</button>}
    </span>
  )
}
