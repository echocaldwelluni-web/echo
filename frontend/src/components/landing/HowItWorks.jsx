import { MessageSquare, PhoneCall, Sparkles } from 'lucide-react'

import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const STEPS = [
  {
    icon: MessageSquare,
    step: '01',
    title: 'Tell Echo.',
    copy: 'Say who to call and what you need, in plain language.',
  },
  {
    icon: PhoneCall,
    step: '02',
    title: 'Echo calls.',
    copy: 'It dials, waits on hold, and handles the whole conversation.',
  },
  {
    icon: Sparkles,
    step: '03',
    title: 'You get the answer.',
    copy: 'A clear summary lands the moment the call ends.',
  },
]

export function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-secondary py-24 lg:py-32">
      <div className="container">
        <div className="grid gap-4 sm:grid-cols-3 sm:gap-5">
          {STEPS.map(({ icon: Icon, step, title, copy }) => (
            <Card
              key={step}
              className="group border border-border bg-card text-card-foreground shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-echo/50 hover:shadow-xl hover:shadow-echo/10"
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-2xl bg-accent text-echo-dark ring-1 ring-border transition-colors duration-300 group-hover:bg-echo group-hover:text-echo-ink dark:text-echo">
                    <Icon className="size-5" />
                  </span>
                  <span className="text-sm font-semibold text-muted-foreground">
                    {step}
                  </span>
                </div>
                <CardTitle className="pt-4 tracking-[-0.03em] text-foreground">
                  {title}
                </CardTitle>
                <CardDescription className="text-muted-foreground">
                  {copy}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}
