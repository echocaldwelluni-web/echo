import { MARQUEE_PROMPTS } from '@/components/landing/demoScenarios'
import { cn } from '@/lib/utils'

/**
 * Two rows of example requests drifting in opposite directions. Clicking one
 * either replays that scenario in the console or drops the text into the
 * request box at the bottom of the page. `onHero` styles it for the green
 * hero band; otherwise it uses the page surface.
 */
export function PromptMarquee({ onPick, onHero = false, rows: rowCount = 2, className }) {
  const half = Math.ceil(MARQUEE_PROMPTS.length / 2)
  const rows = rowCount === 1 ? [MARQUEE_PROMPTS] : [MARQUEE_PROMPTS.slice(0, half), MARQUEE_PROMPTS.slice(half)]

  return (
    <div aria-label="Example requests" className={cn('overflow-hidden', className)}>
      {rows.map((row, r) => (
        <div key={r} className="marquee mt-3 flex first:mt-0" style={{ '--marquee-duration': rowCount === 1 ? '90s' : r === 0 ? '52s' : '64s' }}>
          {[0, 1].map((copy) => (
            <ul
              key={copy}
              aria-hidden={copy === 1}
              className={`marquee-track flex shrink-0 gap-3 pr-3 ${r === 1 ? 'marquee-track--reverse' : ''}`}
            >
              {row.map((p) => (
                <li key={p.text}>
                  <button
                    type="button"
                    tabIndex={copy === 1 ? -1 : 0}
                    onClick={() => onPick(p)}
                    className={cn(
                      'whitespace-nowrap rounded-full border px-4 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
                      onHero
                        ? 'border-white/25 bg-white/10 text-white/90 backdrop-blur-sm hover:border-white/60 hover:bg-white/20 dark:border-border dark:bg-card/70 dark:text-foreground dark:hover:border-echo/60'
                        : 'border-border bg-card text-foreground/80 hover:border-echo hover:text-foreground'
                    )}
                  >
                    {p.text}
                  </button>
                </li>
              ))}
            </ul>
          ))}
        </div>
      ))}
    </div>
  )
}
