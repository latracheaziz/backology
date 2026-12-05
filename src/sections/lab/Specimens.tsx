import { memo, useMemo } from 'react'
import { Img } from '@/components/Img'
import { labBakeSlot, labIngredients } from '@/content/data'
import { clamp, lerp, mulberry32, smoothstep } from '@/three/math'

/*
 * What sits under the laboratory lens. Each specimen takes the dial value in its own unit, as a float: the dial
 * animates between whole steps, and every specimen shows the in-between state.
 */

const LENS_SIZES = '(min-width: 768px) 30vw, 70vw'

/**
 * The renders sit low in a tall backdrop: zoom on each product so it fills the round lens (the specimens were
 * auto-framed one by one, so each needs its own crop).
 */
const FRAME: Record<string, string> = {
  'ingredients-01': 'translateY(-11%) scale(1.5)',
  'ingredients-04': 'translateY(-6%) scale(1.42)',
  'ingredients-02': 'translateY(-5%) scale(1.22)',
}

/** Select: the three ingredients, cross-fading as the dial passes from one to the next. */
export function IngredientsLens({ value }: { value: number }) {
  return (
    <>
      {labIngredients.map((slot, i) => {
        const d = Math.abs(value - i)
        return (
          <Img
            key={slot}
            slot={slot}
            alt=""
            sizes={LENS_SIZES}
            className="absolute inset-0 block"
            style={{ opacity: clamp(1 - d * 1.6), visibility: d < 0.7 ? 'visible' : 'hidden' }}
            imgClassName="h-full w-full object-cover"
            imgStyle={{ transform: `${FRAME[slot]} scale(${1 + d * 0.08})` }}
          />
        )
      })}
    </>
  )
}

type Cell = { x: number; y: number; r: number; big: boolean; d: string }

/**
 * A closed, irregular blob of unit size around (0, 0), already stretched and turned, so it can be scaled
 * without rotating its fill: the shading stays lit from above whatever the cell's orientation.
 */
function blobPath(r: () => number) {
  const n = 9
  const ax = 0.8 + r() * 0.4
  const ay = 0.55 + r() * 0.35
  const rot = r() * Math.PI
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2
    const k = 0.78 + r() * 0.36
    const x = Math.cos(a) * ax * k
    const y = Math.sin(a) * ay * k
    return [x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)]
  })
  // Catmull-Rom through the points, as cubic Béziers
  let d = `M${pts[0][0].toFixed(3)} ${pts[0][1].toFixed(3)}`
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n]
    const p1 = pts[i]
    const p2 = pts[(i + 1) % n]
    const p3 = pts[(i + 2) % n]
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += `C${c1[0].toFixed(3)} ${c1[1].toFixed(3)} ${c2[0].toFixed(3)} ${c2[1].toFixed(3)} ${p2[0].toFixed(3)} ${p2[1].toFixed(3)}`
  }
  return d + 'Z'
}

/** The alveoli of a crumb slice (a few large, many small), spread by dart throwing so they do not clump. */
function buildCells(): { cells: Cell[]; pores: string } {
  const r = mulberry32(62)
  const cells: Cell[] = []
  for (let tries = 0; cells.length < 170 && tries < 9000; tries++) {
    const big = cells.length < 42
    const rad = big ? 1.8 + 2.2 * Math.pow(r(), 1.6) : 0.55 + 0.9 * r()
    const x = r() * 104 - 2
    const y = r() * 104 - 2
    if (cells.some((c) => Math.hypot(c.x - x, c.y - y) < (c.r + rad) * 1.25 + 0.6)) continue
    cells.push({ x, y, r: rad, big, d: blobPath(r) })
  }
  // fine pores of the crumb itself, one static path
  let pores = ''
  for (let i = 0; i < 420; i++) {
    const x = r() * 100
    const y = r() * 100
    const q = 0.16 + r() * 0.3
    pores += `M${(x - q).toFixed(2)} ${y.toFixed(2)}a${q.toFixed(2)} ${q.toFixed(2)} 0 1 0 ${(2 * q).toFixed(2)} 0a${q.toFixed(2)} ${q.toFixed(2)} 0 1 0 ${(-2 * q).toFixed(2)} 0`
  }
  return { cells, pores }
}

/**
 * Measure: a crumb cross-section. The wetter the dough, the larger its alveoli and the more the big ones open
 * and merge (a 50 % dough bakes tight and even, an 80 % one bakes open).
 */
export const CrumbLens = memo(function CrumbLens({ value }: { value: number }) {
  const { cells, pores } = useMemo(buildCells, [])
  const h = clamp((value - 50) / 30)
  const grow = 0.6 + 0.95 * h
  const open = 1 + 0.75 * Math.pow(h, 1.4)
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <radialGradient id="lab-crumb" cx="50%" cy="42%" r="72%">
          <stop offset="0" stopColor="#f1e1c0" />
          <stop offset="1" stopColor="#d9bf90" />
        </radialGradient>
        {/* inside a cell: the upper wall in shadow, the lower wall catching the light */}
        <linearGradient id="lab-cell" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5e3f22" />
          <stop offset="0.45" stopColor="#8f6a3e" />
          <stop offset="1" stopColor="#d6b98a" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill="url(#lab-crumb)" />
      <path d={pores} fill="#b8956a" opacity={0.45} />
      {cells.map((c, i) => (
        <path
          key={i}
          d={c.d}
          transform={`translate(${c.x.toFixed(2)} ${c.y.toFixed(2)}) scale(${(c.r * grow * (c.big ? open : 1)).toFixed(3)})`}
          fill="url(#lab-cell)"
        />
      ))}
    </svg>
  )
})

/** Butter layers of the dough block after n single folds, as [top, bottom] in 0..1 of its height. */
function butterLayers(n: number): [number, number][] {
  let layers: [number, number][] = [[0.3, 0.7]]
  for (let k = 0; k < n; k++)
    layers = [0, 1, 2].flatMap((j) => layers.map(([a, b]) => [(j + a) / 3, (j + b) / 3] as [number, number]))
  return layers
}

const BAND_TOP = 30
const BAND_H = 40
const DOUGH = '#efdcb7'
const BUTTER = '#c9963c'

function Block({ layers, x, y, h }: { layers: [number, number][]; x: number; y: number; h: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="100" height={h} fill={DOUGH} />
      {layers.map(([a, b], i) => (
        <rect key={i} y={a * h} width="100" height={Math.max(0.25, (b - a) * h)} fill={BUTTER} />
      ))}
    </g>
  )
}

/**
 * Craft: the laminated dough in cross-section. A single fold lays the left and right thirds over the middle,
 * then the block is rolled back to its thickness: three times the butter layers (1 → 3 → 9 → 27).
 */
export const LaminationLens = memo(function LaminationLens({ value }: { value: number }) {
  const n = Math.min(2, Math.floor(value))
  const f = value >= 3 ? 1 : value - n
  const stacks = useMemo(() => [0, 1, 2, 3].map(butterLayers), [])
  const third = BAND_H / 3
  // the middle copy is rolled thin while the outer thirds fold in from each side
  const midH = lerp(BAND_H, third, smoothstep(0.15, 0.85, f))
  const left = lerp(-104, 0, smoothstep(0, 0.6, f))
  const right = lerp(104, 0, smoothstep(0.35, 0.95, f))
  const settled = f <= 0.001 || f >= 0.999
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <pattern id="lab-grid" width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M10 0H0V10" fill="none" stroke="rgba(245,239,230,.06)" strokeWidth="0.3" />
        </pattern>
        {/* the rounded edge of a folded third, shaded as it turns away */}
        <linearGradient id="lab-fold">
          <stop offset="0" stopColor="#3a2412" stopOpacity="0" />
          <stop offset="1" stopColor="#3a2412" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill="#1c140f" />
      <rect width="100" height="100" fill="url(#lab-grid)" />
      {settled ? (
        <Block layers={stacks[f >= 0.999 ? n + 1 : n]} x={0} y={BAND_TOP} h={BAND_H} />
      ) : (
        <>
          <Block layers={stacks[n]} x={0} y={BAND_TOP + (BAND_H - midH) / 2} h={midH} />
          {/* the outer thirds, each with its shadow and its fold edge leading */}
          <rect x={left} y={BAND_TOP + 0.8} width="100" height={third} fill="rgba(0,0,0,.35)" />
          <Block layers={stacks[n]} x={left} y={BAND_TOP} h={third} />
          <rect x={left + 97} y={BAND_TOP} width="3" height={third} fill="url(#lab-fold)" />
          <rect x={right} y={BAND_TOP + 2 * third - 0.8} width="100" height={third} fill="rgba(0,0,0,.35)" />
          <Block layers={stacks[n]} x={right} y={BAND_TOP + 2 * third} h={third} />
          <rect
            x={right}
            y={BAND_TOP + 2 * third}
            width="3"
            height={third}
            fill="url(#lab-fold)"
            transform={`rotate(180 ${right + 1.5} ${BAND_TOP + 2.5 * third})`}
          />
        </>
      )}
    </svg>
  )
})

/** Filter keyframes of the croissant render (golden as rendered at 18 min): raw dough → baked → overdone. */
const BAKE = [
  { m: 0, b: 1.45, s: 0.2, c: 0.8, sep: 0.15 },
  { m: 9, b: 1.2, s: 0.55, c: 0.9, sep: 0.12 },
  { m: 18, b: 1, s: 1, c: 1, sep: 0 },
  { m: 24, b: 0.55, s: 1.2, c: 1.15, sep: 0.3 },
]

function bakeFilter(m: number) {
  let i = 0
  while (i < BAKE.length - 2 && m > BAKE[i + 1].m) i++
  const a = BAKE[i]
  const z = BAKE[i + 1]
  const t = clamp((m - a.m) / (z.m - a.m))
  const v = (k: 'b' | 's' | 'c' | 'sep') => lerp(a[k], z[k], t).toFixed(3)
  return `brightness(${v('b')}) saturate(${v('s')}) contrast(${v('c')}) sepia(${v('sep')})`
}

/** Finish: the croissant in the oven: it rises over the first minutes, then colours (and burns if left in). */
export function BakeLens({ value }: { value: number }) {
  const rise = lerp(0.88, 1, smoothstep(0, 11, value))
  return (
    <>
      <Img
        slot={labBakeSlot}
        alt=""
        sizes={LENS_SIZES}
        className="absolute inset-0 block"
        imgClassName="h-full w-full object-cover"
        imgStyle={{
          transform: `translate(5%, -9%) scale(${(1.4 * rise).toFixed(3)})`,
          filter: bakeFilter(value),
        }}
      />
      {/* oven heat */}
      <div
        className="absolute inset-0 mix-blend-screen"
        style={{
          opacity: smoothstep(0, 24, value) * 0.5,
          background: 'radial-gradient(60% 50% at 50% 55%, rgba(199,123,67,.45), transparent 70%)',
        }}
      />
    </>
  )
}
