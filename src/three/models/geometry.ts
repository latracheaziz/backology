import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { makeNoise2D, mulberry32 } from '../math'

/** Angle of the slice removed from the cake (radians). The gap faces +Z. */
export const CUT = 0.82

/** Flat rectangular face closing a cut cylinder at angle `phi`. `sign` picks the outward side. */
function cutFace(r: number, h: number, phi: number, sign: 1 | -1) {
  const s = Math.sin(phi)
  const c = Math.cos(phi)
  const g = new THREE.BufferGeometry()
  const pos = [0, -h / 2, 0, r * s, -h / 2, r * c, r * s, h / 2, r * c, 0, h / 2, 0]
  const n = [c * sign, 0, -s * sign]
  const normals = [...n, ...n, ...n, ...n]
  const uv = [0, 0, 1, 0, 1, 1, 0, 1]
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(sign === -1 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2])
  return g
}

/** A cake layer: cylinder with a slice removed, capped top and bottom, cross-section faces closed. */
export function cutCylinder(r: number, h: number, cut = CUT, seg = 160) {
  const len = Math.PI * 2 - cut
  const side = new THREE.CylinderGeometry(r, r, h, seg, 1, true, cut / 2, len)
  const top = new THREE.CircleGeometry(r, seg, cut / 2 - Math.PI / 2, len)
  top.rotateX(-Math.PI / 2)
  top.translate(0, h / 2, 0)
  const bottom = new THREE.CircleGeometry(r, seg, Math.PI / 2 + cut / 2, len)
  bottom.rotateX(Math.PI / 2)
  bottom.translate(0, -h / 2, 0)
  // repeat UVs around the side so textures keep their scale
  const uv = side.getAttribute('uv') as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * h * 2)
  const merged = mergeGeometries([
    side,
    top,
    bottom,
    cutFace(r, h, cut / 2, -1),
    cutFace(r, h, Math.PI * 2 - cut / 2, 1),
  ])!
  ;[side, top, bottom].forEach((g) => g.dispose())
  return merged
}

/**
 * Mirror glaze: a lathe shell over the top of the mousse with rounded edge and drip fingers
 * running down the side. Drip length is a function of the angle (deterministic seed).
 */
export function glazeGeometry({ R = 1, t = 0.022, rc = 0.05, cut = CUT, seg = 320, seed = 4 } = {}) {
  const rand = mulberry32(seed)
  const lo = cut / 2 + 0.14
  const hi = Math.PI * 2 - cut / 2 - 0.14
  const drips = Array.from({ length: 17 }, () => ({
    phi: lo + rand() * (hi - lo),
    w: 0.045 + rand() * 0.075,
    len: 0.09 + rand() * 0.24,
  }))
  const dripLen = (phi: number) => {
    let L = 0.055 + 0.012 * Math.sin(phi * 9) + 0.008 * Math.sin(phi * 23)
    let extra = 0
    for (const d of drips) {
      const x = (phi - d.phi) / d.w
      if (Math.abs(x) < 1) extra = Math.max(extra, d.len * Math.pow(1 - x * x, 0.38))
    }
    L += extra
    return { L, finger: extra }
  }

  const pts: THREE.Vector2[] = []
  const kinds: ('top' | 'corner' | 'side' | 'bead')[] = []
  const params: number[] = []
  const outer = R + t
  for (let i = 0; i <= 6; i++) {
    pts.push(new THREE.Vector2(0.0005 + (i / 6) * (outer - rc), t))
    kinds.push('top')
    params.push(0)
  }
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2)
    pts.push(new THREE.Vector2(outer - rc + Math.sin(a) * rc, t - rc + Math.cos(a) * rc))
    kinds.push('corner')
    params.push(0)
  }
  const SIDE = 34
  for (let i = 1; i <= SIDE; i++) {
    pts.push(new THREE.Vector2(outer, 0))
    kinds.push('side')
    params.push(i / SIDE)
  }
  const BEAD = [0.35, 0.75, 1]
  BEAD.forEach((b) => {
    pts.push(new THREE.Vector2(outer, 0))
    kinds.push('bead')
    params.push(b)
  })

  const g = new THREE.LatheGeometry(pts, seg, cut / 2, Math.PI * 2 - cut)
  const pos = g.getAttribute('position') as THREE.BufferAttribute
  const P = pts.length
  const v = new THREE.Vector3()
  for (let i = 0; i <= seg; i++) {
    const phi = cut / 2 + (i / seg) * (Math.PI * 2 - cut)
    const { L, finger } = dripLen(phi)
    const bulge = 0.006 + Math.min(finger, 0.2) * 0.06
    const sinP = Math.sin(phi)
    const cosP = Math.cos(phi)
    for (let j = 0; j < P; j++) {
      const idx = i * P + j
      const kind = kinds[j]
      if (kind === 'top' || kind === 'corner') continue
      v.fromBufferAttribute(pos, idx)
      let radius = outer
      let y: number
      if (kind === 'side') {
        const s = params[j]
        y = t - rc - s * (L - rc)
        radius = outer + Math.pow(s, 6) * bulge
      } else {
        // bead: rounds the drip tip and tucks back to the mousse
        const b = params[j]
        y = t - L - Math.sin(b * Math.PI * 0.5) * (0.012 + bulge)
        radius = outer + bulge * Math.cos(b * Math.PI * 0.5) - b * (t + 0.002)
      }
      pos.setXYZ(idx, radius * sinP, y, radius * cosP)
    }
  }
  pos.needsUpdate = true
  g.computeVertexNormals()
  return g
}

/** Macaron parts (radius 0.5), shared by every macaron instance. */
let macaronCache: {
  shell: THREE.BufferGeometry
  foot: THREE.BufferGeometry
  filling: THREE.BufferGeometry
  H: number
} | null = null
export function macaronGeometry() {
  if (macaronCache) return macaronCache
  const Rm = 0.5
  const Hs = 0.16
  const footH = 0.05
  const fillH = 0.1
  const prof: THREE.Vector2[] = []
  for (let i = 0; i <= 26; i++) {
    const a = (i / 26) * (Math.PI / 2)
    prof.push(new THREE.Vector2(Math.max(0.0005, Rm * Math.sin(a)), Hs * Math.pow(Math.cos(a), 0.55)))
  }
  prof.push(
    new THREE.Vector2(Rm * 0.985, -0.004),
    new THREE.Vector2(Rm * 0.6, -0.006),
    new THREE.Vector2(0.0005, -0.006),
  )
  const shell = new THREE.LatheGeometry(prof, 72)
  shell.translate(0, fillH / 2 + footH, 0)

  // ruffled foot ("pied")
  const foot = new THREE.CylinderGeometry(Rm * 1.0, Rm * 0.955, footH, 128, 4, true)
  const { fbm } = makeNoise2D(21)
  const fp = foot.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i)
    const y = fp.getY(i)
    const z = fp.getZ(i)
    const ang = Math.atan2(x, z)
    // fine, shallow frills: the "pied" should read as texture, not as a twisted band
    const n = fbm(ang * 26 + 10, y * 55 + 3, 3)
    const k = 1 + (n - 0.5) * 0.045
    fp.setXYZ(i, x * k, y + (n - 0.5) * 0.006, z * k)
  }
  foot.computeVertexNormals()
  foot.translate(0, fillH / 2 + footH / 2, 0)

  const filling = new THREE.CylinderGeometry(Rm * 0.86, Rm * 0.86, fillH, 72, 4)
  const lp = filling.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < lp.count; i++) {
    const y = lp.getY(i)
    const k = 1 + 0.035 * (1 - Math.pow((y / (fillH / 2)) * 1, 2))
    lp.setX(i, lp.getX(i) * k)
    lp.setZ(i, lp.getZ(i) * k)
  }
  filling.computeVertexNormals()
  macaronCache = { shell, foot, filling, H: fillH / 2 + footH + Hs }
  return macaronCache
}

/** Small torn, crinkled gold-leaf flake. */
export function goldLeafGeometry(seed: number) {
  const r = mulberry32(seed)
  const shape = new THREE.Shape()
  const n = 11
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const rad = 0.5 + r() * 0.5
    const x = Math.cos(a) * rad
    const y = Math.sin(a) * rad * (0.6 + r() * 0.3)
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  const g = new THREE.ShapeGeometry(shape, 6)
  const p = g.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) p.setZ(i, (r() - 0.5) * 0.18 + Math.sin(p.getX(i) * 6) * 0.05)
  g.computeVertexNormals()
  return g
}
