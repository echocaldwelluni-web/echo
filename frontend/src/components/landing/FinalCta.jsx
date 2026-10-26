import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

const HINTS = [
  'Call my dentist and move Thursday to next week…',
  'Find a plumber who can come today…',
  'Cancel my gym membership at the end of the month…',
  'Ask the pharmacy if my refill is ready…',
]

const DRAFT_KEY = 'echo.landingRequest'

/** The request box. Submitting sends you to sign in and keeps the text for after. */
export function FinalCta({ prompt, onPromptChange }) {
  const navigate = useNavigate()
  const [hint, setHint] = useState('')
  const [hintIndex, setHintIndex] = useState(0)

  // Typewriter placeholder, only while the box is empty.
  useEffect(() => {
    if (prompt) return undefined
    const full = HINTS[hintIndex % HINTS.length]
    let i = 0
    let timer
    const tick = () => {
      i += 1
      setHint(full.slice(0, i))
      if (i < full.length) timer = setTimeout(tick, 32)
      else timer = setTimeout(() => setHintIndex((n) => n + 1), 1800)
    }
    timer = setTimeout(tick, 200)
    return () => clearTimeout(timer)
  }, [hintIndex, prompt])

  const submit = (e) => {
    e.preventDefault()
    try {
      if (prompt.trim()) sessionStorage.setItem(DRAFT_KEY, prompt.trim())
    } catch {
      /* storage unavailable */
    }
    navigate('/login?mode=signup')
  }

  return (
    <section id="cta" className="relative isolate overflow-hidden border-t border-transparent bg-echo py-28 text-white dark:border-border dark:bg-background dark:text-foreground lg:py-36">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_60%_at_50%_100%,rgba(6,53,26,0.55),transparent_70%)] dark:bg-[radial-gradient(ellipse_70%_60%_at_50%_100%,rgba(37,211,102,0.18),transparent_70%)]" />
      <div className="container">
        <h2 className="max-w-[40rem] text-balance text-[clamp(2.25rem,5vw,4rem)] font-[200] leading-[1.02] tracking-[-0.04em]">
          Tell Echo who to call. It takes it from here.
        </h2>
        <form onSubmit={submit} className="mt-10 max-w-[44rem]">
          <label htmlFor="echo-request" className="sr-only">Your request</label>
          <div className="flex flex-col gap-2 rounded-[28px] bg-white p-2 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.5)] dark:bg-card dark:ring-1 dark:ring-border sm:flex-row sm:items-center">
            <input
              id="echo-request"
              value={prompt}
              onChange={(e) => onPromptChange(e.target.value)}
              placeholder={hint}
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent px-5 py-3 text-base text-echo-ink placeholder:text-echo-ink/45 focus:outline-none dark:text-foreground dark:placeholder:text-muted-foreground sm:text-lg"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-echo-ink px-6 py-3 text-base font-semibold text-white transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-echo focus-visible:ring-offset-2 dark:bg-echo dark:text-echo-ink"
            >
              Start with Echo
              <ArrowRight className="size-5" />
            </button>
          </div>
        </form>
        <p className="mt-4 text-sm text-white/80 dark:text-muted-foreground">Sign in with Google. Research is free; you add a card before the first call.</p>
      </div>
    </section>
  )
}
