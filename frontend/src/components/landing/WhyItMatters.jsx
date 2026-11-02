import { useEffect, useRef, useState } from 'react'

import { SectionHeading } from '@/components/landing/SectionHeading'
import { cn } from '@/lib/utils'

const THESES = [
  {
    id: 'chore',
    title: 'The phone call is the last chore that never got easier.',
    body: 'Everything else moved to a screen and got faster. The call did not. Yet the most consequential small things in a life still happen on it: the appointment, the quote, the cancellation.',
  },
  {
    id: 'acts',
    title: 'A tool waits. An assistant acts.',
    body: 'For forty years software has been something you operate. An assistant turns that around: you describe the outcome, it does the work, and it comes back to tell you what happened. That only holds if it can account for what it did.',
  },
  {
    id: 'access',
    title: 'Not everyone can make the call.',
    body: 'For some people a call is effortless. For others it is a wall: the phone-averse, the second-language speaker, the hard of hearing, the person working through every office hour. When an assistant can make the call, a basic part of daily life becomes evenly available.',
  },
  {
    id: 'mandate',
    title: 'Speaking for someone has a price: honesty, and limits.',
    body: 'The person who answers deserves to know they are talking to an assistant. The person it speaks for deserves to set the limits: what it may say, how long it may talk, when it must stop and ask. Those limits are what make handing anything over safe at all.',
  },
]

/** A sticky chapter list on the left; theses reveal on the right as you scroll. */
export function WhyItMatters() {
  const [active, setActive] = useState(0)
  const refs = useRef([])

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const i = Number(e.target.dataset.index)
            setActive(i)
            e.target.classList.add('is-in')
          }
        })
      },
      { rootMargin: '-40% 0px -45% 0px', threshold: 0 }
    )
    refs.current.forEach((el) => el && io.observe(el))
    return () => io.disconnect()
  }, [])

  const jump = (i) => refs.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'center' })

  return (
    <section id="why" className="bg-background py-28 lg:py-40">
      <div className="container grid gap-12 lg:grid-cols-[1fr_1.35fr] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHeading
            title="Why an assistant, and why everywhere."
            lead="Echo begins with the phone. The reasons it should exist are bigger than that."
          />
          <ol className="mt-10 hidden gap-1 lg:grid" aria-label="Chapters">
            {THESES.map((t, i) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => jump(i)}
                  aria-current={active === i ? 'true' : undefined}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-echo',
                    active === i ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <span
                    className={cn(
                      'h-px w-6 shrink-0 transition-all duration-300',
                      active === i ? 'w-10 bg-echo' : 'bg-border'
                    )}
                  />
                  <span className="truncate">{t.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-24 lg:space-y-32">
          {THESES.map((t, i) => (
            <article
              key={t.id}
              ref={(el) => (refs.current[i] = el)}
              data-index={i}
              className="reveal max-w-[40rem] scroll-mt-32"
            >
              <h3 className="text-balance text-[clamp(1.5rem,2.6vw,2.125rem)] font-[300] leading-[1.15] tracking-[-0.025em] text-foreground">
                {t.title}
              </h3>
              <p className="mt-5 text-[17px] leading-[1.7] text-muted-foreground">{t.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
