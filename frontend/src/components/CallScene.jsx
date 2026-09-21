import { useEffect, useRef } from 'react'
import { animate, createScope, createTimeline, stagger, utils } from 'animejs'

import { prefersReducedMotion, u } from '@/lib/motion'
import { VibrationField } from '@/components/VibrationField'

const BARS = 15
const STATUSES = ['Calling…', 'Connected', 'Done']

/** How long each call state holds before handing over. */
const BEAT = 2600

/** One ring leaves the logo every RING_GAP ms; the arms turn in sympathy. */
const RING_GAP = 1100

/** Rings visible at once; with RING_GAP this sets how long each one lives. */
const RINGS_IN_FLIGHT = 5

export function CallScene() {
  const root = useRef(null)

  useEffect(() => {
    if (prefersReducedMotion()) return

    const scope = createScope({ root }).add(() => {
      // Entrance targets are hidden from JS, not CSS, so the scene still
      // reads correctly if this effect never runs.
      utils.set('.echo-status', { opacity: 0 })

      animate('.echo-core', {
        y: [-12, 12],
        duration: 4600,
        ease: 'inOutSine',
        loop: true,
        alternate: true,
      })

      // The spiral: three conic arms turning at different speeds and in
      // opposite directions, which is what makes the field read as swirling
      // rather than simply spinning.
      animate('.echo-arm-1', { rotate: 360, duration: 26000, ease: 'linear', loop: true })
      animate('.echo-arm-2', { rotate: -360, duration: 44000, ease: 'linear', loop: true })
      animate('.echo-arm-3', { rotate: 360, duration: 68000, ease: 'linear', loop: true })

      // The spiral arms turn against each other, which is what stops the
      // field from reading as a single object simply spinning.
      animate('.echo-spiral-1', { rotate: 360, duration: 52000, ease: 'linear', loop: true })
      animate('.echo-spiral-2', { rotate: -360, duration: 88000, ease: 'linear', loop: true })

      // The arms breathe on the same period as the rings, so the gradient
      // reads as driven by the vibration instead of merely coexisting.
      animate(['.echo-arm', '.echo-spiral'], {
        opacity: [0.55, 1],
        duration: RING_GAP,
        ease: 'inOutSine',
        loop: true,
        alternate: true,
      })

      // The vibration, carried all the way off the edge of the section.
      animate('.echo-ring', {
        scale: [0.45, 6.2],
        opacity: [0.55, 0],
        duration: RING_GAP * RINGS_IN_FLIGHT,
        delay: stagger(RING_GAP),
        ease: 'out(2)',
        loop: true,
      })

      animate('.echo-badge', {
        scale: [1, 1.05],
        duration: 1500,
        ease: 'inOutSine',
        loop: true,
        alternate: true,
      })

      animate('.echo-bar', {
        scaleY: [0.2, 1],
        duration: 640,
        delay: stagger(65, { from: 'center' }),
        ease: 'inOutQuad',
        loop: true,
        alternate: true,
      })

      /* ---------- call progress: Calling… → Connected → Done ---------- */

      const tl = createTimeline({ loop: true, defaults: { ease: 'out(3)' } })

      STATUSES.forEach((_, i) => {
        const at = i * BEAT
        tl.add(`.echo-status-${i + 1}`, { opacity: [0, 1], y: [14, 0], duration: 520 }, at + 200)
        tl.add(`.echo-status-${i + 1}`, { opacity: 0, y: -14, duration: 400 }, at + BEAT - 300)
      })
    })

    return () => scope.revert()
  }, [])

  return (
    <div
      ref={root}
      aria-hidden="true"
      className="relative mx-auto grid aspect-square w-full max-w-[600px] place-items-center [container-type:inline-size]"
    >
      {/* The bubbles are gone, so the core can take the room on small screens. */}
      <div className="scale-[1.5] sm:scale-100">
        <div className="echo-core relative flex flex-col items-center">
          {/* Anchor box for the field: it matches the badge, so the spiral
              and the rings both radiate from the logo itself. */}
          <div className="relative">
            <VibrationField />

            <div className="echo-badge relative grid size-[22.2cqw] place-items-center rounded-full border border-[#7fe2a2]/60 bg-[radial-gradient(circle_at_center,rgba(37,211,102,0.28),rgba(255,255,255,0.12)_48%,rgba(255,255,255,0.02)_100%)] shadow-[0_0_0_1px_rgba(127,226,162,0.2),0_24px_60px_-22px_rgba(0,0,0,0.7)] backdrop-blur-md dark:border-[#79dca3]/50 dark:bg-[radial-gradient(circle_at_center,rgba(37,211,102,0.24),rgba(14,31,26,0.7)_42%,rgba(14,31,26,0.2)_100%)]">
              <svg viewBox="0 0 24 24" className="size-[9.4cqw] drop-shadow-[0_0_12px_rgba(37,211,102,0.7)]" fill="#f2fff7">
                <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.5.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C11.4 21 3 12.6 3 2.9a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.2.2 2.4.57 3.5a1 1 0 0 1-.25 1L6.6 10.8Z" />
              </svg>
            </div>
          </div>

          {/* voice */}
          <div className="relative z-10 mt-[6.7cqw] flex h-[10.6cqw] items-end gap-[1.25cqw]">
            {Array.from({ length: BARS }, (_, i) => {
              const envelope = 1 - Math.abs(i - (BARS - 1) / 2) / BARS
              return (
                <span
                  key={i}
                  className="echo-bar block w-[1cqw] origin-center rounded-full bg-white/90"
                  style={{ height: u(20 + envelope * 56) }}
                />
              )
            })}
          </div>

          {/* call progress */}
          <div className="relative z-10 mt-[3.9cqw] h-[6.1cqw] w-[38cqw]">
            {STATUSES.map((label, i) => (
              <div
                key={label}
                className={`echo-status echo-status-${i + 1} absolute inset-0 flex items-center justify-center gap-[1.6cqw] rounded-full border border-[#7fe2a2]/40 bg-[#0d1e1a]/60 font-semibold tracking-[-0.01em] text-[#f4faf6] backdrop-blur-md dark:border-[#79dca3]/40 dark:bg-[#06130f]/80`}
                style={{ fontSize: u(20) }}
              >
                <span className="size-[1.25cqw] rounded-full bg-[#8ff0b6] shadow-[0_0_12px_rgba(143,240,182,0.7)]" />
                {label}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
