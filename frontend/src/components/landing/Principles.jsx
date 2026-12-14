import { useState } from 'react'
import { Check, FileText, MessageSquareQuote, TimerReset, X } from 'lucide-react'

import { SectionHeading } from '@/components/landing/SectionHeading'
import { cn } from '@/lib/utils'

const SHORTLIST = [
  { name: 'Hudson Pipe & Drain', note: 'Open now · 0.4 mi' },
  { name: 'Riverline Plumbing', note: 'Same-day · 0.9 mi' },
  { name: 'A&M Emergency Plumbing', note: 'Dispatch fee · 2.1 mi' },
]

const TRANSCRIPT = [
  { who: 'echo', text: 'Can someone come out today?' },
  { who: 'biz', text: 'Between two and four, yes.' },
  { who: 'echo', text: 'Please hold that window.' },
]

/** What a good assistant owes the person it speaks for, each with a small working example. */
export function Principles() {
  const [minutes, setMinutes] = useState(3)
  const [showTranscript, setShowTranscript] = useState(false)
  const [decisions, setDecisions] = useState({})

  const approved = SHORTLIST.filter((b) => decisions[b.name] === 'yes').length
  const decided = Object.keys(decisions).length

  return (
    <section id="principles" className="relative bg-secondary/70 py-28 backdrop-blur-[2px] lg:py-40">
      <div className="container">
        <SectionHeading
          title="What an assistant owes the person it speaks for."
          lead="Four commitments, built in rather than written down."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <Card icon={FileText} title="Tell you exactly what it said">
            <p className="text-muted-foreground">
              Anything said in your name is yours to read, word for word.
            </p>
            <button
              type="button"
              onClick={() => setShowTranscript((v) => !v)}
              aria-expanded={showTranscript}
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-echo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-echo"
            >
              {showTranscript ? 'Hide the transcript' : 'Read the transcript'}
            </button>
            <div className={cn('grid transition-[grid-template-rows] duration-300', showTranscript ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
              <div className="overflow-hidden">
                <ul className="mt-4 space-y-2">
                  {TRANSCRIPT.map((l, i) => (
                    <li key={i} className={cn('flex', l.who === 'echo' ? 'justify-end' : 'justify-start')}>
                      <span
                        className={cn(
                          'rounded-2xl px-3 py-1.5 text-sm',
                          l.who === 'echo' ? 'rounded-br-md bg-echo text-echo-ink' : 'rounded-bl-md bg-secondary text-foreground dark:bg-accent'
                        )}
                      >
                        {l.text}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Card>

          <Card icon={TimerReset} title="Know when to stop">
            <p className="text-muted-foreground">
              You set the longest a call can run.
            </p>
            <label className="mt-5 block">
              <span className="flex items-baseline justify-between text-sm font-semibold text-foreground">
                Longest call
                <span className="text-2xl font-light tabular-nums tracking-tight">{minutes}:00</span>
              </span>
              <input
                type="range"
                min="1"
                max="5"
                step="1"
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
                className="echo-range mt-3 w-full"
              />
            </label>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary dark:bg-accent">
              <div className="h-full rounded-full bg-echo transition-[width] duration-300" style={{ width: `${(minutes / 5) * 100}%` }} />
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              At {minutes}:00 Echo wraps up and hangs up.
            </p>
          </Card>

          <Card icon={Check} title="Ask before it acts in your name">
            <p className="text-muted-foreground">
              Echo only calls the places you keep.
            </p>
            <ul className="mt-4 space-y-2">
              {SHORTLIST.map((b) => {
                const d = decisions[b.name]
                return (
                  <li
                    key={b.name}
                    className={cn(
                      'flex items-center gap-3 rounded-2xl border px-3 py-2 transition-all duration-300',
                      d === 'no' && 'opacity-40 grayscale',
                      d === 'yes' ? 'border-echo/60 bg-echo/10' : 'border-border bg-background'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className={cn('truncate text-sm font-medium text-foreground', d === 'no' && 'line-through')}>{b.name}</div>
                      <div className="text-xs text-muted-foreground">{b.note}</div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Keep ${b.name}`}
                      onClick={() => setDecisions((p) => ({ ...p, [b.name]: 'yes' }))}
                      className={cn('grid size-8 place-items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-echo', d === 'yes' ? 'border-echo bg-echo text-echo-ink' : 'border-border text-muted-foreground hover:border-echo hover:text-echo')}
                    >
                      <Check className="size-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Drop ${b.name}`}
                      onClick={() => setDecisions((p) => ({ ...p, [b.name]: 'no' }))}
                      className={cn('grid size-8 place-items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-echo', d === 'no' ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:border-foreground hover:text-foreground')}
                    >
                      <X className="size-4" />
                    </button>
                  </li>
                )
              })}
            </ul>
            <p className="mt-4 text-sm font-medium text-foreground" aria-live="polite">
              {decided === 0
                ? 'Echo is waiting for your say-so.'
                : approved === 0
                  ? 'Echo will not call anyone yet.'
                  : `Echo will call ${approved} ${approved === 1 ? 'place' : 'places'}.`}
            </p>
          </Card>

          <Card icon={MessageSquareQuote} title="Never pretend to be you">
            <p className="text-muted-foreground">
              Every call opens the same way.
            </p>
            <blockquote className="mt-5 rounded-2xl border border-echo/40 bg-echo/10 p-4 text-[15px] leading-relaxed text-foreground">
              “Hi, this is Echo, an assistant calling on behalf of one of your customers. Is now a good time?”
            </blockquote>
          </Card>
        </div>
      </div>
    </section>
  )
}

function Card({ icon: Icon, title, children }) {
  return (
    <div className="rounded-3xl border border-border bg-card p-6 text-[15px] sm:p-8">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-2xl bg-echo/15 text-echo-dark dark:text-echo">
          <Icon className="size-5" />
        </span>
        <h3 className="text-lg font-semibold tracking-tight text-foreground">{title}</h3>
      </div>
      <div className="mt-4">{children}</div>
    </div>
  )
}
