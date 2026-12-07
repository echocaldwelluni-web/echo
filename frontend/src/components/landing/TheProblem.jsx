import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Clock, HelpCircle, MessageCircle, PhoneMissed, RefreshCw } from 'lucide-react'

import { useInView } from '@/components/landing/useInView'
import { prefersReducedMotion } from '@/lib/motion'
import { cn } from '@/lib/utils'

/* ------------------------------------------------------------------ */
/* Small helpers                                                        */
/* ------------------------------------------------------------------ */

/** Splits a line into words that rise in one after another. */
function Words({ text, active, from = 0, step = 60, className }) {
  return text.split(' ').map((w, i) => (
    <span key={i} className="inline-block overflow-hidden align-bottom">
      <span
        className={cn('problem-word inline-block', active && 'is-in', className)}
        style={{ transitionDelay: `${from + i * step}ms` }}
      >
        {w}&nbsp;
      </span>
    </span>
  ))
}

function useCountUp(active, target, ms = 1600) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (!active) return undefined
    if (prefersReducedMotion()) { setV(target); return undefined }
    const start = performance.now()
    let raf = 0
    const tick = (now) => {
      const p = Math.min(1, (now - start) / ms)
      setV(Math.round((1 - Math.pow(1 - p, 3)) * target))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [active, target, ms])
  return v
}

const mmss = (secs) => `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`

/** A small live pill: the hold that never ends. */
function OnHold({ active }) {
  const [t, setT] = useState(0)
  useEffect(() => {
    if (!active || prefersReducedMotion()) return undefined
    const start = performance.now()
    const id = setInterval(() => setT(Math.floor((performance.now() - start) / 1000)), 1000)
    return () => clearInterval(id)
  }, [active])
  return (
    <div className="mt-5 inline-flex items-center gap-3 rounded-full border border-echo/25 bg-white/70 py-2 pl-3 pr-4 text-sm backdrop-blur-md dark:border-border dark:bg-card/70">
      <span className={cn('size-2 rounded-full bg-echo', active && 'problem-blink')} />
      <span className="text-foreground">Still on hold</span>
      <span className="tabular-nums text-muted-foreground">{mmss(t)}</span>
      <span className="flex h-4 items-end gap-[2px]" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} className="problem-wave w-[2px] rounded-full bg-echo/60" style={{ height: `${40 + (i * 23) % 60}%`, animationDelay: `${i * 130}ms`, animationPlayState: active ? 'running' : 'paused' }} />
        ))}
      </span>
    </div>
  )
}


/* ------------------------------------------------------------------ */
/* The four pain points                                                 */
/* ------------------------------------------------------------------ */

function WaitingStat({ active }) {
  return <span className="tabular-nums">{mmss(useCountUp(active, 1122))}</span>
}

const PAINS = [
  {
    id: 'waiting',
    icon: Clock,
    label: 'The waiting',
    stat: (a) => <WaitingStat active={a} />,
    copy: 'Minutes spent listening to hold music.',
    art: (a) => (
      <div className="flex h-10 items-end gap-[3px]" aria-hidden="true">
        {Array.from({ length: 11 }, (_, i) => (
          <span
            key={i}
            className="problem-wave w-[3px] rounded-full bg-echo-dark/40 dark:bg-echo/50"
            style={{ height: `${35 + ((i * 29) % 60)}%`, animationDelay: `${(i % 4) * 150}ms`, animationPlayState: a ? 'running' : 'paused' }}
          />
        ))}
      </div>
    ),
  },
  {
    id: 'explaining',
    icon: MessageCircle,
    label: 'The explaining',
    stat: () => 'Again?',
    copy: 'Repeating your name, details and situation.',
    art: (a) => (
      <RefreshCw className={cn('size-10 text-echo-dark/35 dark:text-echo/40', a && 'problem-spin')} aria-hidden="true" />
    ),
  },
  {
    id: 'timing',
    icon: CalendarDays,
    label: 'The timing',
    stat: () => '9–5',
    copy: 'Businesses are open when you’re busy.',
    art: (a) => (
      <div className="w-24 sm:w-28" aria-hidden="true">
        <div className="relative h-2 rounded-full bg-secondary">
          <span className="absolute inset-y-0 left-[37%] w-[33%] rounded-full bg-echo/50" />
          <span className={cn('absolute -top-1 size-4 -translate-x-1/2 rounded-full border-2 border-white bg-echo-ink shadow dark:border-card dark:bg-echo', a && 'problem-you')} />
        </div>
        <div className="mt-1.5 flex justify-between text-[10px] text-muted-foreground">
          <span>6am</span><span className="text-echo-dark dark:text-echo">open 9–5</span><span>10pm</span>
        </div>
      </div>
    ),
  },
  {
    id: 'uncertainty',
    icon: PhoneMissed,
    label: 'The uncertainty',
    stat: () => 'What now?',
    copy: 'No answer, unclear instructions, another follow-up.',
    art: (a) => (
      <HelpCircle className={cn('size-10 text-echo-dark/35 dark:text-echo/40', a && 'problem-float')} aria-hidden="true" />
    ),
  },
]

const STEP = 520 // ms between moments appearing along the line

function PainCard({ pain, index, active }) {
  const Icon = pain.icon
  const ref = useRef(null)
  const onMove = (e) => {
    const r = ref.current.getBoundingClientRect()
    ref.current.style.setProperty('--mx', `${e.clientX - r.left}px`)
    ref.current.style.setProperty('--my', `${e.clientY - r.top}px`)
  }
  const delay = active ? `${300 + index * STEP}ms` : '0ms'
  return (
    <li className="h-full">
      <article
        ref={ref}
        onPointerMove={onMove}
        className={cn(
          'problem-card group relative flex h-full flex-col overflow-hidden rounded-3xl border border-echo/15 bg-white/70 p-6 backdrop-blur-md transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-echo/50 hover:shadow-xl hover:shadow-echo/10 dark:border-border dark:bg-card/70',
          active && 'is-in'
        )}
        style={{ transitionDelay: delay }}
      >
        <span aria-hidden="true" className="problem-spot pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        <div className="relative flex flex-1 flex-col">
          <div className="flex items-start justify-between gap-4">
            <p className="flex items-center gap-2 pt-1 text-[13px] font-semibold uppercase tracking-[0.08em] text-echo-dark dark:text-echo">
              <Icon className="size-4" />
              {pain.label}
            </p>
            <div className="shrink-0">{pain.art(active)}</div>
          </div>
          <p className="hero-display mt-4 whitespace-nowrap text-[2.4rem] leading-none tracking-[-0.03em] text-foreground">
            {pain.stat(active)}
          </p>
          <p className="mt-auto pt-5 text-[15.5px] font-medium leading-snug text-foreground">{pain.copy}</p>
        </div>
      </article>
    </li>
  )
}

/* ------------------------------------------------------------------ */
/* The section                                                          */
/* ------------------------------------------------------------------ */

export function TheProblem() {
  const [headRef, headIn] = useInView({ threshold: 0.25 })
  const [gridRef, gridIn] = useInView({ threshold: 0.15 })

  return (
    <section id="problem" className="relative isolate overflow-hidden bg-background pb-24 pt-8 lg:pb-32 lg:pt-12">
      {/* ambient: a soft wash that carries on from the demo, plus two drifting blobs */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(37,211,102,0.06),transparent_30%)]" />
      <div aria-hidden="true" className="problem-blob pointer-events-none absolute -left-[10%] top-[10%] -z-10 size-[42vw] rounded-full bg-[radial-gradient(circle,rgba(37,211,102,0.16),transparent_65%)] blur-3xl" />
      <div aria-hidden="true" className="problem-blob problem-blob--b pointer-events-none absolute -right-[12%] bottom-[5%] -z-10 size-[48vw] rounded-full bg-[radial-gradient(circle,rgba(37,211,102,0.14),transparent_65%)] blur-3xl" />

      <div className="container relative">
        <div ref={headRef} className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:gap-16">
          <div>
            <span className={cn('problem-word inline-flex items-center gap-2 rounded-full bg-secondary px-3.5 py-1.5 text-sm text-foreground', headIn && 'is-in')}>
              <span className={cn('size-2 rounded-full bg-echo', headIn && 'problem-blink')} />
              The problem
            </span>
            <h2 className="mt-6 text-balance text-[clamp(2rem,4.2vw,3.5rem)] font-[300] leading-[1.05] tracking-[-0.035em] text-foreground">
              <span className="block">
                <Words text="The problem isn’t making the call." active={headIn} from={120} />
              </span>
              <span className="block text-foreground/70">
                <Words text="It’s everything that comes with it." active={headIn} from={520} />
              </span>
            </h2>
          </div>

          <div className={cn('problem-card lg:pb-2', headIn && 'is-in')} style={{ transitionDelay: '700ms' }}>
            <p className="max-w-[26rem] text-[17px] leading-relaxed text-muted-foreground">
              A simple request turns into an afternoon of waiting, explaining, following up and starting over.
            </p>
            <OnHold active={headIn} />
          </div>
        </div>

        <div ref={gridRef} className="relative mt-12 lg:mt-20">
          <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {PAINS.map((p, i) => <PainCard key={p.id} pain={p} index={i} active={gridIn} />)}
          </ol>

          {/* section close: a rule that draws out from the middle, with the last word on it */}
          <div className="mt-16 flex items-center gap-5 lg:mt-20" style={{ transitionDelay: gridIn ? `${300 + 4 * STEP}ms` : '0ms' }}>
            <span aria-hidden="true" className={cn('problem-rule h-px flex-1 origin-right bg-gradient-to-l from-echo/60 to-transparent', gridIn && 'is-in')} style={{ transitionDelay: gridIn ? `${300 + 4 * STEP}ms` : '0ms' }} />
            <p className={cn('problem-word shrink-0 text-center text-[15px] text-muted-foreground', gridIn && 'is-in')} style={{ transitionDelay: gridIn ? `${300 + 4 * STEP}ms` : '0ms' }}>
              An afternoon gone, and still no answer.
            </p>
            <span aria-hidden="true" className={cn('problem-rule h-px flex-1 origin-left bg-gradient-to-r from-echo/60 to-transparent', gridIn && 'is-in')} style={{ transitionDelay: gridIn ? `${300 + 4 * STEP}ms` : '0ms' }} />
          </div>
        </div>
      </div>
    </section>
  )
}
