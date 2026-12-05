import * as THREE from 'three'
import { makeNoise2D, mulberry32 } from '@/three/math'

/** A parametric surface: u, v in 0..1 (v wraps around the section). */
export type SurfaceFn = (u: number, v: number, out: THREE.Vector3) => void
export type ColorFn = (u: number, v: number, p: THREE.Vector3, out: THREE.Color) => void

const A = new THREE.Vector3()
const B = new THREE.Vector3()
const C = new THREE.Vector3()
const D = new THREE.Vector3()

/** Position and outward normal at (u, v), by finite differences (seam-free on wrapping surfaces). */
export function frameAt(
  fn: SurfaceFn,
  u: number,
  v: number,
  sign: number,
  pos: THREE.Vector3,
  nrm: THREE.Vector3,
) {
  const e = 1e-3
  fn(u, v, pos)
  fn(Math.min(1, u + e), v, A)
  fn(Math.max(0, u - e), v, B)
  fn(u, (v + e) % 1, C)
  fn(u, (v - e + 1) % 1, D)
  A.sub(B)
  C.sub(D)
  nrm.crossVectors(A, C).multiplyScalar(sign)
  if (nrm.lengthSq() < 1e-14) nrm.set(0, 1, 0)
  return nrm.normalize()
}

/**
 * Grid geometry from a parametric surface, with per-vertex colours and analytic normals.
 * Returns the geometry and the normal sign (so instanced details can be placed on the same surface).
 */
export function surface(fn: SurfaceFn, segU: number, segV: number, color?: ColorFn) {
  const row = segU + 1
  const count = row * (segV + 1)
  const pos = new Float32Array(count * 3)
  const nrm = new Float32Array(count * 3)
  const col = new Float32Array(count * 3)
  const uv = new Float32Array(count * 2)
  const p = new THREE.Vector3()
  const n = new THREE.Vector3()
  const c = new THREE.Color()
  const center = new THREE.Vector3()
  for (let j = 0, k = 0; j <= segV; j++)
    for (let i = 0; i <= segU; i++, k++) {
      fn(i / segU, j / segV, p)
      p.toArray(pos, k * 3)
      center.add(p)
    }
  center.divideScalar(count)

  // orient normals outward (majority vote against the centroid)
  let vote = 0
  for (let j = 0, k = 0; j <= segV; j++)
    for (let i = 0; i <= segU; i++, k++) {
      frameAt(fn, i / segU, j / segV, 1, p, n)
      vote += Math.sign(n.dot(p.sub(center)))
    }
  const sign = vote >= 0 ? 1 : -1

  for (let j = 0, k = 0; j <= segV; j++)
    for (let i = 0; i <= segU; i++, k++) {
      const u = i / segU
      const v = j / segV
      frameAt(fn, u, v, sign, p, n)
      n.toArray(nrm, k * 3)
      uv[k * 2] = u
      uv[k * 2 + 1] = v
      if (color) {
        color(u, v, p, c.setRGB(1, 1, 1))
        c.toArray(col, k * 3)
      }
    }

  const idx: number[] = []
  for (let j = 0; j < segV; j++)
    for (let i = 0; i < segU; i++) {
      const a = j * row + i
      const b = a + 1
      const cc = a + row
      const d = cc + 1
      // winding follows the outward normal
      if (sign > 0) idx.push(a, b, cc, b, d, cc)
      else idx.push(a, cc, b, b, cc, d)
    }
  const g = new THREE.BufferGeometry()
  g.setIndex(idx)
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  if (color) g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  // the winding test above is on the analytic normal; make sure triangles agree with it
  fixWinding(g)
  return { geometry: g, sign }
}

/** Flips triangle winding if it disagrees with the stored normals (keeps front faces outward). */
function fixWinding(g: THREE.BufferGeometry) {
  const index = g.getIndex()!
  const p = g.getAttribute('position') as THREE.BufferAttribute
  const nm = g.getAttribute('normal') as THREE.BufferAttribute
  let agree = 0
  const tri = new THREE.Triangle()
  const fn = new THREE.Vector3()
  for (let t = 0; t < index.count; t += 3 * 7) {
    const a = index.getX(t)
    const b = index.getX(t + 1)
    const c = index.getX(t + 2)
    tri.set(A.fromBufferAttribute(p, a), B.fromBufferAttribute(p, b), C.fromBufferAttribute(p, c))
    tri.getNormal(fn)
    agree += Math.sign(fn.dot(D.fromBufferAttribute(nm, a)))
  }
  if (agree < 0) {
    const arr = index.array as Uint16Array | Uint32Array
    for (let t = 0; t < arr.length; t += 3) {
      const tmp = arr[t + 1]
      arr[t + 1] = arr[t + 2]
      arr[t + 2] = tmp
    }
    index.needsUpdate = true
  }
}

/** Places `count` instances on a surface; `accept` filters (u, v, normal) and `make` sets each matrix. */
export function scatter(
  fn: SurfaceFn,
  sign: number,
  count: number,
  seed: number,
  accept: (u: number, v: number, p: THREE.Vector3, n: THREE.Vector3, r: () => number) => boolean,
) {
  const r = mulberry32(seed)
  const out: { p: THREE.Vector3; n: THREE.Vector3 }[] = []
  let guard = 0
  while (out.length < count && guard++ < count * 60) {
    const u = r()
    const v = r()
    const p = new THREE.Vector3()
    const n = new THREE.Vector3()
    frameAt(fn, u, v, sign, p, n)
    if (accept(u, v, p, n, r)) out.push({ p, n })
  }
  return out
}

const UP = new THREE.Vector3(0, 1, 0)
const Q = new THREE.Quaternion()
const Q2 = new THREE.Quaternion()
/** Matrix for a small piece lying on a surface: local Y along the normal, random spin around it. */
export function lieOn(p: THREE.Vector3, n: THREE.Vector3, spin: number, scale: THREE.Vector3, lift = 0) {
  Q.setFromUnitVectors(UP, n)
  Q2.setFromAxisAngle(UP, spin)
  Q.multiply(Q2)
  return new THREE.Matrix4().compose(p.clone().addScaledVector(n, lift), Q, scale)
}

/** Smooth value noise in 0..1 for colour variation. */
export const noise = makeNoise2D(91)

/** Hex → linear colour helper. */
export const hex = (h: string) => new THREE.Color(h)

/** Instanced mesh from a list of matrices and colours. */
export function instanced(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  mats: THREE.Matrix4[],
  colors?: THREE.Color[],
) {
  const m = new THREE.InstancedMesh(geo, mat, mats.length)
  mats.forEach((x, i) => m.setMatrixAt(i, x))
  colors?.forEach((c, i) => m.setColorAt(i, c))
  m.instanceMatrix.needsUpdate = true
  if (m.instanceColor) m.instanceColor.needsUpdate = true
  m.castShadow = true
  return m
}

/** A small irregular crumb (pistachio, nut): a jittered icosahedron. */
export function crumbGeometry(seed: number) {
  const g = new THREE.IcosahedronGeometry(1, 0)
  const r = mulberry32(seed)
  const p = g.getAttribute('position') as THREE.BufferAttribute
  const cache = new Map<string, number>()
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`
    if (!cache.has(key)) cache.set(key, 0.7 + r() * 0.6)
    const k = cache.get(key)!
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7, p.getZ(i) * k)
  }
  g.computeVertexNormals()
  return g
}
