/**
 * The vibration leaving the logo, drawn big enough to cross the whole hero.
 * It lives inside the call core so it is anchored on the logo exactly, and
 * the hero's own `overflow-hidden` is what trims it to the section.
 *
 * Every layer is a centring wrapper around the node anime.js actually
 * animates — anime writes the whole `transform`, so it can never share a
 * node with Tailwind's translate utilities.
 */

/**
 * An Archimedean spiral (r grows linearly with the angle) as a path, centred
 * on 0,0 in a -500..500 viewBox. `phase` offsets the arm so several can be
 * interleaved into one swirl.
 */
function spiralPath(turns, maxR, phase = 0, steps = 480) {
  const thetaMax = turns * 2 * Math.PI
  let d = ''

  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * thetaMax
    const r = (t / thetaMax) * maxR
    const x = r * Math.cos(t + phase)
    const y = r * Math.sin(t + phase)
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
  }

  return d
}

const SPIRAL_ARMS = [
  spiralPath(5.5, 480, 0),
  spiralPath(5.5, 480, Math.PI),
]

const SPIRAL_FADE =
  'radial-gradient(circle, transparent 4%, #000 20%, #000 46%, transparent 72%)'

/** Conic arms, each masked to its own band and turning at its own speed. */
const ARMS = [
  {
    key: 1,
    size: 'size-[70vmax]',
    gradient:
      'conic-gradient(from 0deg, rgba(255,255,255,0) 0deg, rgba(255,255,255,0.30) 48deg, rgba(255,255,255,0) 130deg, rgba(255,255,255,0.22) 215deg, rgba(255,255,255,0) 300deg, rgba(255,255,255,0.26) 348deg, rgba(255,255,255,0) 360deg)',
    mask: 'radial-gradient(circle, transparent 6%, #000 22%, #000 40%, transparent 62%)',
  },
  {
    key: 2,
    size: 'size-[118vmax]',
    gradient:
      'conic-gradient(from 140deg, rgba(255,255,255,0) 0deg, rgba(255,255,255,0.20) 70deg, rgba(255,255,255,0) 155deg, rgba(255,255,255,0.16) 250deg, rgba(255,255,255,0) 340deg)',
    mask: 'radial-gradient(circle, transparent 16%, #000 34%, transparent 58%)',
  },
  {
    key: 3,
    size: 'size-[170vmax]',
    gradient:
      'conic-gradient(from 280deg, rgba(255,255,255,0) 0deg, rgba(255,255,255,0.14) 90deg, rgba(255,255,255,0) 190deg, rgba(255,255,255,0.11) 290deg, rgba(255,255,255,0) 360deg)',
    mask: 'radial-gradient(circle, transparent 22%, #000 40%, transparent 60%)',
  },
]

const RINGS = 5

export function VibrationField() {
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2 size-0">
      {ARMS.map((arm) => (
        <div
          key={arm.key}
          className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 ${arm.size}`}
        >
          <div
            className={`echo-arm echo-arm-${arm.key} size-full rounded-full will-change-transform`}
            style={{
              background: arm.gradient,
              maskImage: arm.mask,
              WebkitMaskImage: arm.mask,
            }}
          />
        </div>
      ))}

      {/* the spiral proper: two interleaved arms, counter-turning */}
      {[1, 2].map((n) => (
        <div
          key={n}
          className="absolute left-1/2 top-1/2 size-[150vmax] -translate-x-1/2 -translate-y-1/2"
          style={{ maskImage: SPIRAL_FADE, WebkitMaskImage: SPIRAL_FADE }}
        >
          <svg viewBox="-500 -500 1000 1000" className="size-full">
            <g className={`echo-spiral echo-spiral-${n} will-change-transform`}>
              {SPIRAL_ARMS.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  fill="none"
                  stroke="#fff"
                  strokeOpacity={n === 1 ? 0.2 : 0.12}
                  strokeWidth={n === 1 ? 1.25 : 2}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </g>
          </svg>
        </div>
      ))}

      {/* the pulse itself, riding out past the edges of the section */}
      <div className="absolute left-1/2 top-1/2 size-[26vmax] -translate-x-1/2 -translate-y-1/2">
        {Array.from({ length: RINGS }, (_, i) => (
          <div
            key={i}
            className="echo-ring absolute inset-0 rounded-full border border-white/80 will-change-transform"
          />
        ))}
      </div>

      {/* keeps the logo legible where the arms are brightest */}
      <div className="absolute left-1/2 top-1/2 size-[46vmax] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(20,179,79,0.55),rgba(20,179,79,0.18)_38%,transparent_68%)]" />
    </div>
  )
}
