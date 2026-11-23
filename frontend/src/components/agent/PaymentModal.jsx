import { useEffect, useRef, useState } from 'react'
import { loadStripe } from '@stripe/stripe-js'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { billingApi } from '../../api/billing'

const FREE_CALLS = 10

/**
 * Collects a card via Stripe Elements (SetupIntent) before the calling agent
 * can run. On success, the client becomes a customer in your Stripe account.
 */
export default function PaymentModal({ onSuccess, onClose }) {
  const [clientSecret, setClientSecret] = useState(null)
  const [stripePromise, setStripePromise] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    billingApi
      .createSetupIntent()
      .then((data) => {
        if (!data.publishable_key) {
          setLoadError('Stripe is not configured (missing publishable key).')
          return
        }
        setStripePromise(loadStripe(data.publishable_key))
        setClientSecret(data.client_secret)
      })
      .catch((err) => setLoadError(err.message || 'Could not start payment setup.'))
  }, [])

  return (
    <div className="pay-overlay" role="dialog" aria-modal="true">
      <div className="pay-modal">
        <button className="pay-close" onClick={onClose} aria-label="Close">✕</button>

        <div className="pay-hero">
          <div className="pay-hero-icon">
            <CardIcon />
          </div>
          <h2 className="pay-title">Add a payment method</h2>
          <p className="pay-sub">Save a card to activate the calling agent.</p>
        </div>

        <div className="pay-promo">
          <span className="pay-promo-badge">Free</span>
          <span>
            Your first <strong>{FREE_CALLS} agent calls are free</strong> — you won't be
            charged today. Pay-as-you-go after that.
          </span>
        </div>

        <div className="pay-body">
          {loadError ? (
            <div className="pay-error">{loadError}</div>
          ) : !clientSecret || !stripePromise ? (
            <div className="pay-loading"><div className="pay-spinner" /><span>Loading secure form…</span></div>
          ) : (
            <Elements stripe={stripePromise} options={{ clientSecret, appearance: APPEARANCE }}>
              <CardForm onSuccess={onSuccess} onClose={onClose} />
            </Elements>
          )}
        </div>

        <p className="pay-secure">Secured by Stripe · your card details never touch our servers</p>
      </div>
    </div>
  )
}

const APPEARANCE = {
  theme: 'stripe',
  variables: {
    colorPrimary: '#0f766e',
    colorText: '#1a1d23',
    borderRadius: '10px',
    fontSizeBase: '14px',
    spacingUnit: '3px',
  },
}

function CardIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20" />
    </svg>
  )
}

function CardForm({ onSuccess, onClose }) {
  const stripe = useStripe()
  const elements = useElements()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!stripe || !elements || submitting) return
    setSubmitting(true)
    setError(null)

    const { error: submitErr, setupIntent } = await stripe.confirmSetup({
      elements,
      redirect: 'if_required',
    })

    if (submitErr) {
      setError(submitErr.message || 'Could not save card.')
      setSubmitting(false)
      return
    }
    if (setupIntent && setupIntent.status === 'succeeded') {
      const pmId = typeof setupIntent.payment_method === 'string' ? setupIntent.payment_method : setupIntent.payment_method?.id
      if (pmId) {
        try { await billingApi.setDefault(pmId) } catch { /* the card is saved either way */ }
      }
      onSuccess()
    } else {
      setError('Card setup did not complete. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="pay-form">
      <PaymentElement options={{ layout: 'tabs' }} />
      {error && <div className="pay-error">{error}</div>}
      <div className="pay-actions">
        <button type="button" className="pay-btn-ghost" onClick={onClose} disabled={submitting}>
          Cancel
        </button>
        <button type="submit" className="pay-btn-primary" disabled={!stripe || submitting}>
          {submitting ? 'Saving…' : 'Save card & continue'}
        </button>
      </div>
    </form>
  )
}
