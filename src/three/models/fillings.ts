import * as THREE from 'three'
import { makeNoise2D, mulberry32, smoothstep } from '../math'
import type { FaceSampler } from './scanCroissant'
import type { FillingId } from '@/content/site'

/**
 * The composer's fillings, laid on the scanned croissant's cut face as a cook would: spreads with a knife, slices
 * folded or overlapping, drizzles piped by hand. Each filling is a handful of pieces; a piece keeps its resting
 * transform in `rest`, so the scene can drop it in, squash it and pop it out.
 */
export type Piece = {
  object: THREE.Object3D
  rest: { position: THREE.Vector3; quaternion: THREE.Quaternion; scale: THREE.Vector3 }
  delay: number
}
export type Filling = {
  group: THREE.Group
  pieces: Piece[]
  /** Where it goes in the stack (see LAYERING) and how much height it adds to it. */
  kind: Kind
  height: number
  dispose: () => void
}

/**
 * How fillings stack, whatever order they were chosen in: spreads go on the bread, then slices and the rest,
 * and a drizzle goes over everything.
 */
type Kind = 'spread' | 'layer' | 'drizzle'
export const LAYERING: Record<Kind, number> = { spread: 0, layer: 1, drizzle: 2 }
const KIND: Record<FillingId, [Kind, number]> = {
  chocolate: ['spread', 0.032],
  pistachio: ['spread', 0.034],
  praline: ['spread', 0.032],
  qishta: ['spread', 0.05],
  turkey: ['layer', 0.045],
  emmental: ['layer', 0.02],
  cheddar: ['layer', 0.016],
  mozzarella: ['layer', 0.04],
  tomato: ['layer', 0.022],
  salmon: ['layer', 0.045],
  caviar: ['layer', 0.05],
  corn: ['layer', 0.045],
  strawberry: ['layer', 0.024],
  caramel: ['drizzle', 0.012],
}

const TAU = Math.PI * 2
/** Pieces are modelled at true size (1 unit = 10 cm: the croissant is 2 long, its cut face about 0.6 across). */
const PIECE_SCALE = 1
const { noise, fbm } = makeNoise2D(23)

const hashOf = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7)

/** Spots along the middle of the cut face, following its curve; `q` across the face, `y` its height. */
function spots(face: FaceSampler, n: number, r: () => number, spread = 0.26, from = 0.2, to = 0.8) {
  return Array.from({ length: n }, (_, i) => {
    const u = from + ((to - from) * (i + 0.5)) / n + (r() - 0.5) * ((to - from) / n) * 0.8
    const q = 0.5 + (r() - 0.5) * 2 * spread
    const p = new THREE.Vector3()
    const half = face.at(u, q, p)
    // direction along the crescent at this spot, to lay long pieces with the curve
    const a = new THREE.Vector3()
    const b = new THREE.Vector3()
    face.at(Math.min(1, u + 0.01), q, a)
    face.at(Math.max(0, u - 0.01), q, b)
    // the yaw that lays a piece's long side (its x axis) along the face
    const along = Math.atan2(-(a.z - b.z), a.x - b.x)
    return { p, half, along, u, q }
  })
}

/** Moves a geometry built in place on the face to its own centre, so it squashes about itself; returns its place. */
function centered(g: THREE.BufferGeometry) {
  g.computeBoundingBox()
  const b = g.boundingBox!
  const c = new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2)
  g.translate(-c.x, -c.y, -c.z)
  return c
}

const canvas = (w: number, h = w) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}
const texture = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

// --- shapes ---------------------------------------------------------------------------------------------------

type Spread = {
  geometry: THREE.BufferGeometry
  at: THREE.Vector3
  /** A point on the spread's surface (u along the croissant, q across), in the face's frame. */
  top: (u: number, q: number, out: THREE.Vector3) => THREE.Vector3
}

/**
 * A spread laid on the cut face with a knife: an even layer that thins out at an uneven edge, with the soft ridges
 * the blade leaves.
 */
function spread(face: FaceSampler, r: () => number, thick: number, inset = 0) {
  const u0 = 0.12 + inset
  const u1 = 0.88 - inset
  const q0 = 0.12 + inset * 1.6
  const q1 = 0.88 - inset * 1.6
  const U = 72
  const Q = 22
  const seed = r() * 40
  const height = (u: number, q: number) => {
    const lo = q0 + 0.07 * (noise(u * 9 + seed, 1) - 0.5)
    const hi = q1 + 0.07 * (noise(u * 9 + seed, 5) - 0.5)
    const a = u0 + 0.03 * (noise(q * 5, seed) - 0.5)
    const b = u1 + 0.03 * (noise(q * 5, seed + 3) - 0.5)
    const e = Math.min(
      smoothstep(lo, lo + 0.14, q),
      smoothstep(hi, hi - 0.14, q),
      smoothstep(a, a + 0.05, u),
      smoothstep(b, b - 0.05, u),
    )
    const ridge = 0.14 * Math.sin(u * 64 + 7 * fbm(u * 3 + seed, q * 2))
    const body = e > 0 ? thick * Math.sqrt(e) * (0.78 + 0.4 * fbm(u * 10 + seed, q * 6) + ridge) : 0
    // past its edge the layer dips under what is below, so its edge is where it meets it, never a cut
    return body - thick * 0.8 * (1 - smoothstep(0, 0.3, e))
  }
  const pos: number[] = []
  const P = new THREE.Vector3()
  for (let i = 0; i <= U; i++)
    for (let j = 0; j <= Q; j++) {
      const u = THREE.MathUtils.lerp(u0 - 0.03, u1 + 0.03, i / U)
      const q = THREE.MathUtils.clamp(THREE.MathUtils.lerp(q0 - 0.06, q1 + 0.06, j / Q), 0, 1)
      face.at(u, q, P)
      pos.push(P.x, P.y + height(u, q), P.z)
    }
  const idx: number[] = []
  const at = (i: number, j: number) => i * (Q + 1) + j
  for (let i = 0; i < U; i++)
    for (let j = 0; j < Q; j++) {
      const a = at(i, j)
      const b = at(i + 1, j)
      const c = at(i + 1, j + 1)
      const d = at(i, j + 1)
      idx.push(a, b, c, a, c, d)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  const where = centered(g)
  return {
    geometry: g,
    at: where,
    top: (u: number, q: number, out: THREE.Vector3) => {
      face.at(u, q, out)
      out.y += height(u, q)
      return out
    },
  } satisfies Spread
}

type SliceColors = { centre: string; mid: string; rim: string; fat?: string }

/**
 * A thin slice of meat or fish, loosely folded: a broad oval in soft waves, its smoked rim darker; with `fat`, the
 * fine pale lines that run across smoked salmon.
 */
function foldedSlice(r: () => number, colors: SliceColors, w = 0.3, depth = 0.2) {
  const g = new THREE.RingGeometry(0.001, 1, 48, 12)
  g.rotateX(-Math.PI / 2)
  const P = g.getAttribute('position') as THREE.BufferAttribute
  const rgb: number[] = []
  const centre = new THREE.Color(colors.centre)
  const mid = new THREE.Color(colors.mid)
  const rim = new THREE.Color(colors.rim)
  const fat = colors.fat ? new THREE.Color(colors.fat) : null
  const c = new THREE.Color()
  const phase = r() * TAU
  const fold = 0.35 + r() * 0.3
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i)
    const z = P.getZ(i)
    const d = Math.hypot(x, z)
    const wob = 1 + 0.05 * (noise(Math.atan2(z, x) * 2 + phase, 3) - 0.5)
    const X = x * w * wob
    const Z = z * depth * wob
    // two soft folds along its length, the far side lifting where it was folded over
    let y = 0.028 * Math.sin(x * Math.PI * 1.5 + phase) * (0.35 + 0.65 * Math.abs(z))
    y += z > fold ? (z - fold) ** 2 * 0.22 : 0
    y -= 0.018 * d * d
    P.setXYZ(i, X, y + 0.02, Z)
    c.copy(centre)
      .lerp(mid, smoothstep(0.2, 0.85, d))
      .lerp(rim, smoothstep(0.86, 1, d))
    if (fat) c.lerp(fat, Math.pow(0.5 + 0.5 * Math.sin(x * 22 + z * 9 + phase), 16) * 0.6)
    c.multiplyScalar(0.94 + 0.1 * noise(X * 60, Z * 60))
    rgb.push(c.r, c.g, c.b)
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3))
  g.computeVertexNormals()
  return g
}

/** A thin square cheese slice with round eyes through it, its corners falling away over what is below. */
function cheeseSlice(r: () => number, size: number, eyes: number) {
  const h = size / 2
  const c = size * 0.06
  const shape = new THREE.Shape()
  shape.moveTo(-h + c, -h)
  shape.lineTo(h - c, -h)
  shape.quadraticCurveTo(h, -h, h, -h + c)
  shape.lineTo(h, h - c)
  shape.quadraticCurveTo(h, h, h - c, h)
  shape.lineTo(-h + c, h)
  shape.quadraticCurveTo(-h, h, -h, h - c)
  shape.lineTo(-h, -h + c)
  shape.quadraticCurveTo(-h, -h, -h + c, -h)
  const placed: [number, number, number][] = []
  for (let tries = 0; placed.length < eyes && tries < 80; tries++) {
    const rad = size * (0.04 + r() * 0.06)
    const room = h - rad - size * 0.06
    const x = (r() * 2 - 1) * room
    const y = (r() * 2 - 1) * room
    if (placed.some(([px, py, pr]) => Math.hypot(px - x, py - y) < pr + rad + size * 0.05)) continue
    placed.push([x, y, rad])
    const eye = new THREE.Path()
    eye.absellipse(x, y, rad, rad * (0.82 + r() * 0.18), 0, TAU, true, r() * Math.PI)
    shape.holes.push(eye)
  }
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: size * 0.025,
    bevelEnabled: true,
    bevelSize: size * 0.006,
    bevelThickness: size * 0.006,
    bevelSegments: 1,
    curveSegments: 14,
  })
  g.rotateX(-Math.PI / 2)
  // the slice droops where it hangs past the crumb (front and back), and sags a little in the middle
  const pos = g.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / h
    const z = pos.getZ(i) / h
    pos.setY(i, pos.getY(i) - size * 0.35 * smoothstep(0.35, 1, Math.abs(z)) ** 1.6 - size * 0.04 * x * x)
  }
  g.computeVertexNormals()
  return g
}

/** A sheet draped over what is below (cheddar): its edges fall away. */
function drape(w: number, d: number, sag: number) {
  const g = new THREE.BoxGeometry(w, 0.008, d, 16, 1, 16)
  const pos = g.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = (pos.getX(i) / w) * 2
    const z = (pos.getZ(i) / d) * 2
    pos.setY(i, pos.getY(i) - sag * (x * x * 0.4 + smoothstep(0.3, 1, Math.abs(z)) ** 1.5 * 1.6))
  }
  g.computeVertexNormals()
  return g
}

/** A drizzle piped back and forth across the face by hand, settled flat. */
function drizzle(face: FaceSampler, r: () => number, radius: number, passes: number, lift = 0) {
  const pts: THREE.Vector3[] = []
  const P = new THREE.Vector3()
  const seed = r() * 30
  for (let k = 0; k < passes; k++) {
    const a = 0.16 + (0.68 * k) / passes + (r() - 0.5) * 0.03
    const b = 0.16 + (0.68 * (k + 1)) / passes + (r() - 0.5) * 0.03
    const qa = k % 2 ? 0.1 + r() * 0.12 : 0.78 + r() * 0.12
    const qb = k % 2 ? 0.78 + r() * 0.12 : 0.1 + r() * 0.12
    for (let j = 0; j < 10; j++) {
      const t = j / 10
      const u = THREE.MathUtils.lerp(a, b, t) + (noise(k * 2.3 + t * 3, seed) - 0.5) * 0.02
      face.at(u, THREE.MathUtils.lerp(qa, qb, t), P)
      pts.push(P.clone().setY(P.y + lift))
    }
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
  const g = new THREE.TubeGeometry(curve, pts.length * 4, radius, 8, false)
  const at = centered(g)
  // a piped line slumps: wider than it is high
  g.scale(1, 0.5, 1)
  return { geometry: g, at }
}

/** A tomato slice: the skin, the red wall and the walls between the chambers, the seeds in their gel. */
function tomatoTexture(r: () => number) {
  const s = 256
  const [c, ctx] = canvas(s)
  const m = s / 2
  ctx.fillStyle = '#9e2216'
  ctx.beginPath()
  ctx.arc(m, m, m, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#c63b26'
  ctx.beginPath()
  ctx.arc(m, m, m - 5, 0, TAU)
  ctx.fill()
  const n = 3 + Math.floor(r() * 2)
  const turn = r() * TAU
  for (let k = 0; k < n; k++) {
    const a0 = turn + (k / n) * TAU + 0.2
    const a1 = turn + ((k + 1) / n) * TAU - 0.2
    // the chamber: glossy orange-red gel
    const g = ctx.createRadialGradient(m, m, 20, m, m, 100)
    g.addColorStop(0, '#f08f55')
    g.addColorStop(0.7, '#e7663a')
    g.addColorStop(1, '#d94d2f')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(m, m, 98, a0, a1)
    ctx.arc(m, m, 30, a1 - 0.05, a0 + 0.05, true)
    ctx.closePath()
    ctx.fill()
    // seeds in the gel, along the middle of the chamber
    for (let i = 0; i < 6; i++) {
      const a = a0 + ((a1 - a0) * (i + 0.5)) / 6
      const d = 58 + (r() - 0.5) * 22
      ctx.save()
      ctx.translate(m + Math.cos(a) * d, m + Math.sin(a) * d)
      ctx.rotate(a)
      ctx.fillStyle = 'rgba(244,222,150,0.95)'
      ctx.beginPath()
      ctx.ellipse(0, 0, 6, 3.6, 0, 0, TAU)
      ctx.fill()
      ctx.fillStyle = 'rgba(255,240,200,0.35)'
      ctx.beginPath()
      ctx.ellipse(0, 0, 9, 6, 0, 0, TAU)
      ctx.fill()
      ctx.restore()
    }
  }
  // the pale core
  const core = ctx.createRadialGradient(m, m, 0, m, m, 32)
  core.addColorStop(0, '#f2a27c')
  core.addColorStop(1, '#de5b3c')
  ctx.fillStyle = core
  ctx.beginPath()
  ctx.arc(m, m, 30, 0, TAU)
  ctx.fill()
  return texture(c)
}

/** A strawberry sliced lengthwise: red edge, pale pink flesh, the white heart running up the middle. */
function strawberrySlice() {
  const w = 0.11
  const h = 0.15
  const shape = new THREE.Shape()
  shape.moveTo(0, -h)
  shape.bezierCurveTo(w * 0.9, -h * 0.55, w * 1.15, h * 0.55, w * 0.45, h * 0.95)
  shape.quadraticCurveTo(0, h * 1.05, -w * 0.45, h * 0.95)
  shape.bezierCurveTo(-w * 1.15, h * 0.55, -w * 0.9, -h * 0.55, 0, -h)
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelSize: 0.003,
    bevelThickness: 0.003,
    bevelSegments: 2,
    curveSegments: 18,
  })
  g.rotateX(-Math.PI / 2)
  // cap UVs follow the shape: map them onto the texture's square
  const uv = g.getAttribute('uv') as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (2.4 * w) + 0.5, uv.getY(i) / (2.2 * h) + 0.5)
  const [c, ctx] = canvas(256)
  ctx.fillStyle = '#c21d2b'
  ctx.fillRect(0, 0, 256, 256)
  const flesh = ctx.createRadialGradient(128, 140, 10, 128, 128, 110)
  flesh.addColorStop(0, '#fbe0da')
  flesh.addColorStop(0.55, '#f2a5a0')
  flesh.addColorStop(0.85, '#e0505a')
  flesh.addColorStop(1, '#c21d2b')
  ctx.fillStyle = flesh
  ctx.beginPath()
  ctx.ellipse(128, 128, 96, 106, 0, 0, TAU)
  ctx.fill()
  // the white heart and its fibres reaching out to the seeds
  ctx.strokeStyle = 'rgba(255,248,240,0.75)'
  ctx.lineWidth = 9
  ctx.beginPath()
  ctx.moveTo(128, 30)
  ctx.quadraticCurveTo(122, 128, 128, 220)
  ctx.stroke()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(255,240,235,0.45)'
  for (let i = 0; i < 14; i++) {
    const y = 50 + i * 12
    ctx.beginPath()
    ctx.moveTo(128, y)
    ctx.quadraticCurveTo(128 + (i % 2 ? 40 : -40), y + 6, 128 + (i % 2 ? 84 : -84), y + 18)
    ctx.stroke()
  }
  const t = texture(c)
  return { geometry: g, map: t }
}

// --- materials ------------------------------------------------------------------------------------------------

/**
 * All fillings use the standard material: plain ones then share one shader program, so the composer compiles a
 * handful of programs up front instead of one per filling (each physical variant takes a second or more to link
 * on Windows, and would stall the page the first time that filling is picked). Gloss comes from low roughness.
 */
const phys = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.55, side: THREE.DoubleSide, ...o })

const glossy = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  phys(color, { roughness: 0.16, ...o })

/** A spread or a drizzle lies right on the crumb: it must win where it thins to nothing. */
const onCrumb = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }

// --- builders -------------------------------------------------------------------------------------------------

type Out = {
  add: (o: THREE.Object3D, at: THREE.Vector3, yaw?: number, tilt?: number, grow?: boolean) => void
}
type Owned = THREE.Material | THREE.BufferGeometry | THREE.Texture
/** `inset`: a spread laid over another spread keeps a little inside it. */
type Build = (
  r: () => number,
  out: Out,
  own: <X extends Owned>(x: X) => X,
  face: FaceSampler,
  inset: number,
) => void

/** Bits scattered over a spread (nuts, chunks): one instanced mesh per filling. */
function sprinkle(
  out: Out,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  count: number,
  r: () => number,
  place: (i: number, p: THREE.Vector3) => void,
  size: () => number,
  colors?: THREE.Color[],
) {
  const mesh = new THREE.InstancedMesh(geometry, material, count)
  const M = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const p = new THREE.Vector3()
  const centre = new THREE.Vector3()
  const all: THREE.Vector3[] = []
  for (let i = 0; i < count; i++) {
    place(i, p)
    all.push(p.clone())
    centre.add(p)
  }
  centre.divideScalar(count)
  all.forEach((v, i) => {
    const s = size()
    q.setFromEuler(e.set((r() - 0.5) * 1.2, r() * TAU, (r() - 0.5) * 1.2))
    M.compose(v.sub(centre), q, new THREE.Vector3(s, s, s))
    mesh.setMatrixAt(i, M)
    if (colors) mesh.setColorAt(i, colors[Math.floor(r() * colors.length)])
  })
  out.add(mesh, centre, 0, 0, false)
}

const BUILDERS: Record<FillingId, Build> = {
  turkey(r, out, own, face) {
    const m = own(
      phys('#ffffff', {
        vertexColors: true,
        roughness: 0.5,
      }),
    )
    for (const s of spots(face, 3, r, 0.06, 0.22, 0.78)) {
      const g = own(foldedSlice(r, { centre: '#efd0bf', mid: '#e2b29c', rim: '#b47458' }))
      out.add(new THREE.Mesh(g, m), s.p, s.along + (r() - 0.5) * 0.5, 0.08)
    }
  },
  emmental(r, out, own, face) {
    const m = own(phys('#f1d98e', { roughness: 0.48 }))
    spots(face, 3, r, 0.05, 0.22, 0.78).forEach((s, i) => {
      const g = own(cheeseSlice(r, 0.62, 4 + Math.floor(r() * 3)))
      // each slice a hair above the last, so overlapping slices do not flicker
      out.add(
        new THREE.Mesh(g, m),
        s.p.clone().setY(s.p.y + 0.012 + i * 0.006),
        s.along + (r() - 0.5) * 0.35,
        0.06,
      )
    })
  },
  cheddar(r, out, own, face) {
    const m = own(phys('#e99a37', { roughness: 0.46 }))
    spots(face, 3, r, 0.04, 0.22, 0.78).forEach((s, i) => {
      const g = own(drape(0.5, 0.56, 0.06 + r() * 0.02))
      out.add(
        new THREE.Mesh(g, m),
        s.p.clone().setY(s.p.y + 0.01 + i * 0.006),
        s.along + (r() - 0.5) * 0.3,
        0,
      )
    })
  },
  mozzarella(r, out, own, face) {
    const m = own(
      phys('#f5f1e6', {
        roughness: 0.3,
      }),
    )
    for (const s of spots(face, 3, r, 0.1)) {
      const g = own(new THREE.CylinderGeometry(0.2, 0.21, 0.04, 48, 1))
      // fresh mozzarella: soft, never quite round
      const P = g.getAttribute('position') as THREE.BufferAttribute
      const k = r() * 10
      for (let i = 0; i < P.count; i++) {
        const a = Math.atan2(P.getZ(i), P.getX(i))
        const f = 1 + 0.08 * (noise(a * 1.5 + k, 2) - 0.5)
        P.setXYZ(i, P.getX(i) * f * 1.12, P.getY(i), P.getZ(i) * f * 0.9)
      }
      g.computeVertexNormals()
      out.add(new THREE.Mesh(g, m), s.p.clone().setY(s.p.y + 0.02), r() * TAU, 0.08)
    }
  },
  tomato(r, out, own, face) {
    const side = own(glossy('#a8271a', { roughness: 0.35 }))
    for (const s of spots(face, 3, r, 0.1)) {
      const face2 = own(glossy('#ffffff', { map: own(tomatoTexture(r)), roughness: 0.3 }))
      const g = own(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 56))
      out.add(new THREE.Mesh(g, [side, face2, face2]), s.p.clone().setY(s.p.y + 0.01), r() * TAU, 0.08)
    }
  },
  salmon(r, out, own, face) {
    const m = own(phys('#ffffff', { vertexColors: true, roughness: 0.34 }))
    for (const s of spots(face, 3, r, 0.08)) {
      const g = own(
        foldedSlice(r, { centre: '#f2916a', mid: '#ee8058', rim: '#d0613c', fat: '#fbd6c4' }, 0.28, 0.17),
      )
      out.add(new THREE.Mesh(g, m), s.p, s.along + (r() - 0.5) * 0.5, 0.05)
    }
  },
  caviar(r, out, own, face) {
    const g = own(new THREE.SphereGeometry(0.014, 10, 8))
    const m = own(glossy('#1d1a19', { metalness: 0.3, roughness: 0.12 }))
    for (const s of spots(face, 3, r, 0.1)) {
      const mound = new THREE.InstancedMesh(g, m, 240)
      const M = new THREE.Matrix4()
      for (let i = 0; i < 240; i++) {
        const a = r() * TAU
        const d = Math.sqrt(r()) * 0.13
        const h = (1 - (d / 0.13) ** 2) * 0.06
        M.makeTranslation(Math.cos(a) * d, h, Math.sin(a) * d)
        mound.setMatrixAt(i, M)
      }
      out.add(mound, s.p, 0, 0)
    }
  },
  corn(r, out, own, face) {
    const g = own(new THREE.SphereGeometry(0.036, 12, 8))
    g.scale(1, 0.75, 0.85)
    const m = own(glossy('#f0bf3a', { roughness: 0.35 }))
    for (const s of spots(face, 4, r, 0.18)) {
      const heap = new THREE.InstancedMesh(g, m, 22)
      const M = new THREE.Matrix4()
      const Q = new THREE.Quaternion()
      for (let i = 0; i < 22; i++) {
        const a = r() * TAU
        const d = Math.sqrt(r()) * 0.14
        Q.setFromEuler(new THREE.Euler(r() * 3, r() * 3, 0))
        M.compose(
          new THREE.Vector3(Math.cos(a) * d, 0.02 + r() * 0.03, Math.sin(a) * d),
          Q,
          new THREE.Vector3(1, 1, 1),
        )
        heap.setMatrixAt(i, M)
      }
      out.add(heap, s.p, 0, 0)
    }
  },
  chocolate(r, out, own, face, inset) {
    // a dark ganache spread, glossy, with chunks of chocolate pressed into it
    const choc = own(glossy('#3a1c0f', { roughness: 0.24, ...onCrumb }))
    const layer = spread(face, r, 0.03, inset)
    out.add(new THREE.Mesh(own(layer.geometry), choc), layer.at, 0, 0, false)
    const chunk = own(new THREE.BoxGeometry(1, 0.6, 0.8))
    const pt = new THREE.Vector3()
    sprinkle(
      out,
      chunk,
      own(glossy('#2e160b', { roughness: 0.35 })),
      12,
      r,
      (_, p) => p.copy(layer.top(0.18 + r() * 0.64, 0.25 + r() * 0.5, pt)).setY(pt.y + 0.008),
      () => 0.05 + r() * 0.03,
    )
  },
  pistachio(r, out, own, face, inset) {
    const cream = own(phys('#a3a95a', { roughness: 0.42, ...onCrumb }))
    const layer = spread(face, r, 0.034, inset)
    out.add(new THREE.Mesh(own(layer.geometry), cream), layer.at, 0, 0, false)
    const bit = own(new THREE.IcosahedronGeometry(1, 0))
    const pt = new THREE.Vector3()
    sprinkle(
      out,
      bit,
      own(new THREE.MeshStandardMaterial({ roughness: 0.55, flatShading: true })),
      70,
      r,
      (_, p) => p.copy(layer.top(0.16 + r() * 0.68, 0.2 + r() * 0.6, pt)).setY(pt.y + 0.005),
      () => 0.016 + r() * 0.018,
      ['#6c9a2c', '#7fa83a', '#a9c05a', '#7a3e48', '#c3b46c'].map((c) => new THREE.Color(c)),
    )
  },
  praline(r, out, own, face, inset) {
    const cream = own(glossy('#80502c', { roughness: 0.28, ...onCrumb }))
    const layer = spread(face, r, 0.032, inset)
    out.add(new THREE.Mesh(own(layer.geometry), cream), layer.at, 0, 0, false)
    // hazelnut halves, cut side up
    const half = own(new THREE.SphereGeometry(1, 16, 10, 0, TAU, 0, Math.PI / 2))
    half.rotateX(Math.PI)
    half.scale(1, 0.8, 0.9)
    const pt = new THREE.Vector3()
    sprinkle(
      out,
      half,
      own(phys('#e3c592', { roughness: 0.6 })),
      12,
      r,
      (_, p) => p.copy(layer.top(0.2 + r() * 0.6, 0.25 + r() * 0.5, pt)).setY(pt.y + 0.012),
      () => 0.06 + r() * 0.015,
    )
  },
  strawberry(r, out, own, face) {
    const { geometry, map } = strawberrySlice()
    own(geometry)
    own(map)
    const m = own(phys('#ffffff', { map, roughness: 0.32 }))
    // slices fanned along the face, overlapping
    spots(face, 7, r, 0.12).forEach((s, i) => {
      out.add(
        new THREE.Mesh(geometry, m),
        s.p.clone().setY(s.p.y + 0.01 + (i % 2) * 0.008),
        s.along + Math.PI / 2 + (r() - 0.5) * 0.6,
        0.25,
      )
    })
  },
  caramel(r, out, own, face) {
    const m = own(glossy('#b8681f', { roughness: 0.1, ...onCrumb }))
    const line = drizzle(face, r, 0.016, 7, 0.006)
    out.add(new THREE.Mesh(own(line.geometry), m), line.at, 0, 0, false)
    // flakes of sea salt on it
    const flake = own(new THREE.BoxGeometry(1, 0.5, 1))
    const pt = new THREE.Vector3()
    sprinkle(
      out,
      flake,
      own(new THREE.MeshStandardMaterial({ color: '#fbfaf6', roughness: 0.35 })),
      26,
      r,
      (_, p) => {
        face.at(0.18 + r() * 0.64, 0.15 + r() * 0.7, pt)
        p.copy(pt).setY(pt.y + 0.012)
      },
      () => 0.012 + r() * 0.01,
    )
  },
  qishta(r, out, own, face, inset) {
    const cream = own(
      phys('#f7f1e4', {
        roughness: 0.55,
        emissive: new THREE.Color('#2a2620'),
        ...onCrumb,
      }),
    )
    const layer = spread(face, r, 0.042, inset)
    out.add(new THREE.Mesh(own(layer.geometry), cream), layer.at, 0, 0, false)
    const honey = own(glossy('#d8921f', { roughness: 0.06, opacity: 0.88, transparent: true, ...onCrumb }))
    const line = drizzle(face, r, 0.013, 6, 0.05)
    out.add(new THREE.Mesh(own(line.geometry), honey), line.at, 0, 0, false)
  },
}

/**
 * Builds a filling, resting on the cut face. The caller lifts `group` onto the fillings below it (see LAYERING),
 * adds it to the croissant's base and disposes it when the filling is removed. `spreadsBelow`: how many spreads
 * it is laid over, if it is one.
 */
export const fillingKind = (id: FillingId) => KIND[id][0]

export function buildFilling(id: FillingId, face: FaceSampler, spreadsBelow = 0): Filling {
  const r = mulberry32(hashOf(id))
  const group = new THREE.Group()
  group.name = id
  const pieces: Piece[] = []
  const owned: Owned[] = []
  const [kind, height] = KIND[id]
  const lift = 0.003
  const out: Out = {
    add(o, at, yaw = 0, tilt = 0, grow = true) {
      if (grow) o.scale.multiplyScalar(PIECE_SCALE)
      o.position.copy(at)
      o.position.y += lift
      o.quaternion.setFromEuler(new THREE.Euler((r() - 0.5) * tilt, yaw, (r() - 0.5) * tilt, 'YXZ'))
      o.traverse((m) => {
        m.castShadow = true
        m.receiveShadow = true
      })
      group.add(o)
      pieces.push({
        object: o,
        rest: { position: o.position.clone(), quaternion: o.quaternion.clone(), scale: o.scale.clone() },
        delay: pieces.length * 0.05,
      })
    },
  }
  const own = <X extends Owned>(x: X) => {
    owned.push(x)
    return x
  }
  BUILDERS[id](r, out, own, face, Math.min(0.12, spreadsBelow * 0.05))
  return {
    group,
    pieces,
    kind,
    height,
    dispose: () => owned.forEach((x) => x.dispose()),
  }
}
