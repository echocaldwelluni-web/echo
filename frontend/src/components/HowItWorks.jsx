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
    <section id="how-it-works" className="relative py-20 lg:py-28">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-full bg-[radial-gradient(80%_50%_at_50%_0%,rgba(64,162,108,0.18),transparent_52%),linear-gradient(180deg,#0b1d18_0%,#081811_100%)] dark:bg-[radial-gradient(80%_50%_at_50%_0%,rgba(64,162,108,0.18),transparent_52%),linear-gradient(180deg,#0b1d18_0%,#081811_100%)]" />
      <div className="container">
        <div className="grid gap-4 sm:grid-cols-3 sm:gap-5">
          {STEPS.map(({ icon: Icon, step, title, copy }) => (
            <Card
              key={step}
              className="group border border-border/80 bg-card text-card-foreground shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10 dark:border-[#1f453b]/80 dark:bg-[#0d201c]/80 dark:text-[#edf9f1] dark:shadow-[0_0_0_1px_rgba(134,214,171,0.08)] dark:hover:border-[#4fa67b]/50 dark:hover:shadow-emerald-900/20"
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-2xl bg-accent text-primary ring-1 ring-border transition-colors duration-300 group-hover:bg-primary group-hover:text-primary-foreground dark:bg-[#13362d] dark:text-[#d4f9e3] dark:ring-[#2b5749] dark:group-hover:bg-[#1b483d] dark:group-hover:text-[#ecfff3]">
                    <Icon className="size-5" />
                  </span>
                  <span className="text-sm font-semibold text-muted-foreground dark:text-[#cfe7db]">
                    {step}
                  </span>
                </div>
                <CardTitle className="pt-4 tracking-[-0.03em] text-foreground dark:text-[#f2faf5]">
                  {title}
                </CardTitle>
                <CardDescription className="text-muted-foreground dark:text-[#d5e8df]">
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
