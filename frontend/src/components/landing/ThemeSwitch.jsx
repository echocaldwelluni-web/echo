import { MoonStar, SunMedium } from 'lucide-react'

import { useTheme } from '@/theme'
import { cn } from '@/lib/utils'

/**
 * Light/dark switch pinned to the right edge of the screen, on its own
 * rather than next to the sign-in button. It follows the viewer as they scroll. A pill track with a knob that
 * slides to the sun or the moon.
 */
export function ThemeSwitch({ className }) {
  const { isDark, toggle } = useTheme()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light mode' : 'Dark mode'}
      onClick={toggle}
      className={cn(
        'fixed right-4 top-1/2 z-50 flex h-[58px] w-7 -translate-y-1/2 flex-col items-center justify-between rounded-full border p-[3px] shadow-md backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-echo',
        isDark ? 'border-border bg-card/85' : 'border-echo/30 bg-white/85',
        className
      )}
    >
      <SunMedium className={cn('size-3.5 transition-colors', isDark ? 'text-muted-foreground' : 'text-echo-dark')} />
      <MoonStar className={cn('size-3.5 transition-colors', isDark ? 'text-echo' : 'text-muted-foreground')} />
      <span
        aria-hidden="true"
        className={cn(
          'absolute left-[3px] top-[3px] size-[22px] rounded-full bg-echo shadow-md transition-transform duration-300 ease-out',
          isDark ? 'translate-y-[30px]' : 'translate-y-0'
        )}
      />
    </button>
  )
}
