/**
 * Brand mark: a radar/compass ring with a map-pin center — "aim it".
 * Stroke follows currentColor so it inherits text color anywhere.
 */
export default function BrandIcon({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {/* outer radar ring with compass ticks */}
      <circle cx="12" cy="12" r="9" />
      <path d="M12 1.8v2.4M12 19.8v2.4M1.8 12h2.4M19.8 12h2.4" />
      {/* inner sweep ring */}
      <circle cx="12" cy="12" r="4.8" opacity="0.35" />
      {/* radar sweep */}
      <path d="M12 12l4.6-4.6" />
      {/* map-pin center */}
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  )
}
