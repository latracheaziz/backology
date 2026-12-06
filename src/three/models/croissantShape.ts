import * as THREE from 'three'
import { makeNoise2D, smoothstep } from '../math'

/**
 * The croissant, as a parametric solid (local units: about 2 wide, 0.5 tall, resting near y = 0).
 *
 * u (0..1) runs along the crescent from tip to tip; a (radians) runs around the cross-section:
 * a = 0 is the outer edge, π/2 the crown, π the inner (concave) edge, 3π/2 the underside. A horizontal cut at
 * a = 0 / π splits it into a top (0..π) and a bottom (π..2π), which is how the anatomy and the composer open it.
 * k scales the section, so nested shells (crust, lamination, butter) share one shape.
 */

const TAU = Math.PI * 2
const noise = makeNoise2D(9)
/** Shifts the crescent so its footprint centres on the origin. */
const Z_SHIFT = -0.25
const RC = 1.05

export const SPAN = 2.35

/** Spine of the crescent at u: centre point and the outward horizontal normal. */
export function spine(u: number, p: THREE.Vector3, n: THREE.Vector3) {
  const theta = (u - 0.5) * SPAN
  const e = Math.abs(u - 0.5) * 2
  p.set(
    Math.sin(theta) * RC,
    -Math.pow(e, 2.2) * 0.12,
    Math.cos(theta) * RC - RC * 0.55 - Math.pow(e, 3) * 0.25 + Z_SHIFT,
  )
  n.set(Math.sin(theta), 0, Math.cos(theta))
}

/** Number of rolls from tip to tip (odd, so one wide roll sits in the middle). */
const ROLLS = 5

/**
 * Position along the rolls (an integer between two rolls). The middle roll is the widest and the rolls narrow
 * toward the tips; the grooves lean toward the tips on the crown and back underneath, as dough rolled from a
 * triangle does.
 */
function rollPhase(u: number, a: number) {
  const x = u * 2 - 1
  const w = Math.sign(x) * Math.pow(Math.abs(x), 1.35)
  return ((w + 1) / 2) * ROLLS + 0.3 * Math.sin(a) * x
}

/** 1 on a roll's crest, 0 deep in the groove between two rolls. */
export const crest = (u: number, a: number) => Math.pow(Math.abs(Math.sin(Math.PI * rollPhase(u, a))), 0.55)

/** Half-thickness of the section at (u, a), before the top / bottom flattening. */
export function radius(u: number, a: number) {
  const s = Math.sin(Math.PI * u)
  const taper = Math.pow(s, 0.85)
  const lobe = 0.7 + 0.3 * crest(u, a)
  // periodic in a (cos / sin inputs), so the top and bottom halves meet without a crack
  const lumpy = 1 + 0.06 * (noise.fbm(u * 16 + Math.cos(a) * 1.3, Math.sin(a) * 1.3 + 4, 3) - 0.5)
  return (0.46 * taper * lobe * lumpy + 0.03 * Math.pow(s, 0.35)) * 1.02
}

const SP = new THREE.Vector3()
const SN = new THREE.Vector3()

/** Point on the shell of scale k. */
export function point(u: number, a: number, k: number, out: THREE.Vector3) {
  spine(u, SP, SN)
  const r = radius(u, a) * k
  const cx = Math.cos(a)
  const cy = Math.sin(a)
  const flatten = cy < 0 ? 0.36 : 0.8
  return out.set(SP.x + SN.x * cx * r, SP.y + cy * r * flatten, SP.z + SN.z * cx * r)
}

// ---------------------------------------------------------------------------------------------------------------
// Colour
// ---------------------------------------------------------------------------------------------------------------

const hex = (h: string) => new THREE.Color(h)
const PALE = hex('#f1d39c')
const GOLDEN = hex('#cf8636')
const AMBER = hex('#b4642a')
const DEEP = hex('#7d3a16')
const TIP = hex('#5e2a10')
const UNDER = hex('#d9a362')
const CRUMB = hex('#f1d9a8')
const CRUMB_DEEP = hex('#d9ad6c')
const BUTTER = hex('#f2cf6c')
const BUTTER_DEEP = hex('#e2b24a')
const SHEET = hex('#f4dcab')
const SHEET_LINE = hex('#c88540')

const vary = (u: number, a: number, f = 34) =>
  0.88 + noise.fbm(u * f + Math.cos(a) * 2, Math.sin(a) * 2 + 11, 3) * 0.24

/**
 * Egg-washed crust: golden on the rolls, deepest on the crown and the tips, pale in the grooves where the
 * edges of the rolled dough show as fine layers.
 */
export function crustColor(u: number, a: number, out: THREE.Color) {
  const c = crest(u, a)
  const top = Math.sin(a)
  const crown = Math.max(0, top)
  out.copy(PALE).lerp(GOLDEN, smoothstep(0.08, 0.5, c))
  // the crown bakes darker than the sides: amber, then a deep brown on the top of each roll
  out.lerp(AMBER, smoothstep(0.3, 0.8, c) * (0.2 + 0.6 * Math.pow(crown, 1.4)))
  out.lerp(DEEP, smoothstep(0.6, 1, c) * Math.pow(crown, 2.5) * 0.6)
  // the layered edges in the grooves: contour lines of the roll, so they run along each groove
  const layers = 0.5 + 0.5 * Math.sin(c * 44)
  const groove = 1 - smoothstep(0.2, 0.7, c)
  out.lerp(layers > 0.5 ? PALE : AMBER, groove * Math.abs(layers - 0.5) * 0.9)
  out.lerp(TIP, Math.pow(Math.abs(u - 0.5) * 2, 3.5) * 0.8)
  // the underside baked on the tray: flatter colour, lightly mottled
  if (top < -0.15) out.lerp(UNDER, smoothstep(-0.15, -0.6, top) * 0.55)
  // small dark blisters where the egg wash caught
  const blister = noise.fbm(u * 90 + Math.cos(a) * 9, Math.sin(a) * 9 + 3, 2)
  out.lerp(DEEP, smoothstep(0.62, 0.72, blister) * 0.35 * Math.max(0, top))
  return out.multiplyScalar(vary(u, a))
}

/** Inside of a lifted sheet: soft crumb. */
export function crumbColor(u: number, a: number, out: THREE.Color) {
  const lines = Math.pow(0.5 + 0.5 * Math.sin(crest(u, a) * 30), 3)
  return out
    .copy(CRUMB)
    .lerp(CRUMB_DEEP, lines * 0.35)
    .multiplyScalar(vary(u, a, 22))
}

/** Outside of the lamination sheet: dough with the baked lines of each fold, following the rolls. */
export function sheetColor(u: number, a: number, out: THREE.Color) {
  const c = crest(u, a)
  const lines = Math.pow(0.5 + 0.5 * Math.sin(c * 40), 4)
  return out
    .copy(SHEET)
    .lerp(SHEET_LINE, lines * 0.4)
    .lerp(GOLDEN, c * 0.22)
    .multiplyScalar(vary(u, a))
}

export function butterColor(u: number, a: number, out: THREE.Color) {
  const ripple = 0.5 + 0.5 * Math.sin(u * 90 + a * 3)
  return out
    .copy(BUTTER)
    .lerp(BUTTER_DEEP, ripple * 0.35)
    .multiplyScalar(0.94 + noise.fbm(u * 12, a * 2, 2) * 0.12)
}

/** Cut edge of a sheet, across its thickness (q 0 = outside, 1 = inside): `bands` alternating layers. */
export const rimColor =
  (bands: number, outside: (u: number, a: number, out: THREE.Color) => THREE.Color) =>
  (u: number, a: number, q: number, out: THREE.Color) => {
    if (q < 0.08) return outside(u, a, out)
    const layer = 0.5 + 0.5 * Math.cos(q * Math.PI * 2 * bands)
    return out
      .copy(SHEET)
      .lerp(SHEET_LINE, Math.pow(layer, 3) * 0.85)
      .multiplyScalar(vary(u, a, 18))
  }

// ---------------------------------------------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------------------------------------------

type Col = (u: number, a: number, out: THREE.Color) => THREE.Color

/** Collects grids of vertices (position, normal, colour, uv) into one indexed geometry. */
class Builder {
  pos: number[] = []
  nrm: number[] = []
  col: number[] = []
  uv: number[] = []
  idx: number[] = []
  grid(
    rows: number,
    cols: number,
    at: (i: number, j: number, p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color, uv: THREE.Vector2) => void,
  ) {
    const base = this.pos.length / 3
    const p = new THREE.Vector3()
    const n = new THREE.Vector3()
    const c = new THREE.Color()
    const t = new THREE.Vector2()
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        c.setRGB(1, 1, 1)
        at(i, j, p, n, c, t)
        this.pos.push(p.x, p.y, p.z)
        this.nrm.push(n.x, n.y, n.z)
        this.col.push(c.r, c.g, c.b)
        this.uv.push(t.x, t.y)
      }
    // triangles wound so their face normal agrees with the vertex normals
    const row = cols + 1
    const A = new THREE.Vector3()
    const B = new THREE.Vector3()
    const C = new THREE.Vector3()
    const N = new THREE.Vector3()
    const M = new THREE.Vector3()
    const tri = (a: number, b: number, c: number) => {
      A.fromArray(this.pos, a * 3)
      B.fromArray(this.pos, b * 3)
      C.fromArray(this.pos, c * 3)
      N.fromArray(this.nrm, a * 3)
        .add(M.fromArray(this.nrm, b * 3))
        .add(M.fromArray(this.nrm, c * 3))
      B.sub(A)
      C.sub(A)
      const face = B.cross(C)
      if (face.lengthSq() < 1e-16) return
      if (face.dot(N) >= 0) this.idx.push(a, b, c)
      else this.idx.push(a, c, b)
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const a = base + j * row + i
        tri(a, a + 1, a + row)
        tri(a + 1, a + row + 1, a + row)
      }
  }
  build() {
    const g = new THREE.BufferGeometry()
    g.setIndex(this.idx)
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.computeBoundingSphere()
    return g
  }
}

const E = 1e-3
const DU = new THREE.Vector3()
const DA = new THREE.Vector3()
const Q = new THREE.Vector3()

/** Outward normal of the shell k at (u, a), by central differences (periodic in a, so seam-free). */
function shellNormal(u: number, a: number, k: number, p: THREE.Vector3, n: THREE.Vector3) {
  const uu = Math.min(1 - E, Math.max(E, u))
  point(Math.min(1, uu + E), a, k, DU)
  point(Math.max(0, uu - E), a, k, Q)
  DU.sub(Q)
  point(uu, a + E, k, DA)
  point(uu, a - E, k, Q)
  DA.sub(Q)
  n.crossVectors(DU, DA)
  spine(u, SP, SN)
  Q.copy(p).sub(SP)
  if (n.lengthSq() < 1e-14) n.copy(Q)
  if (n.dot(Q) < 0) n.negate()
  if (n.lengthSq() < 1e-14) n.set(0, 1, 0)
  return n.normalize()
}

export type Detail = { u: number; a: number }
export const DETAIL: Record<'high' | 'low', Detail> = {
  high: { u: 280, a: 34 },
  low: { u: 150, a: 20 },
}

/** Surface of shell k over a ∈ [a0, a1]; `inward` builds the inside face (normals reversed). */
function surface(b: Builder, d: Detail, k: number, a0: number, a1: number, color: Col, inward = false) {
  const rows = Math.max(4, Math.round((d.a * Math.abs(a1 - a0)) / Math.PI))
  b.grid(rows, d.u, (i, j, p, n, c, uv) => {
    const u = i / d.u
    const a = a0 + ((a1 - a0) * j) / rows
    point(u, a, k, p)
    shellNormal(u, a, k, p, n)
    if (inward) n.negate()
    color(u, a, c)
    uv.set(u, a / TAU)
  })
}

/** The cut edge of a sheet at angle a, between shells kOut and kIn, facing `side` (-1 / +1 along a). */
function rim(
  b: Builder,
  d: Detail,
  kOut: number,
  kIn: number,
  a: number,
  side: number,
  rows: number,
  color: (u: number, a: number, q: number, out: THREE.Color) => THREE.Color,
) {
  const T = new THREE.Vector3()
  b.grid(rows, d.u, (i, j, p, n, c, uv) => {
    const u = i / d.u
    const q = j / rows
    point(u, a, kOut + (kIn - kOut) * q, p)
    // the cut is horizontal: its face points straight down for a top sheet (up for a bottom one)
    point(u, a + E * side, kOut + (kIn - kOut) * q, T)
    n.set(0, T.y > p.y ? 1 : -1, 0)
    color(u, a, q, c)
    uv.set(u, q)
  })
}

/** Flat cut face across the whole section at shell k, facing up (+1, on the bottom half) or down (-1, the lid). */
function face(b: Builder, d: Detail, k: number, facing: 1 | -1) {
  const rows = 10
  const P0 = new THREE.Vector3()
  const P1 = new THREE.Vector3()
  b.grid(rows, d.u, (i, j, p, n, c, uv) => {
    const u = i / d.u
    const q = j / rows
    point(u, Math.PI, k, P0)
    point(u, 0, k, P1)
    p.copy(P0).lerp(P1, q)
    n.set(0, facing, 0)
    c.setRGB(1, 1, 1)
    uv.set(u * 2.4, q)
  })
}

const P = Math.PI
const lamRim = rimColor(9, sheetColor)
const crustRim = rimColor(3, crustColor)
const butterRim = (u: number, a: number, _q: number, out: THREE.Color) => butterColor(u, a, out)

/**
 * Parts of the croissant, each its own geometry so it can move on its own.
 * - base: the bottom half (outside only; its cut face is `crumb`)
 * - crumb: the honeycomb cut face on top of the base
 * - butter, lamination, crust: nested sheets of the top half (anatomy)
 * - lid, lidFace: the whole top half as one piece and its cut face (composer, sandwich)
 */
const PARTS = {
  base: (b: Builder, d: Detail) => surface(b, d, 1, P, 2 * P, crustColor),
  crumb: (b: Builder, d: Detail) => face(b, d, 1, 1),
  crust: (b: Builder, d: Detail) => {
    surface(b, d, 1, 0, P, crustColor)
    surface(b, d, 0.9, 0, P, crumbColor, true)
    rim(b, d, 1, 0.9, 0, -1, 3, crustRim)
    rim(b, d, 1, 0.9, P, 1, 3, crustRim)
  },
  lamination: (b: Builder, d: Detail) => {
    surface(b, d, 0.86, 0, P, sheetColor)
    surface(b, d, 0.62, 0, P, crumbColor, true)
    rim(b, d, 0.86, 0.62, 0, -1, 36, lamRim)
    rim(b, d, 0.86, 0.62, P, 1, 36, lamRim)
  },
  butter: (b: Builder, d: Detail) => {
    surface(b, d, 0.58, 0, P, butterColor)
    surface(b, d, 0.53, 0, P, butterColor, true)
    rim(b, d, 0.58, 0.53, 0, -1, 2, butterRim)
    rim(b, d, 0.58, 0.53, P, 1, 2, butterRim)
  },
  lid: (b: Builder, d: Detail) => surface(b, d, 1, 0, P, crustColor),
  lidFace: (b: Builder, d: Detail) => face(b, d, 1, -1),
}
export type CroissantMesh = keyof typeof PARTS

const built = new Map<string, THREE.BufferGeometry>()

/**
 * One part of the croissant, built the first time it is asked for and then shared by every croissant on the page
 * (hero, counter, composer): building is the costly step (tens of thousands of noisy vertices), so a canvas that
 * mounts mid-scroll reuses what the hero already built. Shared, so never disposed by a component.
 */
export function croissantPart(quality: 'high' | 'low', name: CroissantMesh) {
  const key = `${quality}:${name}`
  let g = built.get(key)
  if (!g) {
    const b = new Builder()
    PARTS[name](b, DETAIL[quality])
    g = b.build()
    built.set(key, g)
  }
  return g
}

/** Local anchor for a label or a hinge: shell k at (u, a). */
export const anchorAt = (u: number, a: number, k: number) => point(u, a, k, new THREE.Vector3())

/** The lid's hinge: the back of the crescent, at the cut. */
export const HINGE = anchorAt(0.5, 0, 1)

/**
 * A spot on the bottom half's cut face (for fillings): u along the croissant, q across (0 inner edge, 1 outer).
 * Returns the point and the local half-width of the face there.
 */
export function onFace(u: number, q: number, out: THREE.Vector3) {
  const P0 = point(u, Math.PI, 1, new THREE.Vector3())
  point(u, 0, 1, out)
  const width = P0.distanceTo(out)
  out.lerp(P0, 1 - q)
  return width / 2
}
