import { Link, Navigate } from 'react-router-dom'
import BrandIcon from '../components/BrandIcon'
import '../styles/landing.css'

/**
 * Public marketing page at "/". The app itself lives at /app (auth-gated).
 * Original copy; visual language follows the shared dark/minimal token set.
 */
export default function Landing() {
  // Supabase may land OAuth tokens on the root URL (its Site URL) instead of
  // /auth/callback — forward them so sign-in completes instead of showing
  // the marketing page.
  if (window.location.hash.includes('access_token')) {
    return <Navigate to={`/auth/callback${window.location.hash}`} replace />
  }

  return (
    <div className="landing-root page-enter">
      <div className="landing-glow" aria-hidden="true" />

      <nav className="landing-nav">
        <span className="landing-logo">
          <BrandIcon />
          Echo
        </span>
        <div className="landing-nav-links">
          <a href="#how">How it works</a>
          <a href="#modes">Modes</a>
        </div>
        <Link to="/login" className="pill-btn pill-btn--primary landing-nav-cta">
          Sign in
        </Link>
      </nav>

      <header className="landing-hero">
        <p className="landing-eyebrow">Your agent for daily services</p>
        <h1 className="landing-headline">
          You name it. <em>Echo does it.</em>
        </h1>
        <p className="landing-sub">
          One prompt, and our agent finds the right local businesses, studies
          their websites, and even calls them for you — from a plumber for a
          burst pipe to a scientist for your next big idea.
        </p>
        <div className="landing-cta-row">
          <Link to="/login" className="pill-btn pill-btn--primary landing-cta">
            Get started
          </Link>
          <a href="#how" className="pill-btn pill-btn--outline landing-cta">
            See how it works
          </a>
        </div>
        <div className="landing-hero-prompt" aria-hidden="true">
          <span className="landing-prompt-dot" />
          <span className="landing-prompt-text">
            “Find me a plumber near downtown who can come today…”
          </span>
          <span className="landing-prompt-key">Enter ↵</span>
        </div>
      </header>

      <section id="how" className="landing-section">
        <p className="landing-eyebrow">How it works</p>
        <h2 className="landing-h2">Three steps between you and done</h2>
        <div className="landing-cards">
          <article className="landing-card">
            <div className="landing-card-icon"><SearchIcon /></div>
            <h3>Name it</h3>
            <p>
              Tell us what you need and where. We scan the map and pull every
              matching business — ratings, contacts, and websites included.
            </p>
          </article>
          <article className="landing-card">
            <div className="landing-card-icon"><SparkIcon /></div>
            <h3>We study it</h3>
            <p>
              The agent reads each business's website and compares your options,
              so you can chat about them like a friend who did the research.
            </p>
          </article>
          <article className="landing-card">
            <div className="landing-card-icon"><PhoneIcon /></div>
            <h3>Echo calls for you</h3>
            <p>
              Pick who to contact and the agent calls on your behalf — asking
              your questions, booking your slot, reporting back with transcripts.
            </p>
          </article>
        </div>
      </section>

      <section id="modes" className="landing-section">
        <p className="landing-eyebrow">You stay in control</p>
        <h2 className="landing-h2">Choose how much we drive</h2>
        <div className="landing-modes">
          <article className="landing-mode">
            <span className="landing-mode-pill">Manual</span>
            <p>You click through every step yourself. Nothing moves without you.</p>
          </article>
          <article className="landing-mode landing-mode--featured">
            <span className="landing-mode-pill">Assisted</span>
            <p>We draft each step — the search, the analysis, the shortlist — and you approve.</p>
          </article>
          <article className="landing-mode">
            <span className="landing-mode-pill">Autopilot</span>
            <p>Give a goal and the agent runs the pipeline. You make exactly one click: launch.</p>
          </article>
        </div>
      </section>

      <section className="landing-final">
        <h2 className="landing-h2">
          Stop searching. <em>Start aiming.</em>
        </h2>
        <Link to="/login" className="pill-btn pill-btn--primary landing-cta">
          Get started — it's free
        </Link>
      </section>

      <footer className="landing-footer">
        <span className="landing-logo landing-logo--small">
          <BrandIcon />
          Echo
        </span>
        <span className="landing-footer-note">© {new Date().getFullYear()} Echo</span>
      </footer>
    </div>
  )
}

function SearchIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  )
}

function SparkIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />
    </svg>
  )
}

function PhoneIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  )
}
