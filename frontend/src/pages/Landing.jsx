import { useCallback, useState } from 'react'
import { Navigate } from 'react-router-dom'

import { Hero } from '@/components/landing/Hero'
import { TopBar } from '@/components/landing/TopBar'
import { PullCord } from '@/components/landing/PullCord'
import { EchoField } from '@/components/landing/EchoField'
import { LiveDemo } from '@/components/landing/LiveDemo'
import { TheProblem } from '@/components/landing/TheProblem'
import { WhyItMatters } from '@/components/landing/WhyItMatters'
import { Principles } from '@/components/landing/Principles'
import { Faq } from '@/components/landing/Faq'
import { FinalCta } from '@/components/landing/FinalCta'
import { SiteFooter } from '@/components/landing/SiteFooter'
import { SCENARIOS } from '@/components/landing/demoScenarios'
import '../styles/landing.css'

/**
 * Public marketing page at "/". The app itself lives at /app (auth-gated).
 * Visual language comes from the Tailwind landing design on the Laura
 * branch; styles are scoped under .landing-root so they never leak into
 * the app pages.
 */
export default function Landing() {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id)
  const [playKey, setPlayKey] = useState(0)
  const [ctaPrompt, setCtaPrompt] = useState('')

  const playScenario = useCallback((id) => {
    setScenarioId(id)
    setPlayKey((k) => k + 1)
  }, [])

  const sendToRequestBox = useCallback((text) => {
    setCtaPrompt(text)
    document.getElementById('cta')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => document.getElementById('echo-request')?.focus({ preventScroll: true }), 600)
  }, [])

  const pickPrompt = useCallback(
    (p) => {
      if (p.scenarioId) {
        playScenario(p.scenarioId)
        document.getElementById('demo')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      } else {
        sendToRequestBox(p.text)
      }
    },
    [playScenario, sendToRequestBox]
  )

  // Supabase may land OAuth tokens on the root URL (its Site URL) instead of
  // /auth/callback — forward them so sign-in completes instead of showing
  // the marketing page.
  if (window.location.hash.includes('access_token')) {
    return <Navigate to={`/auth/callback${window.location.hash}`} replace />
  }

  return (
    <div className="landing-root relative">
      <EchoField className="pointer-events-none fixed inset-0 z-0 [mask-image:linear-gradient(180deg,transparent_0,transparent_64px,#000_120px)]" />
      <TopBar />
      <PullCord />
      <Hero onPick={pickPrompt} />
      <LiveDemo scenarioId={scenarioId} playKey={playKey} onScenarioChange={playScenario} />
      <TheProblem />
      <WhyItMatters />
      <Principles />
      <Faq />
      <FinalCta prompt={ctaPrompt} onPromptChange={setCtaPrompt} />
      <SiteFooter />
    </div>
  )
}
