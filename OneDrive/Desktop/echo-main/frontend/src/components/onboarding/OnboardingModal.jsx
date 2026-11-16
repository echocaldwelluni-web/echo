import { useState } from 'react'
import { apiClient } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { ONBOARDING_FIELDS, EMPTY_FORM, validateForm } from './fields'

export default function OnboardingModal({ profile, onComplete }) {
  const [values, setValues] = useState({ ...EMPTY_FORM })
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const { logout } = useAuth()

  const handleChange = (name) => (e) => {
    setValues((prev) => ({ ...prev, [name]: e.target.value }))
    // Clear a field's error as soon as the user edits it.
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev }
        delete next[name]
        return next
      })
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitError(null)

    const validationErrors = validateForm(values)
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }

    setSubmitting(true)
    try {
      const updated = await apiClient.put('/api/v1/client/onboarding', {
        address: values.address.trim(),
        city: values.city.trim(),
        state: values.state.trim(),
        zip_code: values.zip_code.trim(),
        country: values.country.trim(),
        date_of_birth: values.date_of_birth,
        phone_number: values.phone_number.trim(),
      })
      onComplete(updated)
    } catch (err) {
      setSubmitError(err.message || 'Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  const firstName = profile?.first_name

  return (
    <div className="onb-overlay" role="dialog" aria-modal="true" aria-labelledby="onb-title">
      <div className="onb-card">
        <div className="onb-header">
          <div className="onb-icon" aria-hidden="true">
            <UserIcon />
          </div>
          <h2 id="onb-title" className="onb-title">
            {firstName ? `Welcome, ${firstName}!` : 'Welcome!'}
          </h2>
          <p className="onb-subtitle">
            Let's finish setting up your account. We just need a few details to get you started.
          </p>
        </div>

        <form className="onb-form" onSubmit={handleSubmit} noValidate>
          {submitError && <div className="onb-banner">{submitError}</div>}

          <div className="onb-grid">
            {ONBOARDING_FIELDS.map((field) => (
              <div
                key={field.name}
                className={`onb-field ${field.span === 2 ? 'onb-field--full' : ''}`}
              >
                <label className="onb-label" htmlFor={`onb-${field.name}`}>
                  {field.label}
                </label>
                <input
                  id={`onb-${field.name}`}
                  className={`onb-input ${errors[field.name] ? 'onb-input--error' : ''}`}
                  type={field.type}
                  placeholder={field.placeholder}
                  autoComplete={field.autoComplete}
                  value={values[field.name]}
                  onChange={handleChange(field.name)}
                  disabled={submitting}
                  max={field.type === 'date' ? new Date().toISOString().split('T')[0] : undefined}
                />
                {errors[field.name] && (
                  <span className="onb-error">{errors[field.name]}</span>
                )}
              </div>
            ))}
          </div>

          <button className="onb-submit" type="submit" disabled={submitting}>
            {submitting ? 'Saving…' : 'Complete setup'}
          </button>
          <p className="onb-footnote">
            Your information is private and securely stored.
          </p>
          <button type="button" className="onb-signout" onClick={logout}>
            Not now, sign me out
          </button>
        </form>
      </div>
    </div>
  )
}

function UserIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  )
}
