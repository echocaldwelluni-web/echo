import { useEffect, useRef } from 'react'

import { prefersReducedMotion } from '@/lib/motion'
import { useTheme } from '@/theme'

/**
 * The surface behind the whole landing page: a field of dots at rest, like
 * still water, drifting gently as the page scrolls. Dots part and brighten around the cursor, a click sends rings out
 * through the grid, and the rings leaving the phone badge in the hero lift
 * the dots they pass over, so the field answers the phone. Canvas, fixed to the viewport, cheap to draw.
 */
const GAP = 28
const R = 1.5
const REACH = 160

export function EchoField({ className }) {
  const ref = useRef(null)
  const { isDark } = useTheme()

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const reduced = prefersReducedMotion()

    let w = 0, h = 0, dpr = 1
    let cols = 0, rows = 0
    const pointer = { x: -9999, y: -9999, speed: 0 }
    const ripples = []   // clicks: { kind:'click', x, y, t, s }  (page coords)
    const rings = []     // from the badge: { kind:'ring', x, y, r0, t, dur }
    let raf = 0
    let hidden = document.hidden
    const t0 = performance.now()

    const base = isDark ? [37, 211, 102] : [11, 143, 61]
    const bright = isDark ? [143, 240, 182] : [37, 211, 102]

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1)
      w = window.innerWidth; h = window.innerHeight
      canvas.width = w * dpr; canvas.height = h * dpr
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      cols = Math.ceil(w / GAP) + 2
      rows = Math.ceil(h / GAP) + 2
    }

    const onMove = (e) => {
      const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y
      pointer.speed = Math.min(1, Math.hypot(dx, dy) / 40)
      pointer.x = e.clientX; pointer.y = e.clientY
    }
    const onLeave = () => { pointer.x = -9999; pointer.y = -9999 }
    const addRipple = (x, y, strength = 1) => {
      ripples.push({ x: x + window.scrollX, y: y + window.scrollY, t: performance.now(), s: strength })
      if (ripples.length > 7) ripples.shift()
    }
    const onDown = (e) => addRipple(e.clientX, e.clientY, 1)
    const onRing = (e) => {
      const { x, y, r0, duration } = e.detail
      rings.push({ x, y, r0, t: performance.now(), dur: duration })
      if (rings.length > 6) rings.shift()
    }
    const onVis = () => { hidden = document.hidden }

    const draw = (now) => {
      raf = requestAnimationFrame(draw)
      if (hidden) return
      const t = (now - t0) / 1000
      pointer.speed *= 0.92

      const sx = window.scrollX, sy = window.scrollY
      ctx.clearRect(0, 0, w, h)
      // grid drifts up slowly with the scroll, so it feels attached to the page
      const drift = reduced ? 0 : (window.scrollY * 0.12) % GAP
      const ox = ((w % GAP) / 2) - GAP
      const oy = ((h % GAP) / 2) - GAP - drift

      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const bx = ox + i * GAP, by = oy + j * GAP
          // still water: the dots rest until something disturbs them
          let a = 0.16
          let r = R
          let x = bx, y = by
          let mix = 0

          const dx = bx - pointer.x, dy = by - pointer.y
          const dist = Math.hypot(dx, dy)
          if (dist < REACH) {
            const k = 1 - dist / REACH
            const push = k * k * (16 + pointer.speed * 14)
            x += (dx / (dist || 1)) * push
            y += (dy / (dist || 1)) * push
            a += k * (0.45 + pointer.speed * 0.3)
            r += k * 1.5
            mix += k
          }

          for (let q = 0; q < ripples.length; q++) {
            const rp = ripples[q]
            const age = (now - rp.t) / 1000
            const radius = age * 380
            const band = Math.abs(Math.hypot(bx - (rp.x - sx), by - (rp.y - sy)) - radius)
            if (band < 40) {
              const k = (1 - band / 40) * Math.max(0, 1 - age / 1.8) * rp.s
              a += k * 0.6
              r += k * 2
              mix += k
            }
          }

          // the badge's rings: dots on the rim lift as it passes, nothing else
          for (let q = 0; q < rings.length; q++) {
            const rg = rings[q]
            const p = (now - rg.t) / rg.dur
            if (p >= 1) continue
            const eased = 1 - (1 - p) * (1 - p)             // same ease as the ring
            const radius = rg.r0 * (0.6 + 2.8 * eased)      // same scale as the ring
            const dist = Math.hypot(bx - (rg.x - sx), by - (rg.y - sy))
            const band = Math.abs(dist - radius)
            if (band < 22) {
              const k = (1 - band / 22) * (1 - p) * 0.9
              // ride the rim: nudge outward along the ring's travel
              x += ((bx - (rg.x - sx)) / (dist || 1)) * k * 7
              y += ((by - (rg.y - sy)) / (dist || 1)) * k * 7
              a += k * 0.55
              r += k * 1.8
              mix += k
            }
          }

          mix = Math.min(1, mix)
          const cr = base[0] + (bright[0] - base[0]) * mix
          const cg = base[1] + (bright[1] - base[1]) * mix
          const cb = base[2] + (bright[2] - base[2]) * mix
          ctx.beginPath()
          ctx.arc(x, y, r, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(${cr | 0},${cg | 0},${cb | 0},${Math.min(0.95, a)})`
          ctx.fill()
        }
      }
      for (let q = ripples.length - 1; q >= 0; q--) if (now - ripples[q].t > 1900) ripples.splice(q, 1)
      for (let q = rings.length - 1; q >= 0; q--) if (now - rings[q].t > rings[q].dur) rings.splice(q, 1)
    }

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('echo:ring', onRing)
    document.addEventListener('pointerleave', onLeave)
    document.addEventListener('visibilitychange', onVis)
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('echo:ring', onRing)
      document.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [isDark])

  return <canvas ref={ref} aria-hidden="true" className={className} />
}
