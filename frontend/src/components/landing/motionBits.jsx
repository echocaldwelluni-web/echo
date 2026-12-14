import { useEffect, useState } from 'react'

import { prefersReducedMotion } from '@/lib/motion'
import { cn } from '@/lib/utils'

/** Splits a line into words that rise in one after another. */
export function Words({ text, active, from = 0, step = 60, className }) {
  return text.split(' ').map((w, i) => (
    <span key={i} className="inline-block overflow-hidden align-bottom">
      <span
        className={cn('problem-word inline-block', active && 'is-in', className)}
        style={{ transitionDelay: `${from + i * step}ms` }}
      >
        {w}&nbsp;
      </span>
    </span>
  ))
}

/** Eases a number from `start` to `target` once `active`. */
export function useCountUp(active, target, ms = 1600, start = 0) {
  const [v, setV] = useState(start)
  useEffect(() => {
    if (!active) return undefined
    if (prefersReducedMotion()) { setV(target); return undefined }
    const t0 = performance.now()
    let raf = 0
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / ms)
      const e = 1 - Math.pow(1 - p, 3)
      setV(Math.round(start + (target - start) * e))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [active, target, ms, start])
  return v
}

export const mmss = (secs) => `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`
