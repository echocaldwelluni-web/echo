import { useEffect, useRef, useState } from 'react'

import { SectionHeading } from '@/components/landing/SectionHeading'
import { cn } from '@/lib/utils'

const THESES = [
  {
    id: 'chore',
    title: 'Calls are still a daily chore.',
    body: 'Appointments, quotes, and cancellations still take time on the phone.',
  },
  {
    id: 'acts',
    title: 'An assistant gets it done.',
    body: 'Tell Echo the outcome you want. It handles the call and reports back.',
  },
  {
    id: 'access',
    title: 'Calls should work for everyone.',
    body: 'Echo can help when calls are difficult, inaccessible, or hard to fit into the day.',
  },
  {
    id: 'mandate',
    title: 'Trust starts with clear limits.',
    body: 'Echo identifies itself and follows the boundaries you set for every call.',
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
            title="Every call, handled."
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
