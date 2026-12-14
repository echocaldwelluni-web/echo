import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

import { SectionHeading } from '@/components/landing/SectionHeading'
import { cn } from '@/lib/utils'

const QA = [
  {
    q: 'Can Echo call a number I already have?',
    a: 'Yes. Give it the number and the job. If you don\'t know who to call, Echo finds the right places first and lets you choose.',
  },
  {
    q: 'Does Echo say it is an AI on the call?',
    a: 'Yes, every time, before anything else. It never pretends to be you.',
  },
  {
    q: 'Can I read what was said?',
    a: 'Every call produces a transcript and a short summary, yours the moment the call ends.',
  },
  {
    q: 'How long can a call run?',
    a: 'As long as you allow. You set a cap in minutes, and at the cap Echo wraps up and hangs up.',
  },
]

export function Faq() {
  const [open, setOpen] = useState(0)

  return (
    <section id="faq" className="relative bg-transparent py-28 lg:py-40">
      <div className="container grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <SectionHeading title="Before you let it make a call." />

        <ul className="divide-y divide-border rounded-3xl border border-border bg-card">
          {QA.map((item, i) => {
            const on = open === i
            return (
              <li key={item.q}>
                <button
                  type="button"
                  aria-expanded={on}
                  onClick={() => setOpen(on ? -1 : i)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-base font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-echo sm:px-8"
                >
                  {item.q}
                  <ChevronDown className={cn('size-5 shrink-0 text-muted-foreground transition-transform duration-300', on && 'rotate-180 text-echo')} />
                </button>
                <div className={cn('grid transition-[grid-template-rows] duration-300', on ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                  <div className="overflow-hidden">
                    <p className="px-6 pb-6 text-[15px] leading-relaxed text-muted-foreground sm:px-8">{item.a}</p>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
