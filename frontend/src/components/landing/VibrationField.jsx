const RINGS = 4

/**
 * The glow and the ripple rings leaving the logo. It lives inside the call
 * core so everything radiates from the badge itself, and the hero's own
 * `overflow-hidden` trims it to the section.
 *
 * Each ring is a centring wrapper around the node anime.js animates: anime
 * writes the whole `transform`, so it can't share a node with a translate.
 */
export function VibrationField() {
  return (
    <>
      <div className="pointer-events-none absolute left-1/2 top-1/2 size-0">
        <div className="absolute left-1/2 top-1/2 size-[46vmax] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(37,211,102,0.18),rgba(37,211,102,0.04)_38%,transparent_68%)]" />
      </div>
      {Array.from({ length: RINGS }, (_, i) => (
        <div key={i} className="pointer-events-none absolute inset-0">
          <div className="echo-ring size-full rounded-full border-[1.5px] border-echo-dark/80 opacity-0 dark:border dark:border-[#9fe9bd]/50" />
        </div>
      ))}
    </>
  )
}
