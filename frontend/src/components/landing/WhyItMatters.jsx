import { useEffect, useState } from 'react'
import { CalendarDays, Check, Clock, MessageCircle, PhoneMissed } from 'lucide-react'

import { prefersReducedMotion } from '@/lib/motion'

import { useInView } from '@/components/landing/useInView'
import { useCountUp, mmss } from '@/components/landing/motionBits'
import { cn } from '@/lib/utils'

/* ------------------------------------------------------------------ */
/* A small live exchange: you ask, Echo calls, the answer comes back     */
/* ------------------------------------------------------------------ */

const EXCHANGES = [
  { ask: 'Move my dentist cleaning to next week.', reply: 'Done. Tuesday at 8 am. Confirmation texted.' },
  { ask: 'Find a plumber who can come today.', reply: 'Hudson Pipe & Drain, 2 to 4 pm. $95 call-out, waived if you book.' },
  { ask: 'Cancel my gym membership.', reply: 'Cancelled. Last bill on the 31st. Confirmation emailed.' },
]

function Exchange({ active }) {
  const [i, setI] = useState(0)
  const [typed, setTyped] = useState('')
  const [phase, setPhase] = useState('typing') // typing | calling | done | out

  useEffect(() => {
    if (!active) return undefined
    if (prefersReducedMotion()) { setTyped(EXCHANGES[0].ask); setPhase('done'); return undefined }
    const { ask } = EXCHANGES[i]
    let n = 0
    const timers = []
    setTyped('')
    setPhase('typing')
    const type = () => {
      n += 1
      setTyped(ask.slice(0, n))
      if (n < ask.length) timers.push(setTimeout(type, 34))
      else {
        timers.push(setTimeout(() => setPhase('calling'), 450))
        timers.push(setTimeout(() => setPhase('done'), 450 + 1500))
        timers.push(setTimeout(() => setPhase('out'), 450 + 1500 + 2800))
        timers.push(setTimeout(() => setI((v) => (v + 1) % EXCHANGES.length), 450 + 1500 + 2800 + 450))
      }
    }
    timers.push(setTimeout(type, 300))
    return () => timers.forEach(clearTimeout)
  }, [active, i])

  const out = phase === 'out'
  return (
    <div className={cn('flex flex-col gap-3 transition-opacity duration-400', out && 'opacity-0')} aria-live="polite">
      {/* you */}
      <div className="self-end rounded-2xl rounded-br-md bg-echo-ink px-4 py-2.5 text-[14.5px] text-white shadow-md dark:bg-echo dark:text-echo-ink">
        {typed}
        {phase === 'typing' && <span className="why-caret ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] bg-current" />}
      </div>

      {/* echo */}
      {(phase === 'calling' || phase === 'done' || out) && (
        <div className="why-pop max-w-[88%] self-start rounded-2xl rounded-bl-md border border-echo/20 bg-white/80 px-4 py-3 text-[14.5px] text-foreground shadow-md backdrop-blur-md dark:border-border dark:bg-card/80">
          {phase === 'calling' ? (
            <span className="flex items-center gap-2 text-muted-foreground">
              <span className="size-2 rounded-full bg-echo problem-blink" />
              Echo is calling
              <span className="why-dots" aria-hidden="true"><i /><i /><i /></span>
            </span>
          ) : (
            <span className="flex items-start gap-2.5">
              <span className="why-pop mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-echo text-echo-ink">
                <Check className="size-3.5" strokeWidth={3} />
              </span>
              {EXCHANGES[i].reply}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* What that buys you                                                   */
/* ------------------------------------------------------------------ */

function HoldToZero({ active }) {
  const v = useCountUp(active, 0, 2200, 1122)
  return <span className="tabular-nums">{mmss(v)}</span>
}

/* The same four cards as "The problem", in the same order, turned around. */
const GAINS = [
  { icon: Clock, label: 'The waiting', before: '18:42', after: (a) => <HoldToZero active={a} />, copy: 'Echo waits on hold. You never do.' },
  { icon: MessageCircle, label: 'The explaining', before: 'Again?', after: () => 'Once', copy: 'Tell Echo one time. It handles every retelling.' },
  { icon: CalendarDays, label: 'The timing', before: '9\u20135', after: () => 'Any hour', copy: 'Ask at 11 pm. Echo calls when they open.' },
  { icon: PhoneMissed, label: 'The uncertainty', before: 'What now?', after: () => 'Answered', copy: 'One summary: the answer, the price, the next step.' },
]

function Gain({ gain, index, active }) {
  const Icon = gain.icon
  const delay = active ? `${index * 120}ms` : '0ms'
  const flip = active ? `${700 + index * 160}ms` : '0ms'
  return (
    <li
      className={cn('problem-card flex h-full flex-col rounded-3xl border border-echo/15 bg-white/70 p-6 backdrop-blur-md dark:border-border dark:bg-card/70', active && 'is-in')}
      style={{ transitionDelay: delay }}
    >
      <p className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-echo-dark dark:text-echo">
        <Icon className="size-4" />
        {gain.label}
      </p>

      {/* the old number leaves, the new one arrives */}
      <div className="relative mt-4 h-[2.4rem] overflow-hidden">
        <p
          className={cn('why-before hero-display absolute inset-0 whitespace-nowrap text-[2.4rem] leading-none tracking-[-0.03em] text-muted-foreground/60 line-through decoration-echo/60 decoration-2', active && 'is-in')}
          style={{ transitionDelay: flip }}
        >
          {gain.before}
        </p>
        <p
          className={cn('why-after hero-display absolute inset-0 whitespace-nowrap text-[2.4rem] leading-none tracking-[-0.03em] text-foreground', active && 'is-in')}
          style={{ transitionDelay: flip }}
        >
          {gain.after(active)}
        </p>
      </div>

      <p className="mt-auto pt-5 text-[15.5px] font-medium leading-snug text-foreground">{gain.copy}</p>
    </li>
  )
}

/* ------------------------------------------------------------------ */

export function WhyItMatters() {
  const [headRef, headIn] = useInView({ threshold: 0.25 })
  const [gridRef, gridIn] = useInView({ threshold: 0.15 })

  return (
    <section id="why" className="relative overflow-hidden bg-transparent pb-24 pt-12 lg:pb-32 lg:pt-16">
      <div aria-hidden="true" className="problem-blob pointer-events-none absolute -right-[10%] top-[20%] -z-10 size-[44vw] rounded-full bg-[radial-gradient(circle,rgba(37,211,102,0.14),transparent_65%)] blur-3xl" />

      <div className="container relative">
        <div ref={headRef} className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-16">
          <div className={cn('reveal max-w-[40rem]', headIn && 'is-in')}>
            <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-3.5 py-1.5 text-sm text-foreground">
              <span className={cn('size-2 rounded-full bg-echo', headIn && 'problem-blink')} />
              Why it matters
            </span>
            <h2 className="mt-6 text-balance text-[clamp(2rem,4.2vw,3.5rem)] font-[300] leading-[1.05] tracking-[-0.035em] text-foreground">
              Hand it to Echo. Get your afternoon back.
            </h2>
            <p className="mt-5 max-w-[32rem] text-[17px] leading-relaxed text-muted-foreground sm:text-lg">
              You say what you need. Echo makes the call and comes back with the answer.
            </p>
          </div>

          <div className={cn('problem-card mx-auto w-full max-w-[400px] lg:ml-auto', headIn && 'is-in')} style={{ transitionDelay: '500ms' }}>
            <Exchange active={headIn} />
          </div>
        </div>

        <ol ref={gridRef} className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {GAINS.map((g, i) => <Gain key={g.label} gain={g} index={i} active={gridIn} />)}
        </ol>
      </div>
    </section>
  )
}
