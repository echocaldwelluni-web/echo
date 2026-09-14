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
    <section id="how-it-works" className="container py-20 lg:py-28">
      <div className="grid gap-4 sm:grid-cols-3 sm:gap-5">
        {STEPS.map(({ icon: Icon, step, title, copy }) => (
          <Card
            key={step}
            className="group border-border/80 transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10"
          >
            <CardHeader>
              <div className="flex items-center justify-between">
                <span className="grid size-11 place-items-center rounded-2xl bg-accent text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon className="size-5" />
                </span>
                <span className="text-sm font-semibold text-muted-foreground">
                  {step}
                </span>
              </div>
              <CardTitle className="pt-4 tracking-[-0.03em]">{title}</CardTitle>
              <CardDescription className="text-muted-foreground">
                {copy}
              </CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
    </section>
  )
}
