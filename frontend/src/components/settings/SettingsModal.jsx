import { useEffect, useState } from 'react'
import { apiClient } from '../../api/client'
import { billingApi } from '../../api/billing'
import { getGeolocation, queryGeolocationPermission, rememberLocation } from '../../api/search'
import { useAuth } from '../../context/AuthContext'
import { useAutomation } from '../../context/AutomationContext'
import { useTheme } from '../../theme'
import { ONBOARDING_FIELDS, EMPTY_FORM, validateForm } from '../onboarding/fields'
import PaymentModal from '../agent/PaymentModal'

const THEMES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Match system' },
]

const MODES = [
  { value: 'manual', label: 'Manual', copy: 'Nothing runs until you click. Good for a delicate request.' },
  { value: 'assisted', label: 'Assisted', copy: 'Echo prepares each step and suggests the next one. You approve.' },
  { value: 'autopilot', label: 'Autopilot', copy: 'Echo runs the research on its own. Calls still wait for your click.' },
]

const SECTIONS = [
  { id: 'appearance', label: 'Appearance' },
  { id: 'echo', label: 'How Echo works' },
  { id: 'details', label: 'Your details' },
  { id: 'billing', label: 'Calls and billing' },
  { id: 'location', label: 'Location' },
  { id: 'account', label: 'Account' },
]

/** Every user-facing setting in one place, opened from the gear in the header. */
export default function SettingsModal({ onClose }) {
  const { user, logout } = useAuth()
  const { preference, choose } = useTheme()
  const { mode, setMode } = useAutomation()
  const [active, setActive] = useState('appearance')

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const jump = (id) => {
    setActive(id)
    document.getElementById(`set-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="set-overlay" role="dialog" aria-modal="true" aria-labelledby="set-title" onClick={onClose}>
      <div className="set-modal" onClick={(e) => e.stopPropagation()}>
        <aside className="set-nav">
          <h2 id="set-title" className="set-title">Settings</h2>
          <nav aria-label="Settings sections">
            {SECTIONS.map((s) => (
              <button key={s.id} type="button" className={`set-nav-item ${active === s.id ? 'is-active' : ''}`} onClick={() => jump(s.id)}>
                {s.label}
              </button>
            ))}
          </nav>
          <div className="set-nav-foot">
            <span className="set-nav-email">{user?.email}</span>
          </div>
        </aside>

        <div className="set-body">
          <button type="button" className="set-close" onClick={onClose} aria-label="Close settings">✕</button>

          <Section id="appearance" title="Appearance" lead="Applies everywhere: the landing page, sign-in, and the app.">
            <div className="set-segmented" role="radiogroup" aria-label="Theme">
              {THEMES.map((t) => (
                <button key={t.value} type="button" role="radio" aria-checked={preference === t.value} className={preference === t.value ? 'is-active' : ''} onClick={() => choose(t.value)}>
                  {t.label}
                </button>
              ))}
            </div>
          </Section>

          <Section id="echo" title="How Echo works" lead="How much Echo does on its own in a chat.">
            <div className="set-cards" role="radiogroup" aria-label="Automation mode">
              {MODES.map((m) => (
                <button key={m.value} type="button" role="radio" aria-checked={mode === m.value} className={`set-card ${mode === m.value ? 'is-active' : ''}`} onClick={() => setMode(m.value)}>
                  <span className="set-card-title">{m.label}</span>
                  <span className="set-card-copy">{m.copy}</span>
                </button>
              ))}
            </div>
            <p className="set-note">Whatever the mode, Echo never places a call without your click, always says it is an assistant, and keeps every call under the length cap.</p>
          </Section>

          <DetailsSection />

          <BillingSection />

          <LocationSection />

          <Section id="account" title="Account">
            <div className="set-row">
              <div>
                <div className="set-row-title">{user?.full_name || 'Signed in'}</div>
                <div className="set-row-sub">{user?.email}</div>
              </div>
              <button type="button" className="set-btn set-btn--ghost" onClick={logout}>Sign out</button>
            </div>
          </Section>
        </div>
      </div>
    </div>
  )
}

function Section({ id, title, lead, children }) {
  return (
    <section id={`set-${id}`} className="set-section">
      <h3 className="set-section-title">{title}</h3>
      {lead && <p className="set-section-lead">{lead}</p>}
      {children}
    </section>
  )
}

function DetailsSection() {
  const [profile, setProfile] = useState(null)
  const [values, setValues] = useState({ ...EMPTY_FORM })
  const [errors, setErrors] = useState({})
  const [state, setState] = useState('loading') // loading | idle | saving | saved | error
  const [message, setMessage] = useState(null)

  useEffect(() => {
    apiClient
      .get('/api/v1/client/profile')
      .then((p) => {
        setProfile(p)
        setValues(ONBOARDING_FIELDS.reduce((acc, f) => ({ ...acc, [f.name]: p?.[f.name] || '' }), {}))
        setState('idle')
      })
      .catch(() => setState('error'))
  }, [])

  const change = (name) => (e) => {
    setValues((v) => ({ ...v, [name]: e.target.value }))
    setErrors((er) => { const n = { ...er }; delete n[name]; return n })
    if (state === 'saved') setState('idle')
  }

  const save = async (e) => {
    e.preventDefault()
    const errs = validateForm(values)
    if (Object.keys(errs).length) { setErrors(errs); return }
    setState('saving'); setMessage(null)
    try {
      const body = Object.fromEntries(ONBOARDING_FIELDS.map((f) => [f.name, (values[f.name] || '').trim()]))
      const updated = await apiClient.put('/api/v1/client/onboarding', body)
      setProfile(updated)
      setState('saved')
    } catch (err) {
      setMessage(err.message || 'Could not save.'); setState('idle')
    }
  }

  return (
    <Section id="details" title="Your details" lead="What Echo can give a business when a call needs it, such as a callback number or an address for a visit.">
      {profile && (profile.first_name || profile.last_name) && (
        <p className="set-note">Name on the account: <strong>{[profile.first_name, profile.last_name].filter(Boolean).join(' ')}</strong></p>
      )}
      {state === 'loading' ? (
        <p className="set-note">Loading…</p>
      ) : state === 'error' ? (
        <p className="set-error">Couldn’t load your details right now.</p>
      ) : (
        <form className="set-form" onSubmit={save} noValidate>
          <div className="set-grid">
            {ONBOARDING_FIELDS.map((f) => (
              <label key={f.name} className={`set-field ${f.span === 2 ? 'set-field--full' : ''}`}>
                <span>{f.label}</span>
                <input type={f.type} placeholder={f.placeholder} autoComplete={f.autoComplete} value={values[f.name]} onChange={change(f.name)} className={errors[f.name] ? 'is-invalid' : ''} max={f.type === 'date' ? new Date().toISOString().split('T')[0] : undefined} />
                {errors[f.name] && <em className="set-field-error">{errors[f.name]}</em>}
              </label>
            ))}
          </div>
          <div className="set-actions">
            {message && <span className="set-error">{message}</span>}
            {state === 'saved' && <span className="set-saved">Saved</span>}
            <button type="submit" className="set-btn" disabled={state === 'saving'}>{state === 'saving' ? 'Saving…' : 'Save details'}</button>
          </div>
        </form>
      )}
    </Section>
  )
}

function BillingSection() {
  const [state, setState] = useState('loading') // loading | ready | error
  const [card, setCard] = useState(null)
  const [payOpen, setPayOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ name: '', exp_month: '', exp_year: '' })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const [confirmRemove, setConfirmRemove] = useState(false)

  const load = () => {
    setState('loading')
    billingApi.status()
      .then((r) => { setCard(r.card || null); setState('ready') })
      .catch(() => setState('error'))
  }
  useEffect(load, [])

  const startEdit = () => {
    setForm({ name: card?.name || '', exp_month: card?.exp_month ? String(card.exp_month).padStart(2, '0') : '', exp_year: card?.exp_year ? String(card.exp_year) : '' })
    setMessage(null)
    setEditing(true)
  }

  const saveEdit = async (e) => {
    e.preventDefault()
    const month = Number(form.exp_month)
    const year = Number(form.exp_year)
    if (!(month >= 1 && month <= 12) || !(year >= 2024 && year <= 2100)) {
      setMessage('Enter a valid expiry, for example 09 / 2029.')
      return
    }
    setBusy(true); setMessage(null)
    try {
      const r = await billingApi.updateCard({ name: form.name.trim() || null, exp_month: month, exp_year: year })
      setCard(r.card || null)
      setEditing(false)
    } catch (err) {
      setMessage(err.message || 'Could not update the card.')
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true); setMessage(null)
    try {
      await billingApi.removeCard()
      setCard(null)
      setConfirmRemove(false)
    } catch (err) {
      setMessage(err.message || 'Could not remove the card.')
    } finally {
      setBusy(false)
    }
  }

  const brand = (card?.brand || 'card').replace(/^\w/, (c) => c.toUpperCase())
  const expiry = card?.exp_month ? `${String(card.exp_month).padStart(2, '0')} / ${card.exp_year}` : null
  const expired = card?.exp_year && (card.exp_year < new Date().getFullYear() || (card.exp_year === new Date().getFullYear() && card.exp_month < new Date().getMonth() + 1))

  return (
    <Section id="billing" title="Calls and billing" lead="Research is free. A card goes on file before Echo places its first call, and each call shows its cost next to the transcript.">
      {state === 'loading' ? (
        <p className="set-note">Checking your card…</p>
      ) : state === 'error' ? (
        <p className="set-error">Couldn’t reach billing right now.</p>
      ) : card ? (
        <div className="set-cardwrap">
          <div className={`set-bankcard ${expired ? 'is-expired' : ''}`} aria-label={`${brand} ending in ${card.last4}`}>
            <div className="set-bankcard-top">
              <span>{brand}</span>
              <span>{expired ? 'Expired' : 'On file'}</span>
            </div>
            <div className="set-bankcard-num">•••• •••• •••• {card.last4}</div>
            <div className="set-bankcard-bottom">
              <span>{card.name || 'Name not set'}</span>
              <span>{expiry || ''}</span>
            </div>
          </div>

          {editing ? (
            <form className="set-cardedit" onSubmit={saveEdit}>
              <label className="set-field set-field--full">
                <span>Name on card</span>
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} autoComplete="cc-name" placeholder="As printed on the card" />
              </label>
              <div className="set-cardedit-row">
                <label className="set-field">
                  <span>Expiry month</span>
                  <input value={form.exp_month} onChange={(e) => setForm((f) => ({ ...f, exp_month: e.target.value.replace(/\D/g, '').slice(0, 2) }))} inputMode="numeric" placeholder="MM" autoComplete="cc-exp-month" />
                </label>
                <label className="set-field">
                  <span>Expiry year</span>
                  <input value={form.exp_year} onChange={(e) => setForm((f) => ({ ...f, exp_year: e.target.value.replace(/\D/g, '').slice(0, 4) }))} inputMode="numeric" placeholder="YYYY" autoComplete="cc-exp-year" />
                </label>
              </div>
              <p className="set-note">The card number can’t be edited. To use a different card, choose Replace card.</p>
              <div className="set-actions">
                {message && <span className="set-error">{message}</span>}
                <button type="button" className="set-btn set-btn--ghost" onClick={() => setEditing(false)} disabled={busy}>Cancel</button>
                <button type="submit" className="set-btn" disabled={busy}>{busy ? 'Saving…' : 'Save card details'}</button>
              </div>
            </form>
          ) : confirmRemove ? (
            <div className="set-row">
              <div>
                <div className="set-row-title">Remove this card?</div>
                <div className="set-row-sub">Echo won’t be able to place calls until you add another.</div>
              </div>
              <div className="set-actions">
                <button type="button" className="set-btn set-btn--ghost" onClick={() => setConfirmRemove(false)} disabled={busy}>Keep it</button>
                <button type="button" className="set-btn set-btn--danger" onClick={remove} disabled={busy}>{busy ? 'Removing…' : 'Remove card'}</button>
              </div>
            </div>
          ) : (
            <div className="set-cardactions">
              {message && <span className="set-error">{message}</span>}
              <button type="button" className="set-btn set-btn--ghost" onClick={startEdit}>Edit details</button>
              <button type="button" className="set-btn set-btn--ghost" onClick={() => setPayOpen(true)}>Replace card</button>
              <button type="button" className="set-btn set-btn--ghost set-btn--quiet" onClick={() => setConfirmRemove(true)}>Remove</button>
            </div>
          )}
        </div>
      ) : (
        <div className="set-row">
          <div>
            <div className="set-row-title">No card on file</div>
            <div className="set-row-sub">Add one when you’re ready to let Echo make calls. Nothing is charged until a call runs.</div>
          </div>
          <button type="button" className="set-btn" onClick={() => setPayOpen(true)}>Add a card</button>
        </div>
      )}
      {payOpen && <PaymentModal onSuccess={() => { setPayOpen(false); load() }} onClose={() => setPayOpen(false)} />}
    </Section>
  )
}

function LocationSection() {
  const [perm, setPerm] = useState('checking')
  const [busy, setBusy] = useState(false)

  const refresh = () => queryGeolocationPermission().then(setPerm)
  useEffect(() => { refresh() }, [])

  const allow = async () => {
    setBusy(true)
    const c = await getGeolocation(15000)
    if (c) rememberLocation(c)
    await refresh()
    setBusy(false)
  }

  const text = {
    checking: 'Checking…',
    granted: 'Allowed. When a request names no place, Echo searches near you.',
    prompt: 'Not decided yet. Allow it so Echo can search near you when you leave the place out.',
    denied: 'Blocked in your browser. To allow it, open the site settings from the address bar and reload.',
    unknown: 'Your browser does not report this. Echo will ask when it needs it.',
  }[perm] || ''

  return (
    <Section id="location" title="Location" lead="Used only to search near you, and only while you are signed in.">
      <div className="set-row">
        <div>
          <div className="set-row-title">Location access</div>
          <div className="set-row-sub">{text}</div>
        </div>
        {(perm === 'prompt' || perm === 'unknown') && (
          <button type="button" className="set-btn set-btn--ghost" onClick={allow} disabled={busy}>{busy ? 'Waiting…' : 'Allow location'}</button>
        )}
      </div>
    </Section>
  )
}
