import { useEffect, useState } from 'react'
import { ArrowLeft, Check, LockKeyhole, Mail, Phone, Save, UserRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { apiClient } from '../api/client'
import ChatSidebar from '../components/chat/ChatSidebar'
import ThemeToggle from '../components/ThemeToggle'
import { useAuth } from '../context/AuthContext'
import '../styles/settings.css'

export default function Settings() {
  const [collapsed, setCollapsed] = useState(false)
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState(user?.email || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [storedPhone, setStoredPhone] = useState(user?.phone || '')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState(null)

  useEffect(() => {
    setEmail(user?.email || '')
    setPhone(user?.phone || '')
  }, [user?.email, user?.phone])

  useEffect(() => {
    let active = true
    apiClient
      .get('/api/v1/client/profile')
      .then((profile) => {
        if (!active) return
        const profilePhone = profile.phone_number || ''
        setStoredPhone(profilePhone)
        setPhone(profilePhone)
      })
      .catch((error) => {
        if (!active) return
        setFeedback({
          type: 'error',
          message: error.message || 'We could not load your saved phone number.',
        })
      })
    return () => { active = false }
  }, [])

  const emailChanged = email.trim().toLowerCase() !== (user?.email || '').toLowerCase()
  const phoneChanged = phone.trim() !== storedPhone
  const hasChanges = emailChanged || phoneChanged

  async function saveContactDetails(event) {
    event.preventDefault()
    if (!hasChanges) return

    const updates = {}
    if (emailChanged) updates.email = email.trim()
    if (phoneChanged) updates.phone = phone.trim()

    setSaving(true)
    setFeedback(null)
    try {
      const result = await apiClient.patch('/api/v1/auth/contact', updates)
      if (result.profile) {
        setUser((current) => ({ ...current, ...result.profile }))
      }
      if (phoneChanged && result.phone_number !== undefined) {
        setStoredPhone(result.phone_number || '')
        setPhone(result.phone_number || '')
      }

      const confirmations = []
      if (result.email_confirmation_required) {
        confirmations.push(`Check ${email.trim()} for a confirmation link to finish changing your email.`)
      }
      if (result.phone_confirmation_required) {
        confirmations.push('Your new phone number may need to be verified before it becomes active.')
      }
      setFeedback({
        type: 'success',
        message: confirmations.length
          ? confirmations.join(' ')
          : 'Your contact information has been updated.',
      })
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error.message || 'We could not save your contact information. Please try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  const displayName = user?.full_name || 'Echo account'
  const initials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="chat-layout settings-layout page-enter">
      <ChatSidebar collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)} />

      <main className="settings-main">
        <header className="settings-topbar">
          <button type="button" className="settings-back" onClick={() => navigate('/app')}>
            <ArrowLeft size={17} />
            Back to workspace
          </button>
          <span className="settings-topbar-label">Account settings</span>
        </header>

        <div className="settings-content">
          <div className="settings-heading">
            <span className="settings-eyebrow">YOUR ACCOUNT</span>
            <h1>Settings</h1>
            <p>Keep your account details up to date so Echo can reach you.</p>
          </div>

          <section className="settings-profile-card" aria-label="Account profile">
            <div className="settings-avatar" aria-hidden="true">
              {user?.avatar_url ? (
                <img src={user.avatar_url} alt="" referrerPolicy="no-referrer" />
              ) : (
                initials || <UserRound size={24} />
              )}
            </div>
            <div className="settings-profile-copy">
              <span className="settings-profile-name">{displayName}</span>
              <span className="settings-profile-email">{user?.email || 'No email address set'}</span>
            </div>
            <span className="settings-account-badge">
              <Check size={13} />
              Active account
            </span>
          </section>

          <form className="settings-section" onSubmit={saveContactDetails}>
            <div className="settings-section-heading">
              <div className="settings-section-icon"><UserRound size={19} /></div>
              <div>
                <h2>Contact information</h2>
                <p>Update your details whenever your email or phone number changes.</p>
              </div>
            </div>

            <div className="settings-fields">
              <label className="settings-field" htmlFor="settings-email">
                <span className="settings-field-label">Email address</span>
                <span className="settings-input-wrap">
                  <Mail size={17} aria-hidden="true" />
                  <input
                    id="settings-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </span>
                <span className="settings-field-hint">A confirmation link may be sent to your new address.</span>
              </label>

              <label className="settings-field" htmlFor="settings-phone">
                <span className="settings-field-label">Phone number <span>(optional)</span></span>
                <span className="settings-input-wrap">
                  <Phone size={17} aria-hidden="true" />
                  <input
                    id="settings-phone"
                    type="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    placeholder="+14155552671"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                  />
                </span>
                <span className="settings-field-hint">Include your country code, for example +1 415 555 2671.</span>
              </label>
            </div>

            {feedback && (
              <div className={`settings-feedback settings-feedback--${feedback.type}`} role="status" aria-live="polite">
                {feedback.message}
              </div>
            )}

            <div className="settings-form-footer">
              <span className="settings-private-note">
                <LockKeyhole size={14} />
                Your information is private and securely stored.
              </span>
              <button type="submit" className="settings-save-btn" disabled={!hasChanges || saving}>
                {saving ? <span className="settings-spinner" /> : <Save size={16} />}
                {saving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>

          <section className="settings-section settings-preferences">
            <div className="settings-section-heading">
              <div className="settings-section-icon"><Check size={19} /></div>
              <div>
                <h2>Appearance</h2>
                <p>Choose the look that feels right for your workspace.</p>
              </div>
            </div>
            <div className="settings-preference-row">
              <div>
                <span className="settings-field-label">Color theme</span>
                <span className="settings-field-hint">Switch between light and dark mode.</span>
              </div>
              <ThemeToggle showLabel />
            </div>
          </section>

          <p className="settings-footer-note">Echo account settings</p>
        </div>
      </main>
    </div>
  )
}
