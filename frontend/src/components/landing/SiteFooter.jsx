import { Link } from 'react-router-dom'

const LINKS = [
  { href: '#demo', label: 'Watch it work' },
  { href: '#problem', label: 'The problem' },
  { href: '#why', label: 'Why it matters' },
  { href: '#principles', label: 'Principles' },
  { href: '#faq', label: 'Questions' },
]

export function SiteFooter() {
  return (
    <footer className="relative z-[1] border-t bg-background">
      <div className="container grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <span className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-foreground">
            <span className="grid size-7 place-items-center rounded-full bg-echo/15 ring-1 ring-echo/40">
              <span className="size-2 rounded-full bg-echo" />
            </span>
            Echo
          </span>
          <p className="mt-4 max-w-[26rem] text-sm leading-relaxed text-muted-foreground">
            Your personal AI calling assistant. Name the job, and Echo works out who to call, reads up on them,
            and makes the calls you'd rather not.
          </p>
        </div>
        <nav aria-label="Sections">
          <p className="text-sm font-semibold text-foreground">On this page</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            {LINKS.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="transition-colors hover:text-foreground">{l.label}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="text-sm font-semibold text-foreground">Account</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li><Link to="/login" className="transition-colors hover:text-foreground">Sign in</Link></li>
            <li><Link to="/login?mode=signup" className="transition-colors hover:text-foreground">Create an account</Link></li>
          </ul>
        </div>
      </div>
      <div className="container flex flex-col gap-2 border-t py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <span>© {new Date().getFullYear()} Echo</span>
        <span>Echo always says it's an AI assistant when it calls.</span>
      </div>
    </footer>
  )
}
