import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { animate, createScope, stagger, utils } from 'animejs'
import { ArrowRight, PlayCircle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { CallScene } from '@/components/landing/CallScene'
import { PromptMarquee } from '@/components/landing/PromptMarquee'
import { prefersReducedMotion } from '@/lib/motion'
import { useTheme } from '@/theme'

export function Hero({ onPick }) {
  const root = useRef(null)
  const tilt = useRef(null)
  const { isDark } = useTheme()

  useEffect(() => {
    if (prefersReducedMotion()) return undefined
    const scope = createScope({ root }).add(() => {
      utils.set('[data-reveal]', { opacity: 0 })
      animate('[data-reveal]', {
        opacity: [0, 1],
        y: [22, 0],
        duration: 900,
        delay: stagger(110, { start: 120 }),
        ease: 'out(4)',
      })
    })
    return () => scope.revert()
  }, [])

  const onPointerMove = (e) => {
    const el = tilt.current
    if (!el || prefersReducedMotion()) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    el.style.setProperty('--tilt-y', `${x * 8}deg`)
    el.style.setProperty('--tilt-x', `${-y * 8}deg`)
  }

  const onPointerLeave = () => {
    const el = tilt.current
    if (!el) return
    el.style.setProperty('--tilt-y', '0deg')
    el.style.setProperty('--tilt-x', '0deg')
  }

  return (
    <section
      id="top"
      ref={root}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className={`relative flex min-h-svh flex-col overflow-hidden pt-16 transition-colors duration-300 ${
        isDark ? 'bg-background' : 'bg-echo'
      }`}
    >
      <div
        className={`pointer-events-none absolute inset-0 ${
          isDark
            ? 'bg-[radial-gradient(ellipse_80%_55%_at_50%_0%,rgba(52,123,97,0.2),transparent_62%),linear-gradient(180deg,transparent_30%,rgba(4,17,13,0.92)_100%)]'
            : 'bg-[radial-gradient(ellipse_80%_55%_at_50%_0%,rgba(255,255,255,0.16),transparent_62%),linear-gradient(180deg,transparent_40%,rgba(6,53,26,0.55)_100%)]'
        }`}
      />

      <div className="container relative flex flex-1 flex-col justify-center py-12 lg:py-16">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-10">
          <div className="relative z-10 max-w-[32rem]">
            <h1
              data-reveal
              className={`text-balance text-[clamp(2.75rem,5.6vw,4.5rem)] font-[100] leading-[1.02] tracking-[-0.04em] ${
                isDark ? 'text-foreground' : 'text-white'
              }`}
            >
              Echo makes the calls, so you don&rsquo;t have to.
            </h1>

            <p
              data-reveal
              className={`mt-6 max-w-[26rem] text-lg leading-relaxed ${
                isDark ? 'text-muted-foreground' : 'text-white/85'
              }`}
            >
              Tell Echo who to call and what you need. It makes the call, then tells you how it went.
            </p>

            <div data-reveal className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button variant="onEcho" size="lg" className="group" asChild>
                <Link to="/login?mode=signup">
                  Try Echo
                  <ArrowRight className="transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </Button>
              <Button variant="ghostOnEcho" size="lg" className="group" asChild>
                <a href="#demo">
                  <PlayCircle className="transition-transform duration-200 group-hover:scale-110" />
                  Watch it make a call
                </a>
              </Button>
            </div>
          </div>

          <div data-reveal className="mx-auto w-full max-w-[400px] lg:ml-auto lg:max-w-[440px]">
            <div ref={tilt} className="hero-tilt">
              <CallScene />
            </div>
          </div>
        </div>
      </div>

      <div
        data-reveal
        className={`relative z-10 border-t py-5 ${isDark ? 'border-border' : 'border-white/20'}`}
      >
        <PromptMarquee onPick={onPick} onHero rows={1} />
      </div>
    </section>
  )
}
