import { useMemo, useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'

/*
 * The laboratory instrument: a graduated bezel around a round lens, gauge-style (270° sweep, readout in the gap
 * at the bottom). Geometry is in a 240-unit viewBox centred on 120; text is HTML placed on the same polar grid so
 * it keeps a legible size at any dial size.
 */

const C = 120
const A0 = -135
const A1 = 135
const LENS_R = 66
const TICK_R = 86
const ARC_R = 78
const KNOB_R = 85.5
const LABEL_R = 106

const rad = (deg: number) => (deg * Math.PI) / 180
const polar = (r: number, deg: number) => ({ x: C + r * Math.sin(rad(deg)), y: C - r * Math.cos(rad(deg)) })
const angleOf = (frac: number) => A0 + frac * (A1 - A0)
const pct = (u: number) => `${(u / 240) * 100}%`

function arc(r: number, from: number, to: number) {
  const a = polar(r, from)
  const b = polar(r, to)
  return `M${a.x.toFixed(2)} ${a.y.toFixed(2)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`
}

export type DialProps = {
  min: number
  max: number
  house: number | null
  majors: readonly number[]
  /** Displayed position, 0..1 of the sweep (animated by the parent). */
  frac: number
  /** Where the dial is heading (0..1): keyboard steps count from there, not from the animated position. */
  targetFrac: () => number
  /** Text for each major graduation. */
  labelFor: (value: number) => string
  /** The visitor moved the dial (0..1), and released it. */
  onInput: (frac: number) => void
  onRelease: () => void
  ariaLabel: string
  valueText: string
  /** Id of a text describing what the lens shows. */
  describedBy?: string
  /** Rounded value for assistive tech. */
  value: number
  lens: ReactNode
  readout: ReactNode
}

export function Dial({
  min,
  max,
  house,
  majors,
  frac,
  targetFrac,
  labelFor,
  onInput,
  onRelease,
  ariaLabel,
  valueText,
  describedBy,
  value,
  lens,
  readout,
}: DialProps) {
  const root = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; last: number } | null>(null)
  const span = max - min
  const toFrac = (v: number) => (v - min) / span

  // fine graduation every 3°, drawn once per dial
  const ticks = useMemo(() => {
    let d = ''
    for (let a = A0; a <= A1 + 0.01; a += 3) {
      const p = polar(TICK_R - 2, a)
      const q = polar(TICK_R + 2, a)
      d += `M${p.x.toFixed(2)} ${p.y.toFixed(2)}L${q.x.toFixed(2)} ${q.y.toFixed(2)}`
    }
    return d
  }, [])

  const fracAt = (e: PointerEvent) => {
    const r = root.current!.getBoundingClientRect()
    const dx = e.clientX - (r.left + r.width / 2)
    const dy = e.clientY - (r.top + r.height / 2)
    if (Math.hypot(dx, dy) < r.width * 0.08) return null
    const deg = (Math.atan2(dx, -dy) * 180) / Math.PI
    // in the gap at the bottom, stay at the end the pointer came from
    if (Math.abs(deg) > A1) return (drag.current?.last ?? frac) > 0.5 ? 1 : 0
    return (deg - A0) / (A1 - A0)
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    const f = fracAt(e)
    drag.current = { id: e.pointerId, last: f ?? frac }
    e.currentTarget.setPointerCapture(e.pointerId)
    if (f !== null) onInput(f)
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return
    const f = fracAt(e)
    if (f === null) return
    drag.current.last = f
    onInput(f)
  }
  const end = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return
    drag.current = null
    onRelease()
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const big = Math.max(1, majors[1] - majors[0])
    const steps: Record<string, number> = {
      ArrowUp: 1,
      ArrowRight: 1,
      ArrowDown: -1,
      ArrowLeft: -1,
      PageUp: big,
      PageDown: -big,
      Home: -span,
      End: span,
    }
    if (!(e.key in steps)) return
    e.preventDefault()
    const from = Math.round(min + targetFrac() * span)
    const next = Math.min(max, Math.max(min, from + steps[e.key]))
    onInput(toFrac(next))
    onRelease()
  }

  const angle = angleOf(frac)
  const knob = polar(KNOB_R, angle)
  const houseAngle = house === null ? null : angleOf(toFrac(house))

  return (
    <div
      ref={root}
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      aria-describedby={describedBy}
      data-cursor="drag"
      className="group relative aspect-square cursor-grab touch-pan-y select-none rounded-full outline-none focus-visible:shadow-[0_0_0_1px_rgba(201,164,106,.55)] active:cursor-grabbing"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={onKeyDown}
    >
      {/* the lens */}
      <div
        className="absolute overflow-hidden rounded-full bg-espresso"
        style={{
          left: pct(C - LENS_R),
          top: pct(C - LENS_R),
          width: pct(LENS_R * 2),
          height: pct(LENS_R * 2),
        }}
      >
        {/* the dial is keyed by step: each new specimen settles in */}
        <div className="lab-lens-in absolute inset-0">{lens}</div>
        {/* reticle, vignette and a faint reflection: it reads as glass */}
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          <g stroke="rgba(245,239,230,.22)" strokeWidth="0.18" fill="none">
            <path d="M50 8V92M8 50H92" />
            <circle cx="50" cy="50" r="24" strokeDasharray="0.6 1.4" />
          </g>
          <g stroke="rgba(245,239,230,.3)" strokeWidth="0.18">
            {Array.from({ length: 9 }, (_, i) => 30 + i * 5).map((x) => (
              <path key={x} d={`M${x} ${x === 50 ? 47.5 : 48.6}V${x === 50 ? 52.5 : 51.4}`} />
            ))}
          </g>
        </svg>
        <div
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            boxShadow: 'inset 0 0 0 1px rgba(201,164,106,.45), inset 0 0 60px 8px rgba(10,6,4,.75)',
            background: 'linear-gradient(145deg, rgba(255,255,255,.07), transparent 38%)',
          }}
        />
      </div>

      <svg viewBox="0 0 240 240" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
        <circle cx={C} cy={C} r={LENS_R + 6} fill="none" stroke="rgba(245,239,230,.12)" strokeWidth="0.4" />
        <path d={arc(ARC_R, A0, A1)} fill="none" stroke="rgba(245,239,230,.08)" strokeWidth="1" />
        {frac > 0.002 && (
          <path
            d={arc(ARC_R, A0, angle)}
            fill="none"
            stroke="#c9a46a"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        )}
        <path d={ticks} stroke="rgba(245,239,230,.22)" strokeWidth="0.45" data-ticks />
        {majors.map((m) => {
          const a = angleOf(toFrac(m))
          const p = polar(TICK_R - 4, a)
          const q = polar(TICK_R + 4.5, a)
          return (
            <line
              key={m}
              x1={p.x}
              y1={p.y}
              x2={q.x}
              y2={q.y}
              stroke={m === house ? '#c9a46a' : 'rgba(245,239,230,.6)'}
              strokeWidth="0.7"
            />
          )
        })}
        {houseAngle !== null && (
          <path
            d={(() => {
              const tip = polar(TICK_R + 6.5, houseAngle)
              const l = polar(TICK_R + 11, houseAngle - 2.2)
              const r = polar(TICK_R + 11, houseAngle + 2.2)
              return `M${tip.x} ${tip.y}L${l.x} ${l.y}L${r.x} ${r.y}Z`
            })()}
            fill="#c9a46a"
          />
        )}
        {/* knob */}
        <circle
          cx={knob.x}
          cy={knob.y}
          r="7.5"
          fill="none"
          stroke="rgba(201,164,106,.4)"
          strokeWidth="0.6"
          className="transition-[r] duration-300 group-hover:[r:9] group-focus-visible:[r:9.5]"
        />
        <circle cx={knob.x} cy={knob.y} r="3.4" fill="#e8cf9b" />
      </svg>

      {majors.map((m) => {
        const p = polar(LABEL_R, angleOf(toFrac(m)))
        return (
          <span
            key={m}
            aria-hidden
            className={`lab lab-sm pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap transition-colors duration-300 ${
              Math.round(value) === m ? 'text-paper' : m === house ? 'text-champagne' : 'text-muted'
            }`}
            style={{ left: pct(p.x), top: pct(p.y) }}
          >
            {labelFor(m)}
          </span>
        )
      })}

      <div
        className="pointer-events-none absolute left-1/2 w-[60%] -translate-x-1/2 text-center"
        style={{ top: pct(C + LENS_R + 6) }}
      >
        {readout}
      </div>
    </div>
  )
}
