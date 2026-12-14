import { useRef } from 'react'

import { prefersReducedMotion } from '@/lib/motion'

/**
 * Wraps a button so it leans toward the cursor while hovered and springs
 * back on leave. Purely a feel thing; the child is untouched otherwise.
 */
export function Magnetic({ children, strength = 0.35, className }) {
  const ref = useRef(null)
  const onMove = (e) => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - (r.left + r.width / 2)) * strength
    const y = (e.clientY - (r.top + r.height / 2)) * strength
    el.style.transform = `translate(${x}px, ${y}px)`
  }
  const onLeave = () => {
    const el = ref.current
    if (el) el.style.transform = ''
  }
  return (
    <div ref={ref} onPointerMove={onMove} onPointerLeave={onLeave} className={className} style={{ transition: 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)', display: 'inline-flex' }}>
      {children}
    </div>
  )
}
