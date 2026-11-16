import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, MoonStar, SunMedium, X } from 'lucide-react'

import { useTheme } from '@/theme'
import { cn } from '@/lib/utils'

const LINKS = [
  { href: '#demo', label: 'Watch it work' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#why', label: 'Why it matters' },
  { href: '#principles', label: 'Principles' },
  { href: '#faq', label: 'Questions' },
]

/**
 * Always-visible top bar. Transparent with white text while it sits on the
 * hero, then a frosted bar once the page scrolls. Includes the theme
 * switch, section links (a menu on small screens) and sign-in.
 */
export function TopBar() {
  const { isDark, toggle } = useTheme()
  const [scrolled, setScrolled] = useState(false)
  const [progress, setProgress] = useState(0)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const doc = document.documentElement
        const max = doc.scrollHeight - window.innerHeight
        setScrolled(window.scrollY > 24)
        setProgress(max > 0 ? Math.min(1, window.scrollY / max) : 0)
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const onHero = !scrolled && !open
  const textClass = onHero && isDark ? 'text-white' : 'text-foreground'
  const mutedClass = onHero && isDark ? 'text-white/75 hover:text-white' : 'text-muted-foreground hover:text-foreground'

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div
        className={cn(
          'transition-colors duration-300',
          onHero
            ? 'border-b border-transparent bg-transparent'
            : 'border-b border-border/70 bg-background/85 backdrop-blur-md'
        )}
      >
        <div className="container flex h-16 items-center gap-6">
          <a href="#top" className={cn('flex items-center gap-2.5 text-lg font-semibold tracking-tight', textClass)}>
            <span
              className={cn(
                'grid size-7 place-items-center rounded-full ring-1',
                onHero && isDark ? 'bg-white/20 ring-white/40' : 'bg-echo/15 ring-echo/40'
              )}
            >
              <span className={cn('size-2 rounded-full', onHero && isDark ? 'bg-white' : 'bg-echo')} />
            </span>
            Echo
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium lg:flex" aria-label="Page">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} className={cn('transition-colors', mutedClass)}>
                {l.label}
              </a>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={toggle}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className={cn(
                'inline-flex h-9 items-center gap-2 rounded-full border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-echo',
                onHero
                  ? isDark ? 'border-white/35 bg-white/10 text-white hover:bg-white/20' : 'border-echo-ink/20 bg-white/80 text-echo-ink hover:bg-echo/10'
                  : 'border-border bg-card text-foreground hover:border-echo'
              )}
            >
              {isDark ? <SunMedium className="size-4" /> : <MoonStar className="size-4" />}
              <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
            </button>

            <Link
              to="/login"
              className={cn(
                'inline-flex h-9 items-center rounded-full px-4 text-sm font-semibold transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-echo',
                onHero && isDark ? 'bg-white text-echo-ink' : 'bg-echo text-echo-ink'
              )}
            >
              Sign in
            </Link>

            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="landing-menu"
              aria-label={open ? 'Close menu' : 'Open menu'}
              className={cn(
                'grid size-9 place-items-center rounded-full border transition-colors lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-echo',
                onHero && isDark ? 'border-white/35 bg-white/10 text-white' : 'border-border bg-card text-foreground'
              )}
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>

        <div
          id="landing-menu"
          className={cn(
            'grid transition-[grid-template-rows] duration-300 lg:hidden',
            open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          )}
        >
          <div className="overflow-hidden">
            <nav className="container flex flex-col gap-1 pb-4 pt-1" aria-label="Page sections">
              {LINKS.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  tabIndex={open ? 0 : -1}
                  className="rounded-xl px-3 py-2.5 text-base font-medium text-foreground transition-colors hover:bg-accent dark:hover:bg-[#13362d]"
                >
                  {l.label}
                </a>
              ))}
            </nav>
          </div>
        </div>

        <div className={cn('h-[2px] transition-opacity', scrolled ? 'bg-echo/20 opacity-100' : 'opacity-0')}>
          <div className="h-full bg-echo transition-[width] duration-150 ease-out" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
    </header>
  )
}
