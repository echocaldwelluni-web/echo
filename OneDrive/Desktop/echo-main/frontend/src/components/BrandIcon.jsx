/**
 * Brand mark: a ring with a single dot, the same mark the landing page uses.
 * The ring follows currentColor; the dot is Echo green.
 */
export default function BrandIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="10.5" fill="currentColor" fillOpacity="0.08" />
      <circle cx="12" cy="12" r="3.6" fill="#25d366" />
    </svg>
  )
}
