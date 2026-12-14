import { useEffect, useRef, useState } from 'react'

import { prefersReducedMotion } from '@/lib/motion'
import { useTheme } from '@/theme'
import { cn } from '@/lib/utils'

/**
 * The light switch, as a pull cord. A rope hangs from the top-right edge
 * with a small pull on the end. The rope is a real simulation: a chain of
 * linked points under gravity, pinned at the ceiling, so when you tug it
 * and let go it ripples, swings and settles on its own, the way a cord does.
 * A small metal pull hangs on the end with a light at its tip: lit in light
 * mode, dim in dark mode.
 */
const W = 100
const H = 420
const LEN = 250           // rope length at rest
const N = 22              // links
const ANCHOR = { x: W / 2, y: 0 }
const PULL_TO_FLIP = 42
const MAX_PULL = 120

export function PullCord({ className }) {
  const { isDark, toggle } = useTheme()
  const svg = useRef(null)
  const ropeRef = useRef(null)
  const sheenRef = useRef(null)
  const pullRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const sim = useRef(null)

  if (!sim.current) {
    const seg = LEN / N
    sim.current = {
      pts: Array.from({ length: N + 1 }, (_, i) => ({ x: ANCHOR.x, y: i * seg, px: ANCHOR.x, py: i * seg })),
      seg,
      held: false,
      fired: false,
      target: { x: ANCHOR.x, y: LEN },
      down: { x: 0, y: 0 },
      grabY: LEN,
    }
  }

  // Verlet rope: integrate, then satisfy link lengths.
  useEffect(() => {
    const s = sim.current
    const reduced = prefersReducedMotion()
    let raf = 0
    let last = performance.now()
    const t0 = last
    const tick = (now) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min(0.03, (now - last) / 1000)
      last = now
      const t = (now - t0) / 1000
      const { pts, seg } = s
      const g = 1900 * dt * dt
      const wind = reduced ? 0 : Math.sin(t * 0.9) * 6 * dt * dt
      const damp = 0.988

      for (let i = 1; i < pts.length; i++) {
        const p = pts[i]
        const vx = (p.x - p.px) * damp
        const vy = (p.y - p.py) * damp
        p.px = p.x; p.py = p.y
        p.x += vx + wind * (i / pts.length)
        p.y += vy + g
      }
      // constraints
      for (let k = 0; k < 8; k++) {
        pts[0].x = ANCHOR.x; pts[0].y = ANCHOR.y
        if (s.held) { const e = pts[N]; e.x = s.target.x; e.y = s.target.y }
        for (let i = 0; i < N; i++) {
          const a = pts[i], b = pts[i + 1]
          let dx = b.x - a.x, dy = b.y - a.y
          const d = Math.hypot(dx, dy) || 0.0001
          const diff = (d - seg) / d
          const ax = dx * 0.5 * diff, ay = dy * 0.5 * diff
          if (i !== 0) { a.x += ax; a.y += ay }
          if (!(s.held && i + 1 === N)) { b.x -= ax; b.y -= ay }
        }
      }

      // smooth path through the points
      let d = `M ${pts[0].x} ${pts[0].y}`
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2
        d += ` Q ${pts[i].x} ${pts[i].y} ${mx} ${my}`
      }
      d += ` L ${pts[N].x} ${pts[N].y}`
      ropeRef.current?.setAttribute('d', d)
      sheenRef.current?.setAttribute('d', d)

      // the pull hangs off the last link, along its direction
      const a = pts[N - 2], b = pts[N]
      const ang = Math.atan2(b.x - a.x, -(b.y - a.y)) * (180 / Math.PI)
      pullRef.current?.setAttribute('transform', `translate(${b.x} ${b.y}) rotate(${ang})`)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const point = (e) => {
    const r = svg.current.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const onDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    const s = sim.current
    s.down = point(e)
    const end = s.pts[N]
    s.grabY = end.y
    s.target = { x: end.x, y: end.y }
    s.held = true; s.fired = false
    setDragging(true)
  }
  const onMove = (e) => {
    const s = sim.current
    if (!s.held) return
    const p = point(e)
    const dy = Math.max(-20, Math.min(MAX_PULL, p.y - s.down.y))
    const dx = Math.max(-40, Math.min(40, p.x - s.down.x))
    s.target = { x: ANCHOR.x + dx, y: s.grabY + dy }
    if (dy >= PULL_TO_FLIP && !s.fired) { s.fired = true; toggle() }
  }
  const letGo = () => { sim.current.held = false; setDragging(false) }
  const onUp = () => {
    const s = sim.current
    if (!s.held) return
    if (s.fired) { letGo(); return }
    // plain click: tug it down, then release so it springs and waves
    s.target = { x: ANCHOR.x + 6, y: s.grabY + PULL_TO_FLIP + 10 }
    setTimeout(() => { toggle(); letGo() }, 170)
  }

  return (
    <div className={cn('fixed right-1 top-0 z-50 sm:right-5', className)} style={{ pointerEvents: 'none' }}>
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        role="switch"
        tabIndex={0}
        aria-checked={isDark}
        aria-label={isDark ? 'Pull for light mode' : 'Pull for dark mode'}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const s = sim.current; s.held = true; s.grabY = s.pts[N].y; onUp() } }}
        className={cn('touch-none outline-none', dragging ? 'cursor-grabbing' : 'cursor-grab')}
        style={{ pointerEvents: 'auto', overflow: 'visible' }}
      >
        <defs>
          <linearGradient id="cord-rope" x1="0" x2="1">
            <stop offset="0%" stopColor={isDark ? '#a9b1ba' : '#3a3f47'} />
            <stop offset="50%" stopColor={isDark ? '#e8ecf0' : '#6b717a'} />
            <stop offset="100%" stopColor={isDark ? '#9aa2ab' : '#2f343b'} />
          </linearGradient>
          {/* the grip: brushed metal, lit from the left */}
          <linearGradient id="cord-metal" x1="0" x2="1">
            <stop offset="0%" stopColor="#6c737c" />
            <stop offset="28%" stopColor="#f0f2f5" />
            <stop offset="55%" stopColor="#b9bfc7" />
            <stop offset="100%" stopColor="#5f666f" />
          </linearGradient>
          <linearGradient id="cord-cap" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#8a9099" />
            <stop offset="100%" stopColor="#4f555d" />
          </linearGradient>
          <filter id="cord-led" x="-250%" y="-250%" width="600%" height="600%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
        </defs>

        {/* ceiling fitting */}
        <rect x={W / 2 - 6} y="0" width="12" height="5" rx="1.5" fill={isDark ? '#9aa0a8' : '#6f757d'} />

        {/* rope: a round core and a dashed sheen for the twist */}
        <path ref={ropeRef} fill="none" stroke="url(#cord-rope)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        <path ref={sheenRef} fill="none" stroke={isDark ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.5)'} strokeWidth="1.1" strokeLinecap="round" strokeDasharray="2.5 4" />

        {/* the pull: a tapered metal grip hanging from a bead, with a light at the tip */}
        <g ref={pullRef}>
          {/* bead */}
          <circle cx="0" cy="1" r="3.2" fill="url(#cord-cap)" />
          <circle cx="-1" cy="0" r="1" fill="rgba(255,255,255,0.7)" />
          {/* collar */}
          <rect x="-3" y="4" width="6" height="3" rx="1" fill="#5f666f" />
          {/* grip: slightly wider at the bottom, rounded ends */}
          <path d="M-4 7 h8 c1.2 0 2 .8 2 2 v22 c0 3.5-2.6 6-6 6 s-6-2.5-6-6 V9 c0-1.2.8-2 2-2 z" fill="url(#cord-metal)" />
          {/* grooves */}
          {[13, 18, 23].map((y) => <rect key={y} x="-5.6" y={y} width="11.2" height="1.1" rx="0.5" fill="rgba(0,0,0,0.22)" />)}
          {/* gloss */}
          <path d="M-2.6 9 v24" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="1" strokeLinecap="round" />
          {/* light at the tip: lit in light mode, dim in dark mode */}
          {!isDark && <circle cx="0" cy="34" r="5.5" fill="#25d366" opacity="0.8" filter="url(#cord-led)" />}
          <circle cx="0" cy="34" r="3.4" fill={isDark ? '#243a2e' : '#7ff0ad'} stroke={isDark ? 'rgba(255,255,255,0.35)' : '#14b34f'} strokeWidth="0.9" />
          <circle cx="-1" cy="33" r="1" fill="rgba(255,255,255,0.9)" />
        </g>
      </svg>
    </div>
  )
}
