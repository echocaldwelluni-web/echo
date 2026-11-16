import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, FileText, Globe, MapPin, PhoneCall, Play, RotateCcw, ShieldCheck, Star, UserRoundCheck } from 'lucide-react'

import { SCENARIOS } from '@/components/landing/demoScenarios'
import { SectionHeading } from '@/components/landing/SectionHeading'
import { useInView } from '@/components/landing/useInView'
import { cn } from '@/lib/utils'

const STAGES = ['find', 'study', 'call']
const STAGE_LABELS = { find: 'Who to call', study: 'Do the homework', call: 'Make the call' }

const fresh = () => ({
  phase: 'idle',
  pins: 0,
  rows: 0,
  reading: -1,
  read: 0,
  best: null,
  callStatus: null,
  seconds: 0,
  lines: [],
  typing: '',
  typingWho: 'echo',
  summary: false,
})

function stageIndex(phase) {
  if (phase === 'done') return STAGES.length
  return STAGES.indexOf(phase)
}

function mmss(total) {
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/**
 * The scripted "Watch Echo work" console. One async runner drives the whole
 * replay; a token invalidates it when the scenario changes or on unmount.
 */
export function LiveDemo({ scenarioId, playKey, onScenarioChange }) {
  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0]
  const [s, setS] = useState(fresh)
  const token = useRef(0)
  const started = useRef(false)
  const [ref, inView] = useInView({ threshold: 0.3 })

  const run = useCallback((sc) => {
    const mine = ++token.current
    const alive = () => token.current === mine
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
    const patch = (p) => setS((prev) => ({ ...prev, ...p }))

    ;(async () => {
      setS(fresh())
      await sleep(250)
      if (!alive()) return
      patch({ phase: 'find' })
      for (let i = 0; i < sc.businesses.length; i++) {
        await sleep(380)
        if (!alive()) return
        patch({ pins: i + 1, rows: i + 1 })
      }
      await sleep(700)
      if (!alive()) return
      patch({ phase: 'study' })
      for (let i = 0; i < sc.businesses.length; i++) {
        patch({ reading: i })
        await sleep(720)
        if (!alive()) return
        patch({ read: i + 1 })
      }
      await sleep(350)
      if (!alive()) return
      patch({ reading: -1, best: sc.bestIndex })
      await sleep(1100)
      if (!alive()) return
      patch({ phase: 'call', callStatus: 'calling' })
      await sleep(1700)
      if (!alive()) return
      patch({ callStatus: 'connected' })
      for (const line of sc.call) {
        await sleep(420)
        if (!alive()) return
        let text = ''
        for (const ch of line.text) {
          text += ch
          patch({ typing: text, typingWho: line.who })
          await sleep(line.who === 'echo' ? 13 : 17)
          if (!alive()) return
        }
        setS((prev) => ({ ...prev, lines: [...prev.lines, line], typing: '' }))
      }
      await sleep(500)
      if (!alive()) return
      patch({ callStatus: 'done' })
      await sleep(450)
      if (!alive()) return
      patch({ phase: 'done', summary: true })
    })()
  }, [])

  // Auto-play once, the first time the console scrolls into view.
  useEffect(() => {
    if (inView && !started.current) {
      started.current = true
      run(scenario)
    }
  }, [inView, run, scenario])

  // Replay whenever a chip or marquee prompt asks for a scenario.
  useEffect(() => {
    if (playKey > 0) {
      started.current = true
      run(scenario)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playKey, scenarioId])

  // Call timer, advanced faster than real time because the replay is sped up.
  useEffect(() => {
    if (s.callStatus !== 'connected') return undefined
    const id = setInterval(() => setS((prev) => ({ ...prev, seconds: prev.seconds + 7 })), 1000)
    return () => clearInterval(id)
  }, [s.callStatus])

  useEffect(() => () => { token.current++ }, [])

  const idx = stageIndex(s.phase)
  const best = s.best !== null ? scenario.businesses[s.best] : null
  const studyVisible = s.phase === 'study' || s.phase === 'call' || s.phase === 'done'
  const connected = s.callStatus === 'connected'

  return (
    <section
      id="demo"
      ref={ref}
      className="relative isolate overflow-hidden bg-background py-28 text-foreground dark:text-white lg:py-36"
    >
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(70%_50%_at_50%_0%,rgba(37,211,102,0.10),transparent_60%)] dark:bg-[radial-gradient(70%_50%_at_50%_0%,rgba(37,211,102,0.16),transparent_60%)]" />

      <div className="container">
        <SectionHeading
          title="Watch Echo handle a call for you."
          lead="Choose a request to see Echo find the right place, prepare, and make the call. Then get the transcript and summary."
        />

        <div className="mt-7 flex flex-wrap gap-2.5" aria-label="What you can expect">
          {[
            { icon: UserRoundCheck, text: 'You choose who to call' },
            { icon: ShieldCheck, text: 'Echo identifies itself' },
            { icon: FileText, text: 'Transcript and summary' },
          ].map(({ icon: Icon, text }) => (
            <span key={text} className="inline-flex items-center gap-2 rounded-full border border-echo/20 bg-echo/5 px-3.5 py-2 text-sm font-semibold text-echo-dark dark:border-echo/30 dark:bg-echo/10 dark:text-echo">
              <Icon className="size-4 text-echo-dark dark:text-echo" /> {text}
            </span>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          {SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => onScenarioChange(sc.id)}
              aria-pressed={sc.id === scenario.id}
              className={cn(
                'rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-echo',
                sc.id === scenario.id
                  ? 'demo-chip-active border-echo bg-echo text-echo-ink'
                  : 'border-border bg-card text-muted-foreground hover:border-echo hover:text-foreground dark:border-white/20 dark:bg-white/5 dark:text-white/80 dark:hover:border-white/40 dark:hover:bg-white/10'
              )}
            >
              {sc.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => run(scenario)}
            className="ml-auto inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2 text-sm font-semibold text-background transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-echo dark:bg-white dark:text-echo-ink"
          >
            {s.phase === 'done' ? <RotateCcw className="size-4" /> : <Play className="size-4" />}
            {s.phase === 'done' ? 'Replay' : s.phase === 'idle' ? 'Play' : 'Restart'}
          </button>
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-border bg-card px-5 py-4 text-[15px] leading-relaxed text-foreground dark:border-white/15 dark:bg-white/5 dark:text-white/90 sm:text-base">
          <span className="mt-2 inline-block size-2 shrink-0 rounded-full bg-echo" />
          <span>“{scenario.prompt}”</span>
        </div>

        <ol className="mt-8 grid grid-cols-3 gap-3 text-sm" aria-label="Progress">
          {STAGES.map((stage, i) => {
            const active = idx === i
            const done = idx > i
            return (
              <li key={stage}>
                <div className="h-1 overflow-hidden rounded-full bg-border dark:bg-white/10">
                  <div
                    className={cn(
                      'h-full rounded-full bg-echo transition-[width] duration-700 ease-out',
                      done ? 'w-full' : active ? 'w-1/2' : 'w-0'
                    )}
                  />
                </div>
                <span className={cn('mt-2 block', active || done ? 'text-foreground dark:text-white' : 'text-muted-foreground/70 dark:text-white/40')}>
                  {i + 1}. {STAGE_LABELS[stage]}
                </span>
              </li>
            )
          })}
        </ol>

        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {/* ── Find ─────────────────────────────────────────── */}
          <Panel icon={MapPin} title={scenario.known ? 'Confirming who to call' : 'Finding who to call'} meta={scenario.place}>
            <div className="relative mt-4 aspect-[4/3] overflow-hidden rounded-2xl bg-[#dcebe2] text-[#06351a] dark:bg-[#0e2a22] dark:text-white">
              <MapRoads />
              {scenario.businesses.slice(0, s.pins).map((b, i) => (
                <span
                  key={b.name}
                  className="pin absolute -translate-x-1/2 -translate-y-full"
                  style={{ left: `${b.pin.x}%`, top: `${b.pin.y}%` }}
                >
                  {s.best === i && (
                    <span className="absolute left-1/2 top-full size-8 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full bg-echo/40" />
                  )}
                  <MapPin
                    className={cn(
                      'relative size-6 drop-shadow',
                      s.best === i ? 'fill-echo text-echo-ink' : 'fill-echo-ink text-white dark:fill-white dark:text-[#0e2a22]'
                    )}
                  />
                </span>
              ))}
            </div>
            <ul className="mt-4 space-y-2">
              {scenario.businesses.map((b, i) => (
                <li
                  key={b.name}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-all duration-500',
                    i < s.rows ? 'translate-x-0 opacity-100' : 'translate-x-4 opacity-0',
                    s.best === i ? 'bg-echo/15 ring-1 ring-echo/50' : 'bg-black/[0.04] dark:bg-white/5'
                  )}
                >
                  <span className="truncate font-medium">{b.name}</span>
                  <span className="ml-auto flex shrink-0 items-center gap-1 text-muted-foreground dark:text-white/60">
                    <Star className="size-3.5 fill-echo text-echo" />
                    {b.rating}
                    <span className="text-muted-foreground/70 dark:text-white/35">({b.reviews})</span>
                  </span>
                  <span className="shrink-0 text-muted-foreground/80 dark:text-white/40">{b.distance}</span>
                </li>
              ))}
            </ul>
          </Panel>

          {/* ── Study ────────────────────────────────────────── */}
          <Panel icon={Globe} title="Doing the homework" meta={`${s.read} of ${scenario.businesses.length} ${scenario.businesses.length === 1 ? 'site' : 'sites'}`}>
            <ul className="mt-4 space-y-3">
              {scenario.businesses.map((b, i) => {
                const reading = s.reading === i
                const done = i < s.read
                return (
                  <li
                    key={b.name}
                    className={cn(
                      'rounded-xl p-3 transition-all duration-500',
                      studyVisible ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0',
                      s.best === i ? 'bg-echo/15 ring-1 ring-echo/50' : 'bg-black/[0.04] dark:bg-white/5'
                    )}
                    style={{ transitionDelay: studyVisible ? `${i * 80}ms` : '0ms' }}
                  >
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="truncate font-medium">{b.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground dark:text-white/50">
                        {done ? 'Read' : reading ? 'Reading…' : 'Queued'}
                      </span>
                    </div>
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-border dark:bg-white/10">
                      <div
                        className={cn(
                          'h-full rounded-full bg-echo ease-linear',
                          done ? 'w-full' : reading ? 'w-full transition-[width] duration-700' : 'w-0'
                        )}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {b.facts.map((f, j) => (
                        <span
                          key={f}
                          className={cn(
                            'rounded-full border border-border px-2 py-0.5 text-xs text-foreground/80 transition-all duration-300 dark:border-white/15 dark:text-white/80',
                            done ? 'scale-100 opacity-100' : 'scale-90 opacity-0'
                          )}
                          style={{ transitionDelay: done ? `${j * 90}ms` : '0ms' }}
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                  </li>
                )
              })}
            </ul>
            <div
              className={cn(
                'mt-3 rounded-xl border border-echo/40 bg-echo/10 p-3 text-sm transition-all duration-500',
                best ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-2 opacity-0'
              )}
            >
              <span className="font-semibold text-echo-dark dark:text-echo">Best match: </span>
              {best?.name}. <span className="text-muted-foreground dark:text-white/70">{scenario.bestReason}</span>
            </div>
          </Panel>

          {/* ── Call ─────────────────────────────────────────── */}
          <Panel icon={PhoneCall} title="On the call" meta={s.callStatus ? mmss(s.seconds) : '—'}>
            <div className="mt-4 flex min-h-[440px] flex-col rounded-2xl bg-background p-4 ring-1 ring-border dark:bg-background dark:ring-border">
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    'grid size-10 shrink-0 place-items-center rounded-full bg-echo/20 text-echo-dark dark:text-echo',
                    s.callStatus === 'calling' && 'animate-pulse'
                  )}
                >
                  <PhoneCall className="size-4" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">
                    {best ? best.name : 'Waiting for a pick'}
                  </div>
                  <div className="text-xs text-muted-foreground dark:text-white/50">
                    {s.callStatus === 'calling' && 'Dialing…'}
                    {s.callStatus === 'connected' && 'Line open'}
                    {s.callStatus === 'done' && 'Call ended'}
                    {!s.callStatus && 'Echo dials the best match'}
                  </div>
                </div>
                <StatusPill status={s.callStatus} seconds={s.seconds} />
              </div>

              <div className="mt-4 flex h-8 items-end justify-center gap-1" aria-hidden="true">
                {Array.from({ length: 26 }, (_, i) => {
                  const envelope = 1 - Math.abs(i - 12.5) / 14
                  return (
                    <span
                      key={i}
                      className={cn(
                        'w-1 origin-bottom rounded-full bg-echo/80 transition-transform duration-300',
                        connected ? 'wave' : 'scale-y-[0.15]'
                      )}
                      style={{ height: `${8 + envelope * 24}px`, animationDelay: `${(i % 7) * 90}ms` }}
                    />
                  )
                })}
              </div>

              <div className="mt-4 flex-1 space-y-2">
                {s.lines.map((l, i) => (
                  <Bubble key={i} who={l.who} text={l.text} />
                ))}
                {s.typing && <Bubble who={s.typingWho} text={s.typing} cursor />}
                {!s.callStatus && (
                  <p className="pt-6 text-center text-sm text-muted-foreground/70 dark:text-white/35">
                    The transcript appears here as the call happens.
                  </p>
                )}
              </div>

              <div
                className={cn(
                  'mt-4 rounded-2xl border border-echo/40 bg-echo/10 p-4 transition-all duration-500',
                  s.summary ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
                )}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-echo-dark dark:text-echo">
                  <Check className="size-4" />
                  {scenario.summary.outcome}
                </div>
                <ul className="mt-2 space-y-1 text-[13.5px] text-foreground/80 dark:text-white/80">
                  {scenario.summary.facts.map((f) => (
                    <li key={f} className="flex gap-2">
                      <span className="mt-[7px] size-1 shrink-0 rounded-full bg-current opacity-50" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Panel>
        </div>

        <p className="mt-6 text-sm text-muted-foreground dark:text-white/40">
          Names and lines in this replay are made up to show the flow. Your calls come back with a real transcript and summary.
        </p>
      </div>
    </section>
  )
}

function Panel({ icon: Icon, title, meta, children }) {
  return (
    <div className="demo-panel rounded-3xl border border-border bg-card p-5 backdrop-blur dark:border-border dark:bg-card/80">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground/80 dark:text-white/80">
        <span className="demo-panel__icon grid size-8 shrink-0 place-items-center rounded-xl bg-echo/15">
          <Icon className="size-4 text-echo-dark dark:text-echo" />
        </span>
        {title}
        <span className="ml-auto truncate text-xs font-medium text-muted-foreground dark:text-white/40">{meta}</span>
      </div>
      {children}
    </div>
  )
}

function StatusPill({ status, seconds }) {
  if (!status) return null
  const label = status === 'calling' ? 'Calling…' : status === 'connected' ? 'Connected' : `Done · ${mmss(seconds)}`
  return (
    <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border border-echo/40 bg-echo/10 px-2.5 py-1 text-xs font-semibold text-echo-dark dark:text-[#c9f7da]">
      <span className={cn('size-1.5 rounded-full bg-echo', status !== 'done' && 'animate-pulse')} />
      {label}
    </span>
  )
}

function Bubble({ who, text, cursor = false }) {
  const echo = who === 'echo'
  return (
    <div className={cn('flex', echo ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[88%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-snug',
          echo ? 'rounded-br-md bg-echo text-echo-ink' : 'rounded-bl-md bg-black/[0.06] text-foreground dark:bg-white/10 dark:text-white/90'
        )}
      >
        {text}
        {cursor && <span className="ml-0.5 inline-block h-[1em] w-[2px] animate-pulse bg-current align-text-bottom" />}
      </div>
    </div>
  )
}

function MapRoads() {
  return (
    <svg viewBox="0 0 100 75" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <pattern id="echo-grid" width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M8 0H0V8" fill="none" stroke="currentColor" strokeOpacity="0.06" strokeWidth="0.4" />
        </pattern>
      </defs>
      <rect width="100" height="75" fill="url(#echo-grid)" />
      <path d="M86 0C80 22 96 46 88 75" stroke="rgba(37,211,102,0.22)" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M0 20C20 18 35 30 55 26S90 10 100 14" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.6" fill="none" />
      <path d="M0 50L100 58" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1.2" />
      <path d="M12 0L20 75" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
      <path d="M58 0L66 75" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
      <path d="M38 75L46 0" stroke="currentColor" strokeOpacity="0.1" strokeWidth="0.8" />
      <path d="M0 36L100 40" stroke="currentColor" strokeOpacity="0.08" strokeWidth="0.8" />
    </svg>
  )
}
