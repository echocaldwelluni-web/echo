import { useEffect, useRef, useState } from 'react'
import { animate, createScope, stagger, utils } from 'animejs'
import { ArrowRight, MoonStar, PlayCircle, SunMedium } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CallScene } from '@/components/CallScene'
import { prefersReducedMotion } from '@/lib/motion'

export function Hero() {
  const root = useRef(null)
  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') return 'light'

    const storedTheme = window.localStorage.getItem('echo-theme')
    if (storedTheme) return storedTheme

    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    document.documentElement.style.colorScheme = theme
    window.localStorage.setItem('echo-theme', theme)
  }, [theme])

  useEffect(() => {
    if (prefersReducedMotion()) return

    const scope = createScope({ root }).add(() => {
      utils.set('[data-reveal]', { opacity: 0 })

      animate('[data-reveal]', {
        opacity: [0, 1],
        y: [26, 0],
        filter: ['blur(6px)', 'blur(0px)'],
        duration: 900,
        delay: stagger(110, { start: 120 }),
        ease: 'out(4)',
      })
    })

    return () => scope.revert()
  }, [])

  const isDark = theme === 'dark'

  return (
    <section
      ref={root}
      className={`relative flex min-h-svh flex-col overflow-hidden transition-colors duration-300 ${
        isDark ? 'bg-[#071711]' : 'bg-echo'
      }`}
    >
      {/* depth under the spiral: light at the top, deep green pooling below */}
      <div
        className={`pointer-events-none absolute inset-0 ${
          isDark
            ? 'bg-[radial-gradient(ellipse_80%_55%_at_50%_0%,rgba(52,123,97,0.2),transparent_62%),linear-gradient(180deg,transparent_30%,rgba(4,17,13,0.92)_100%)]'
            : 'bg-[radial-gradient(ellipse_80%_55%_at_50%_0%,rgba(255,255,255,0.16),transparent_62%),linear-gradient(180deg,transparent_40%,rgba(6,53,26,0.55)_100%)]'
        }`}
      />
      <div className="hero-grid pointer-events-none absolute inset-0 opacity-60" />

      <div className="container relative flex flex-1 flex-col">
        <nav className="relative z-20 flex items-center justify-between gap-4 py-8">
          <span
            className={`flex items-center gap-2.5 text-xl font-semibold tracking-tight ${
              isDark ? 'text-[#edf7f1]' : 'text-white'
            }`}
          >
            <span
              className={`grid size-8 place-items-center rounded-full ring-1 ${
                isDark ? 'bg-[#0d1d1a]/80 ring-[#2a4d45]' : 'bg-white/20 ring-white/40'
              }`}
            >
              <span className={`size-2.5 rounded-full ${isDark ? 'bg-[#aef3c7]' : 'bg-white'}`} />
            </span>
            Echo
          </span>

          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghostOnEcho"
              size="sm"
              className="gap-2"
              aria-label="Toggle dark mode"
              onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
            >
              {theme === 'dark' ? (
                <SunMedium className="size-4" />
              ) : (
                <MoonStar className="size-4" />
              )}
              {theme === 'dark' ? 'Light' : 'Dark'}
            </Button>

            <Button type="button" variant="ghostOnEcho" size="sm">
              Login
            </Button>
          </div>
        </nav>

        <div className="grid flex-1 items-center gap-12 pb-14 sm:gap-14 lg:grid-cols-2 lg:gap-12 lg:pb-16">
          {/* text sits above the field, which spans the whole section */}
          <div className="relative z-10 max-w-[34rem]">
            <Badge variant="onEcho" data-reveal>
              Your personal AI calling agent
            </Badge>

            <h1
              data-reveal
              className={`mt-7 text-balance text-[clamp(2.5rem,5.2vw,4.25rem)] font-[100] leading-[1.02] tracking-[-0.04em] ${
                isDark ? 'text-[#f1faf5]' : 'text-white'
              }`}
            >
              Echo makes the calls, so you don&rsquo;t have to.
            </h1>

            <p
              data-reveal
              className={`mt-6 max-w-[30rem] text-[17px] leading-relaxed sm:text-lg ${
                isDark ? 'text-[#dfeae4]/90' : 'text-white/85'
              }`}
            >
              Whether it&rsquo;s booking an appointment, calling a business, or
              handling everyday tasks, Echo speaks for you and gets things done.
            </p>

            <div
              data-reveal
              className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4"
            >
              <Button variant="onEcho" size="lg" className="group" asChild>
                <a href="#how-it-works">
                  Try Echo
                  <ArrowRight className="transition-transform duration-200 group-hover:translate-x-1" />
                </a>
              </Button>
              <Button variant="ghostOnEcho" size="lg" className="group" asChild>
                <a href="#how-it-works">
                  <PlayCircle className="transition-transform duration-200 group-hover:scale-110" />
                  See how it works
                </a>
              </Button>
            </div>
          </div>

          <div data-reveal>
            <CallScene />
          </div>
        </div>
      </div>
    </section>
  )
}
