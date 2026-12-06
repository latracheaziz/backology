import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clamp, lerp, makeNoise2D, mulberry32, smoothstep } from '../math'
import { cutCroissant, SCAN_LENGTH, type CutCroissant } from './scanCroissant'
import type { CollectionId } from '@/content/data'

/**
 * The collection's pieces for the counter, all made from the one photographed croissant (see scanCroissant):
 * the croissant as scanned, three small ones, a pain au chocolat reshaped from it, and three finished pieces —
 * split and filled with almond or pistachio cream, or dipped in chocolate.
 *
 * Toppings are shells grown off the crust: the scan's surface, finely subdivided and pushed out along its normals
 * wherever the topping lies, so they follow every fold of the real croissant. Sizes are real (1 unit = 10 cm).
 */

const TAU = Math.PI * 2
const DOWN = new THREE.Vector3(0, -1, 0)
const UP = new THREE.Vector3(0, 1, 0)
const { noise, fbm } = makeNoise2D(37)

type Disposable = { dispose: () => void }

/** The scan in scene units: along x, centred on x / z, resting on y = 0 (the same frame as `cutCroissant`). */
export function normalizeScan(source: THREE.BufferGeometry) {
  const g = source.clone()
  g.computeBoundingBox()
  const bb = g.boundingBox!
  const s = SCAN_LENGTH / (bb.max.x - bb.min.x)
  g.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2)
  g.scale(s, s, s)
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}

/** The scan as one closed smooth surface (UV seams welded), for toppings that must not crack along a seam. */
function weld(scan: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', scan.getAttribute('position').clone())
  g.setIndex(scan.getIndex()!.clone())
  const w = mergeVertices(g, 1e-4)
  g.dispose()
  w.computeVertexNormals()
  return w
}

/**
 * Splits each triangle in four, `levels` times. New points sit on the curve the normals describe rather than on
 * the flat triangle, so a shell grown from the result is smooth.
 */
function subdivide(geo: THREE.BufferGeometry, levels: number) {
  const pos = Array.from(geo.getAttribute('position').array as ArrayLike<number>)
  const nor = Array.from(geo.getAttribute('normal').array as ArrayLike<number>)
  let idx = Array.from(geo.getIndex()!.array as ArrayLike<number>)
  const A = new THREE.Vector3()
  const B = new THREE.Vector3()
  const NA = new THREE.Vector3()
  const NB = new THREE.Vector3()
  for (let l = 0; l < levels; l++) {
    const mids = new Map<number, number>()
    const mid = (a: number, b: number) => {
      const key = a < b ? a * 4194304 + b : b * 4194304 + a
      const known = mids.get(key)
      if (known !== undefined) return known
      A.fromArray(pos, a * 3)
      B.fromArray(pos, b * 3)
      NA.fromArray(nor, a * 3)
      NB.fromArray(nor, b * 3)
      // the sagitta of the arc through a and b that meets both normals
      const bulge =
        -((NA.x - NB.x) * (B.x - A.x) + (NA.y - NB.y) * (B.y - A.y) + (NA.z - NB.z) * (B.z - A.z)) / 8
      const N = NA.add(NB).normalize()
      const M = A.add(B).multiplyScalar(0.5).addScaledVector(N, bulge)
      const m = pos.length / 3
      pos.push(M.x, M.y, M.z)
      nor.push(N.x, N.y, N.z)
      mids.set(key, m)
      return m
    }
    const next: number[] = []
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t]
      const b = idx[t + 1]
      const c = idx[t + 2]
      const ab = mid(a, b)
      const bc = mid(b, c)
      const ca = mid(c, a)
      next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca)
    }
    idx = next
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

type Topping = {
  /** 0..1: how much topping at this point of the crust (it shows where this is over one half). */
  cover: (p: THREE.Vector3, n: THREE.Vector3) => number
  /** Its thickness there. */
  thick: (p: THREE.Vector3, n: THREE.Vector3, cover: number) => number
  color: (p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color) => void
}

/** Grows a topping off the welded crust. The coverage goes in the vertex alpha: draw with `alphaTest: 0.5`. */
function topping(base: THREE.BufferGeometry, spec: Topping, levels = 2) {
  const g = subdivide(base, levels)
  const P = g.getAttribute('position') as THREE.BufferAttribute
  const N = g.getAttribute('normal') as THREE.BufferAttribute
  const cover = new Float32Array(P.count)
  const rgba = new Float32Array(P.count * 4)
  const p = new THREE.Vector3()
  const n = new THREE.Vector3()
  const c = new THREE.Color()
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i)
    n.fromBufferAttribute(N, i)
    const k = clamp(spec.cover(p, n))
    cover[i] = k
    spec.color(p, n, c)
    rgba[i * 4] = c.r
    rgba[i * 4 + 1] = c.g
    rgba[i * 4 + 2] = c.b
    rgba[i * 4 + 3] = k
    const t = k > 0 ? spec.thick(p, n, k) : 0
    P.setXYZ(i, p.x + n.x * t, p.y + n.y * t, p.z + n.z * t)
  }
  g.setAttribute('color', new THREE.BufferAttribute(rgba, 4))
  g.computeVertexNormals()
  // keep only the triangles the topping reaches
  const index = g.getIndex()!
  const kept: number[] = []
  for (let t = 0; t < index.count; t += 3) {
    const a = index.getX(t)
    const b = index.getX(t + 1)
    const d = index.getX(t + 2)
    if (Math.max(cover[a], cover[b], cover[d]) > 0.45) kept.push(a, b, d)
  }
  g.setIndex(kept)
  g.computeBoundingSphere()
  return g
}

/**
 * Everything but the crust uses the standard material: on Windows each physical variant (clearcoat, sheen) takes
 * a second or more to link, and the pieces read as real without them.
 */
const toppingMaterial = (o: THREE.MeshStandardMaterialParameters) =>
  new THREE.MeshStandardMaterial({
    vertexColors: true,
    alphaTest: 0.5,
    // the topping's thin edge must win against the crust it lies on
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    ...o,
  })

/** Finds points on a set of meshes by casting rays (placing almonds, drizzles and batons on the pastry). */
class Surface {
  private meshes: THREE.Mesh[]
  private ray = new THREE.Raycaster()
  private origin = new THREE.Vector3()
  private material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
  constructor(parts: { geometry: THREE.BufferGeometry; y?: number }[]) {
    this.meshes = parts.map(({ geometry, y = 0 }) => {
      const m = new THREE.Mesh(geometry, this.material)
      m.position.y = y
      m.updateMatrixWorld()
      return m
    })
  }
  /** The first point hit from `origin` along `dir`; writes it (and the face normal, facing the ray) or returns false. */
  cast(origin: THREE.Vector3, dir: THREE.Vector3, out: THREE.Vector3, normal?: THREE.Vector3) {
    this.ray.set(origin, dir)
    const hit = this.ray.intersectObjects(this.meshes, false)[0]
    if (!hit) return false
    out.copy(hit.point)
    if (normal && hit.face) {
      normal.copy(hit.face.normal)
      if (normal.dot(dir) > 0) normal.negate()
    }
    return true
  }
  /** The highest point of the surface above (x, z). */
  top(x: number, z: number, out: THREE.Vector3, normal?: THREE.Vector3) {
    return this.cast(this.origin.set(x, 5, z), DOWN, out, normal)
  }
  dispose() {
    this.material.dispose()
  }
}

/** Smooth vertex normals for a reshaped scan, averaged across its UV seams so no seam shows in the light. */
function smoothNormals(g: THREE.BufferGeometry) {
  g.computeVertexNormals()
  const P = g.getAttribute('position')
  const N = g.getAttribute('normal')
  const sum = new Map<string, THREE.Vector3>()
  const key = (i: number) => `${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`
  for (let i = 0; i < P.count; i++) {
    const k = key(i)
    const v = sum.get(k) ?? sum.set(k, new THREE.Vector3()).get(k)!
    v.x += N.getX(i)
    v.y += N.getY(i)
    v.z += N.getZ(i)
  }
  for (let i = 0; i < P.count; i++) {
    const v = sum.get(key(i))!.clone().normalize()
    N.setXYZ(i, v.x, v.y, v.z)
  }
}

/** A mesh that casts and takes shadows (pieces shade each other and the plate). */
function mesh(g: THREE.BufferGeometry, m: THREE.Material) {
  const o = new THREE.Mesh(g, m)
  o.castShadow = true
  o.receiveShadow = true
  return o
}

/** A round soft dot, for sugar dust. */
function dotTexture() {
  const s = 32
  const c = document.createElement('canvas')
  c.width = c.height = s
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.5, 'rgba(255,255,255,0.8)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
  return new THREE.CanvasTexture(c)
}

/** Blurs one channel of an image in place: three box passes, close to a gaussian of radius `r`. */
function blur(a: Float32Array, w: number, h: number, r: number) {
  const tmp = new Float32Array(a.length)
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) {
      let sum = 0
      for (let x = -r; x <= r; x++) sum += a[y * w + Math.min(w - 1, Math.max(0, x))]
      for (let x = 0; x < w; x++) {
        tmp[y * w + x] = sum / (2 * r + 1)
        sum += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)]
      }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0
      for (let y = -r; y <= r; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x]
      for (let y = 0; y < h; y++) {
        a[y * w + x] = sum / (2 * r + 1)
        sum += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]
      }
    }
  }
}

/**
 * The soft shadow where a piece touches the plate, baked once from its own shape: every triangle near the
 * ground, drawn from above, darker the lower it is, then blurred twice (a tight contact line and a wide pool).
 * Drawing it on the CPU costs a few milliseconds and no extra shaders, which on Windows take seconds to link.
 */
function contactShadow(piece: THREE.Object3D, own: <X extends Disposable>(x: X) => X) {
  const NEAR = 0.14
  piece.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(piece)
  const M = 0.18
  const x0 = box.min.x - M
  const z0 = box.min.z - M
  const dx = box.max.x - box.min.x + 2 * M
  const dz = box.max.z - box.min.z + 2 * M
  const W = 256
  const H = Math.max(32, Math.round((W * dz) / dx))
  const [c, ctx] = (() => {
    const cv = document.createElement('canvas')
    cv.width = W
    cv.height = H
    return [cv, cv.getContext('2d')!] as const
  })()
  ctx.fillStyle = '#000'
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const d = new THREE.Vector3()
  const px = (v: THREE.Vector3) => [((v.x - x0) / dx) * W, ((v.z - z0) / dz) * H] as const
  piece.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return
    const g = o.geometry as THREE.BufferGeometry
    const P = g.getAttribute('position')
    const index = g.getIndex()
    const n = index ? index.count : P.count
    const at = (i: number) => (index ? index.getX(i) : i)
    for (let t = 0; t < n; t += 3) {
      a.fromBufferAttribute(P, at(t)).applyMatrix4(o.matrixWorld)
      b.fromBufferAttribute(P, at(t + 1)).applyMatrix4(o.matrixWorld)
      d.fromBufferAttribute(P, at(t + 2)).applyMatrix4(o.matrixWorld)
      const low = Math.min(a.y, b.y, d.y)
      if (low > NEAR) continue
      ctx.globalAlpha = (1 - low / NEAR) ** 2
      ctx.beginPath()
      ctx.moveTo(...px(a))
      ctx.lineTo(...px(b))
      ctx.lineTo(...px(d))
      ctx.closePath()
      ctx.fill()
    }
  })
  const img = ctx.getImageData(0, 0, W, H)
  const tight = new Float32Array(W * H)
  for (let i = 0; i < tight.length; i++) tight[i] = img.data[i * 4 + 3] / 255
  const wide = tight.slice()
  blur(tight, W, H, 2)
  blur(wide, W, H, 9)
  for (let i = 0; i < tight.length; i++) {
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 0
    img.data[i * 4 + 3] = Math.min(255, (tight[i] * 0.75 + wide[i] * 0.55) * 255)
  }
  ctx.putImageData(img, 0, 0)
  const map = own(new THREE.CanvasTexture(c))
  const plane = own(new THREE.PlaneGeometry(dx, dz))
  plane.rotateX(-Math.PI / 2)
  plane.translate(x0 + dx / 2, 0.003, z0 + dz / 2)
  const shadow = new THREE.Mesh(
    plane,
    own(new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.9 })),
  )
  shadow.renderOrder = -1
  return shadow
}

// --- the pieces ---------------------------------------------------------------------------------------------

type Kit = {
  /** The scan in scene units (shared by every piece, disposed with the counter). */
  scan: THREE.BufferGeometry
  /** The raw scan, for cutting. */
  source: THREE.BufferGeometry
  crust: THREE.Material
  /** The welded scan, made on first use. */
  welded: () => THREE.BufferGeometry
  own: <X extends Disposable>(x: X) => X
  r: () => number
}

/** The scan reshaped into a pain au chocolat: shorter, its width and height made even, the tips squared off. */
function painGeometry(scan: THREE.BufferGeometry) {
  const g = scan.clone()
  const P = g.getAttribute('position') as THREE.BufferAttribute
  // the croissant's height and width, slice by slice along its length
  const B = 24
  const h = new Float32Array(B)
  const lo = new Float32Array(B).fill(9)
  const hi = new Float32Array(B).fill(-9)
  for (let i = 0; i < P.count; i++) {
    const b = Math.min(B - 1, Math.floor(((P.getX(i) + 1) / 2) * B))
    h[b] = Math.max(h[b], P.getY(i))
    lo[b] = Math.min(lo[b], P.getZ(i))
    hi[b] = Math.max(hi[b], P.getZ(i))
  }
  const at = (a: Float32Array, x: number) => {
    const f = clamp(((x + 1) / 2) * B - 0.5, 0, B - 1)
    const i = Math.floor(f)
    return lerp(a[i], a[Math.min(B - 1, i + 1)], f - i)
  }
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i)
    const s = Math.abs(x)
    // a real one: 13 cm long, 7.5 wide, 4.5 high, its ends only a little lower and narrower
    const W = 0.76 * (1 - 0.16 * s ** 6)
    const H = 0.45 * (1 - 0.2 * s ** 6)
    const c = (at(lo, x) + at(hi, x)) / 2
    const kz = Math.min(2.4, W / (at(hi, x) - at(lo, x)))
    const ky = H / at(h, x)
    P.setXYZ(i, x * 0.66, P.getY(i) * ky, (P.getZ(i) - c) * kz)
  }
  smoothNormals(g)
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}

/**
 * The cream between the two halves of a split croissant: a band from the bottom half's cut edge to the lid's
 * (placed by `lid`), bulging out where it was squeezed. Where the lid closes on the back, there is none to see.
 */
function creamBand(cut: CutCroissant, lid: THREE.Matrix4, r: () => number) {
  const ROWS = 12
  const STEP = 0.012
  const pos: number[] = []
  const idx: number[] = []
  const B = new THREE.Vector3()
  const T = new THREE.Vector3()
  for (const raw of cut.loops) {
    // even spacing round the cut, fine enough for the cream's own waves
    const lens = [0]
    for (let i = 1; i <= raw.length; i++) lens.push(lens[i - 1] + raw[i % raw.length].distanceTo(raw[i - 1]))
    const total = lens[raw.length]
    const n = Math.max(24, Math.round(total / STEP))
    const loop: THREE.Vector2[] = []
    for (let k = 0, j = 0; k < n; k++) {
      const d = (k / n) * total
      while (lens[j + 1] < d) j++
      const t = (d - lens[j]) / (lens[j + 1] - lens[j] || 1)
      loop.push(raw[j].clone().lerp(raw[(j + 1) % raw.length], t))
    }
    const ccw = THREE.ShapeUtils.area(loop) > 0
    const base = pos.length / 3
    const seed = r() * 50
    for (let i = 0; i < n; i++) {
      const p = loop[i]
      const prev = loop[(i - 1 + n) % n]
      const next = loop[(i + 1) % n]
      const s = (i / n) * total
      let tx = next.x - prev.x
      let tz = next.y - prev.y
      const l = Math.hypot(tx, tz) || 1
      tx /= l
      tz /= l
      // outward: the tangent turned a quarter away from the inside
      const ox = ccw ? tz : -tz
      const oz = ccw ? -tx : tx
      B.set(p.x, cut.cutY, p.y)
      T.copy(B).applyMatrix4(lid)
      // the more room between the halves, the more cream pushed out of it
      const room = smoothstep(0.008, 0.07, T.y - B.y)
      // soft swells, here and there drawn back inside the pastry
      const swell = fbm(s * 4 + seed, seed * 0.3) * 0.7 + noise(s * 13 + seed, 3) * 0.3
      const squeeze = (-0.01 + 0.07 * smoothstep(0.3, 0.66, swell)) * room
      // where the swell sits between the halves (cream sags), and its own small ripples
      const low = 0.4 + 0.16 * (noise(s * 6, seed) - 0.5)
      for (let j = 0; j <= ROWS; j++) {
        const t = j / ROWS
        const shape = Math.pow(Math.sin(Math.PI * Math.pow(t, Math.log(0.5) / Math.log(low))), 0.6)
        const out = squeeze * shape + 0.003 * room * (noise(s * 40 + seed, t * 4) - 0.5) * shape
        pos.push(lerp(B.x, T.x, t) + ox * out, lerp(B.y, T.y, t), lerp(B.z, T.z, t) + oz * out)
      }
    }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < ROWS; j++) {
        const a = base + i * (ROWS + 1) + j
        const b = base + ((i + 1) % n) * (ROWS + 1) + j
        idx.push(a, b, b + 1, a, b + 1, a + 1)
      }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/**
 * A croissant slit from the front and filled, as a baker does it: the back stays closed, the lid opens on it
 * by `open` at the front, and the cream shows in the opening. Toppings go in `top`, in the lid's own frame.
 */
function filled(kit: Kit, creamColor: string, open: number) {
  const cut = cutCroissant(kit.source, 0.4)
  ;[cut.bottom, cut.bottomFace, cut.top, cut.topFace].forEach(kit.own)
  const color = new THREE.Color(creamColor)
  const cream = kit.own(
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.55,
      // light travels into cream and comes back out: it never goes as dark as the crust in shadow
      emissive: color.clone().multiplyScalar(0.09),
      side: THREE.DoubleSide,
    }),
  )
  const front = new THREE.Vector3()
  cut.face.at(0.5, 1, front)
  const lid = new THREE.Group()
  lid.position.copy(cut.hinge)
  lid.position.y += 0.004
  lid.rotation.x = -Math.asin(Math.min(0.5, open / (front.z - cut.hinge.z)))
  const top = new THREE.Group()
  top.position.copy(cut.hinge).negate()
  lid.add(top)
  top.add(mesh(cut.top, kit.crust), mesh(cut.topFace, cream))
  lid.updateMatrix()
  top.updateMatrix()
  const place = lid.matrix.clone().multiply(top.matrix)
  const group = new THREE.Group()
  group.add(
    mesh(cut.bottom, kit.crust),
    mesh(cut.bottomFace, cream),
    mesh(kit.own(creamBand(cut, place, kit.r)), cream),
    lid,
  )
  const lidSurface = kit.own(new Surface([{ geometry: cut.top }]))
  return { group, top, cut, lidSurface }
}

/** Points scattered over the upward-facing triangles of some meshes, denser where they face up. */
function scatterUp(
  parts: { geometry: THREE.BufferGeometry; y?: number; minAlpha?: number }[],
  count: number,
  r: () => number,
) {
  const tris: { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; n: THREE.Vector3 }[] = []
  const weights: number[] = []
  let total = 0
  for (const { geometry, y = 0, minAlpha } of parts) {
    const P = geometry.getAttribute('position')
    const C = geometry.getAttribute('color')
    const index = geometry.getIndex()
    const n = index ? index.count : P.count
    const v = (i: number) => (index ? index.getX(i) : i)
    for (let t = 0; t < n; t += 3) {
      const ia = v(t)
      const ib = v(t + 1)
      const ic = v(t + 2)
      if (minAlpha !== undefined && C && Math.min(C.getW(ia), C.getW(ib), C.getW(ic)) < minAlpha) continue
      const a = new THREE.Vector3().fromBufferAttribute(P, ia)
      const b = new THREE.Vector3().fromBufferAttribute(P, ib)
      const c = new THREE.Vector3().fromBufferAttribute(P, ic)
      a.y += y
      b.y += y
      c.y += y
      const nn = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a))
      const area = nn.length() / 2
      nn.normalize()
      if (nn.y < 0) nn.negate()
      const up = smoothstep(0.2, 0.9, nn.y)
      if (!up) continue
      tris.push({ a, b, c, n: nn })
      total += area * up * up
      weights.push(total)
    }
  }
  const out: { p: THREE.Vector3; n: THREE.Vector3 }[] = []
  for (let i = 0; i < count && tris.length; i++) {
    const x = r() * total
    let lo = 0
    let hi = weights.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (weights[mid] < x) lo = mid + 1
      else hi = mid
    }
    const t = tris[lo]
    let u = r()
    let v = r()
    if (u + v > 1) {
      u = 1 - u
      v = 1 - v
    }
    const p = t.a
      .clone()
      .addScaledVector(new THREE.Vector3().subVectors(t.b, t.a), u)
      .addScaledVector(new THREE.Vector3().subVectors(t.c, t.a), v)
    out.push({ p, n: t.n })
  }
  return out
}

/** Icing sugar: fine white dust, settled on what faces up. */
function sugar(kit: Kit, spots: { p: THREE.Vector3; n: THREE.Vector3 }[]) {
  const pos = new Float32Array(spots.length * 3)
  const col = new Float32Array(spots.length * 3)
  const white = new THREE.Color('#fbf8f2')
  spots.forEach(({ p, n }, i) => {
    pos.set([p.x + n.x * 0.003, p.y + n.y * 0.003, p.z + n.z * 0.003], i * 3)
    // dust is lit like the surface under it: brighter where it faces the light from above
    const k = 0.55 + 0.45 * n.y * (0.85 + 0.15 * kit.r())
    col.set([white.r * k, white.g * k, white.b * k], i * 3)
  })
  const g = kit.own(new THREE.BufferGeometry())
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const m = kit.own(
    new THREE.PointsMaterial({
      size: 0.016,
      sizeAttenuation: true,
      vertexColors: true,
      map: kit.own(dotTexture()),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  )
  return new THREE.Points(g, m)
}

/** A slice of almond: a thin curved oval, pale inside, its brown skin round the edge, toasted toward the rim. */
function almondSlice() {
  const g = new THREE.CylinderGeometry(0.09, 0.09, 0.01, 22, 1)
  g.scale(1, 1, 0.6)
  const P = g.getAttribute('position')
  const N = g.getAttribute('normal')
  const colors: number[] = []
  const skin = new THREE.Color('#8a5532')
  const flesh = new THREE.Color('#f0dcb0')
  const toast = new THREE.Color('#cf9d5c')
  const c = new THREE.Color()
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i)
    const z = P.getZ(i)
    // the slice follows the nut's curve
    P.setY(i, P.getY(i) - 2.4 * x * x - 1.2 * z * z)
    if (Math.abs(N.getY(i)) < 0.5) c.copy(skin)
    else c.copy(flesh).lerp(toast, Math.pow(Math.hypot(x / 0.09, z / 0.054), 2) * 0.8)
    colors.push(c.r, c.g, c.b)
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}

/** Lays an instance on a surface: up along the normal, turned about it, tipped a little. */
function onSurface(
  M: THREE.Matrix4,
  p: THREE.Vector3,
  n: THREE.Vector3,
  r: () => number,
  scale: number,
  tilt: number,
) {
  const q = new THREE.Quaternion().setFromUnitVectors(UP, n)
  q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, r() * TAU))
  q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * tilt, 0, (r() - 0.5) * tilt)))
  return M.compose(p, q, new THREE.Vector3(scale, scale, scale))
}

const BUILD: Record<CollectionId, (kit: Kit) => THREE.Object3D> = {
  croissant(kit) {
    return mesh(kit.scan, kit.crust)
  },

  mini(kit) {
    // three small ones (10 cm), two side by side and one laid across them
    const g = new THREE.Group()
    const place: [number, number, number, number, number][] = [
      [-0.06, 0, 0.21, 0.3, 0],
      [0.1, 0, -0.2, -0.22, 0],
      [0.02, 0.2, 0.01, 1.4, 0.1],
    ]
    for (const [x, y, z, yaw, roll] of place) {
      const m = mesh(kit.scan, kit.crust)
      m.scale.setScalar(0.5)
      m.position.set(x, y, z)
      m.rotation.set(roll, yaw, 0, 'YXZ')
      g.add(m)
    }
    return g
  },

  painChocolat(kit) {
    const geo = kit.own(painGeometry(kit.scan))
    const g = new THREE.Group()
    g.add(mesh(geo, kit.crust))
    // the two chocolate batons show at each end, in the roll
    const baton = kit.own(new THREE.CapsuleGeometry(0.026, 0.07, 4, 12))
    baton.rotateZ(Math.PI / 2)
    baton.scale(1, 0.62, 1.5)
    const choc = kit.own(new THREE.MeshStandardMaterial({ color: '#2b150b', roughness: 0.26 }))
    const surface = kit.own(new Surface([{ geometry: geo }]))
    const hit = new THREE.Vector3()
    for (const side of [-1, 1])
      for (const [y, z] of [
        [0.14, -0.12],
        [0.2, 0.11],
      ]) {
        if (!surface.cast(new THREE.Vector3(side * 2, y, z), new THREE.Vector3(-side, 0, 0), hit)) continue
        const b = mesh(baton, choc)
        b.position.set(hit.x - side * 0.022, y, z)
        g.add(b)
      }
    return g
  },

  amande(kit) {
    const { group, top, cut } = filled(kit, '#f1deb0', 0.1)
    // frangipane spread over the top and baked: thick in the middle, thinning to a soft edge
    const frangipane = topping(kit.welded(), {
      cover: (p, n) => {
        if (p.y < cut.cutY + 0.06) return 0
        const along = Math.abs(p.x) / 0.6 + (fbm(p.x * 4 + 3, p.z * 4) - 0.45) * 0.6
        const up = n.y + (noise(p.x * 9, p.z * 9) - 0.5) * 0.35
        return smoothstep(1.04, 0.94, along) * smoothstep(0.02, 0.22, up)
      },
      thick: (p, _n, k) => 0.006 + 0.026 * smoothstep(0.5, 1, k) * (0.7 + 0.6 * fbm(p.x * 12, p.z * 12)),
      color: (p, _n, out) => {
        const t = fbm(p.x * 9 + 7, p.z * 9)
        out.set('#d6a862').lerp(new THREE.Color('#a0632a'), smoothstep(0.42, 0.72, t) * 0.85)
      },
    })
    kit.own(frangipane)
    top.add(mesh(frangipane, kit.own(toppingMaterial({ roughness: 0.7 }))))
    // toasted almond slices on it
    const surface = kit.own(new Surface([{ geometry: frangipane }, { geometry: cut.top }]))
    const COUNT = 42
    const almonds = new THREE.InstancedMesh(
      kit.own(almondSlice()),
      kit.own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })),
      COUNT,
    )
    const M = new THREE.Matrix4()
    const p = new THREE.Vector3()
    const n = new THREE.Vector3()
    const at = new THREE.Vector3()
    const tint = new THREE.Color()
    let placed = 0
    for (let i = 0; placed < COUNT && i < COUNT * 4; i++) {
      cut.face.at(0.26 + kit.r() * 0.48, 0.15 + kit.r() * 0.7, at)
      if (!surface.top(at.x, at.z, p, n)) continue
      p.addScaledVector(n, 0.006)
      almonds.setMatrixAt(placed, onSurface(M, p, n, kit.r, 0.8 + kit.r() * 0.4, 0.7))
      almonds.setColorAt(placed, tint.setScalar(0.82 + kit.r() * 0.2))
      placed++
    }
    almonds.count = placed
    kit.own(almonds)
    almonds.castShadow = true
    almonds.receiveShadow = true
    top.add(almonds)
    // and the icing sugar over everything
    const dust = scatterUp([{ geometry: frangipane, minAlpha: 0.6 }, { geometry: cut.top }], 2400, kit.r)
    top.add(sugar(kit, dust))
    return group
  },

  pistache(kit) {
    const { group, top, cut, lidSurface } = filled(kit, '#f5ecd2', 0.11)
    // pistachio cream piped across the top, back and forth
    const PASSES = 11
    const turns: THREE.Vector3[] = []
    for (let k = 0; k <= PASSES; k++) {
      const v = new THREE.Vector3()
      cut.face.at(
        0.2 + (0.6 * k) / PASSES + (kit.r() - 0.5) * 0.04,
        k % 2 ? 0.08 + kit.r() * 0.14 : 0.78 + kit.r() * 0.14,
        v,
      )
      turns.push(v)
    }
    const pts: THREE.Vector3[] = []
    const hit = new THREE.Vector3()
    for (let k = 0; k < PASSES; k++)
      for (let j = 0; j < 14; j++) {
        const t = j / 14
        // a hand-piped line wavers a little
        const x = lerp(turns[k].x, turns[k + 1].x, t) + (noise(k * 3.1 + t * 4, 7) - 0.5) * 0.03
        const z = lerp(turns[k].z, turns[k + 1].z, t)
        if (lidSurface.top(x, z, hit)) pts.push(hit.clone().setY(hit.y + 0.011))
      }
    const line = kit.own(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(pts, false, 'centripetal'),
        pts.length * 3,
        0.019,
        10,
      ),
    )
    const cream = kit.own(new THREE.MeshStandardMaterial({ color: '#879548', roughness: 0.36 }))
    top.add(mesh(line, cream))
    // crushed pistachios over the cream
    const COUNT = 120
    const bit = kit.own(new THREE.IcosahedronGeometry(1, 0))
    const bits = new THREE.InstancedMesh(
      bit,
      kit.own(new THREE.MeshStandardMaterial({ roughness: 0.55, flatShading: true })),
      COUNT,
    )
    const palette = ['#6c9a2c', '#6c9a2c', '#8fb041', '#a9c05a', '#7a3e48', '#c3b46c'].map(
      (c) => new THREE.Color(c),
    )
    const M = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    for (let i = 0; i < COUNT; i++) {
      const base = pts[Math.floor(kit.r() * pts.length)]
      const s = 0.011 + kit.r() * 0.017
      const p = base.clone().add(new THREE.Vector3((kit.r() - 0.5) * 0.06, 0.006, (kit.r() - 0.5) * 0.06))
      if (lidSurface.top(p.x, p.z, hit)) p.y = Math.max(hit.y + s * 0.5, p.y - 0.004)
      q.setFromEuler(e.set(kit.r() * TAU, kit.r() * TAU, kit.r() * TAU))
      M.compose(p, q, new THREE.Vector3(s, s * (0.5 + kit.r() * 0.4), s * (0.7 + kit.r() * 0.5)))
      bits.setMatrixAt(i, M)
      bits.setColorAt(i, palette[Math.floor(kit.r() * palette.length)])
    }
    kit.own(bits)
    bits.castShadow = true
    bits.receiveShadow = true
    top.add(bits)
    return group
  },

  chocolat(kit) {
    const g = new THREE.Group()
    g.add(mesh(kit.scan, kit.crust))
    // dipped: a glossy coat over all but the base, with drips running down from the line
    const drips = Array.from({ length: 12 }, () => ({
      x: -0.85 + 1.7 * kit.r(),
      side: kit.r() < 0.5 ? -1 : 1,
      depth: 0.03 + 0.07 * kit.r(),
      w: 0.02 + 0.025 * kit.r(),
    }))
    const line = (p: THREE.Vector3, n: THREE.Vector3) => {
      let level = 0.17 + 0.04 * (fbm(p.x * 5, p.z * 5 + 9) - 0.45)
      for (const d of drips)
        if (Math.sign(n.z) === d.side) level -= d.depth * Math.exp(-(((p.x - d.x) / d.w) ** 2))
      return level
    }
    const coat = kit.own(
      topping(kit.welded(), {
        cover: (p, n) => smoothstep(-0.006, 0.006, p.y - line(p, n)),
        // a little thicker where it pooled on top, and at the foot of each drip
        thick: (p, n) => 0.011 + 0.006 * Math.max(0, n.y) + 0.008 * smoothstep(0.03, 0, p.y - line(p, n)),
        color: (p, _n, out) => out.set('#3a1d10').lerp(new THREE.Color('#2a130a'), noise(p.x * 6, p.z * 6)),
      }),
    )
    g.add(mesh(coat, kit.own(toppingMaterial({ roughness: 0.14 }))))
    // a rolled wafer laid across the top
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 64
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#d8a45e'
    ctx.fillRect(0, 0, 256, 64)
    for (let i = -8; i < 24; i++) {
      ctx.strokeStyle = i % 2 ? 'rgba(150,90,40,0.55)' : 'rgba(255,225,170,0.4)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(i * 14, 0)
      ctx.lineTo(i * 14 + 40, 64)
      ctx.stroke()
    }
    const wafer = kit.own(new THREE.CanvasTexture(c))
    wafer.colorSpace = THREE.SRGBColorSpace
    wafer.wrapS = wafer.wrapT = THREE.RepeatWrapping
    wafer.repeat.set(1, 3)
    const tube = kit.own(new THREE.CylinderGeometry(0.032, 0.032, 0.5, 24, 1, true))
    tube.rotateZ(Math.PI / 2)
    const roll = mesh(
      tube,
      kit.own(new THREE.MeshStandardMaterial({ map: wafer, roughness: 0.6, side: THREE.DoubleSide })),
    )
    const top = kit.own(new Surface([{ geometry: coat }, { geometry: kit.scan }]))
    const hit = new THREE.Vector3()
    const y = top.top(0.12, 0, hit) ? hit.y : 0.64
    roll.position.set(0.12, y + 0.024, 0)
    roll.rotation.y = 0.55
    g.add(roll)
    return g
  },
}

/**
 * Builds the pieces of the collection, in the order given. Each comes centred on its own origin, resting on
 * y = 0, at true size. Dispose them all together (they share the scan).
 */
export function buildPieces(
  source: THREE.BufferGeometry,
  crust: THREE.Material,
  ids: readonly CollectionId[],
  /** Which pieces rest on something and get a baked contact shadow (all of them by default). */
  grounded: (index: number) => boolean = () => true,
) {
  const owned: Disposable[] = []
  const own = <X extends Disposable>(x: X) => {
    owned.push(x)
    return x
  }
  const scan = own(normalizeScan(source))
  let welded: THREE.BufferGeometry | null = null
  const kit: Kit = {
    scan,
    source,
    crust,
    welded: () => (welded ??= own(weld(scan))),
    own,
    r: mulberry32(11),
  }
  const pieces = ids.map((id, i) => {
    const piece = new THREE.Group()
    piece.name = id
    piece.add(BUILD[id](kit))
    if (grounded(i)) piece.add(contactShadow(piece, own))
    return piece
  })
  return { pieces, dispose: () => owned.forEach((x) => x.dispose()) }
}
