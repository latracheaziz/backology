import * as THREE from 'three'
import { mulberry32 } from '../math'

/**
 * The scanned croissant (photogrammetry, Poly Haven, CC0), cut in two like a sandwich.
 *
 * The scan is one closed mesh. `cutCroissant` scales it to SCAN_LENGTH, splits it with a horizontal plane
 * (triangles crossing the plane are clipped, their normals and UVs interpolated), chains the cut edges into the
 * outline of the cut and fills that outline as the two cut faces. `cutFaceTexture` paints the crumb for that exact
 * outline: the crust rim, the lamination following the edge, the open cells stretched along the layers.
 */

/** Length of the croissant in scene units (the scan is 20 cm long, so 1 unit = 10 cm). */
export const SCAN_LENGTH = 2
/** Files in public/models/croissant (see the README there). */
export const SCAN_DIR = '/models/croissant/'

type GltfAccessor = {
  bufferView: number
  byteOffset?: number
  componentType: number
  count: number
  type: string
}

/**
 * Reads the scan's mesh (positions, normals, UVs, indices) from its .gltf + .bin. The file holds one mesh and no
 * material, so a few lines replace GLTFLoader and keep its weight out of the composer.
 */
async function loadScanGeometry(url: string) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url}: ${res.status}`)
  const gltf = (await res.json()) as {
    accessors: GltfAccessor[]
    bufferViews: { byteOffset?: number }[]
    buffers: { uri: string }[]
    meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[]
  }
  const binUrl = url.slice(0, url.lastIndexOf('/') + 1) + gltf.buffers[0].uri
  const binRes = await fetch(binUrl)
  if (!binRes.ok) throw new Error(`${binUrl}: ${binRes.status}`)
  const bin = await binRes.arrayBuffer()
  const read = (i: number) => {
    const a = gltf.accessors[i]
    const offset = (gltf.bufferViews[a.bufferView].byteOffset ?? 0) + (a.byteOffset ?? 0)
    const n = ({ SCALAR: 1, VEC2: 2, VEC3: 3 } as Record<string, number>)[a.type] * a.count
    if (a.componentType === 5126) return new Float32Array(bin, offset, n)
    if (a.componentType === 5123) return new Uint16Array(bin, offset, n)
    return new Uint32Array(bin, offset, n)
  }
  const prim = gltf.meshes[0].primitives[0]
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(read(prim.attributes.POSITION), 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(read(prim.attributes.NORMAL), 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(read(prim.attributes.TEXCOORD_0), 2))
  geometry.setIndex(new THREE.BufferAttribute(read(prim.indices), 1))
  return geometry
}

/** For R3F's useLoader (suspends until the scan is in). */
export class ScanLoader extends THREE.Loader<THREE.BufferGeometry> {
  load(
    url: string,
    onLoad: (g: THREE.BufferGeometry) => void,
    _onProgress?: (e: ProgressEvent) => void,
    onError?: (e: unknown) => void,
  ) {
    loadScanGeometry(this.manager.resolveURL(url)).then(onLoad, onError)
  }
}

/** A spot on the bottom half's cut face: u along the croissant (0..1, tip to tip), q across it (0 back, 1 front). */
export type FaceSampler = {
  /** Writes the point into `out` and returns the half-width of the face there. */
  at(u: number, q: number, out: THREE.Vector3): number
}

export type CutCroissant = {
  /** The crust below the cut, and the cut face on it (facing up). */
  bottom: THREE.BufferGeometry
  bottomFace: THREE.BufferGeometry
  /** The crust above the cut (the lid), and its cut face (facing down). */
  top: THREE.BufferGeometry
  topFace: THREE.BufferGeometry
  /** Height of the cut. */
  cutY: number
  /** Overall height. */
  height: number
  /** Outline of the cut, in x / z. */
  loops: THREE.Vector2[][]
  /** Bounding box of the cut outline. */
  box: { minX: number; maxX: number; minZ: number; maxZ: number }
  /** The lid's hinge: the back edge of the cut, halfway along. */
  hinge: THREE.Vector3
  face: FaceSampler
}

type Vert = { p: THREE.Vector3; n: THREE.Vector3; uv: THREE.Vector2; d: number; k: string }

class Mesh {
  private pos: number[] = []
  private nor: number[] = []
  private uv: number[] = []
  private push(v: Vert) {
    this.pos.push(v.p.x, v.p.y, v.p.z)
    this.nor.push(v.n.x, v.n.y, v.n.z)
    this.uv.push(v.uv.x, v.uv.y)
  }
  /** A convex polygon (a clipped triangle), as a fan. */
  poly(vs: Vert[]) {
    for (let i = 1; i + 1 < vs.length; i++) {
      this.push(vs[0])
      this.push(vs[i])
      this.push(vs[i + 1])
    }
  }
  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.computeBoundingSphere()
    return g
  }
}

/** Where the edge a–b crosses the cut. Computed from the edge's two ends in a fixed order, so the two triangles
 *  that share the edge get exactly the same point (and the cut edges chain into closed loops). */
function crossing(a: Vert, b: Vert): Vert {
  const [s, e] = a.k < b.k ? [a, b] : [b, a]
  const t = s.d / (s.d - e.d)
  return {
    p: s.p.clone().lerp(e.p, t),
    n: s.n.clone().lerp(e.n, t).normalize(),
    uv: s.uv.clone().lerp(e.uv, t),
    d: 0,
    k: `${s.k}|${e.k}`,
  }
}

/** Flat face filling the outline at height y, facing up (+1) or down (-1); UVs span the outline's box. */
function faceGeometry(loops: THREE.Vector2[][], y: number, facing: 1 | -1, box: CutCroissant['box']) {
  const pos: number[] = []
  const uv: number[] = []
  const w = box.maxX - box.minX
  const h = box.maxZ - box.minZ
  for (const loop of loops) {
    const tris = THREE.ShapeUtils.triangulateShape(loop, [])
    for (const [a, b, c] of tris) {
      const A = loop[a]
      const B = loop[b]
      const C = loop[c]
      // y component of (B - A) × (C - A) with the points at (x, ·, z): flip the triangle if it faces the wrong way
      const ny = (B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y)
      const tri = ny * facing >= 0 ? [A, B, C] : [A, C, B]
      for (const v of tri) {
        pos.push(v.x, y, v.y)
        uv.push((v.x - box.minX) / w, (v.y - box.minZ) / h)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  const nor = new Float32Array(pos.length)
  for (let i = 1; i < nor.length; i += 3) nor[i] = facing
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  g.computeBoundingSphere()
  return g
}

/**
 * Cuts the scanned croissant at `cutAt` of its height (0 = the bottom). The result is in scene units: the
 * croissant runs along x, centred on the origin, resting on y = 0.
 */
export function cutCroissant(source: THREE.BufferGeometry, cutAt = 0.42): CutCroissant {
  source.computeBoundingBox()
  const bb = source.boundingBox!
  const scale = SCAN_LENGTH / (bb.max.x - bb.min.x)
  const offset = new THREE.Vector3(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2)
  const height = (bb.max.y - bb.min.y) * scale

  const P = source.getAttribute('position')
  const N = source.getAttribute('normal')
  const UV = source.getAttribute('uv')
  const index = source.getIndex()
  const count = index ? index.count : P.count
  const at = (i: number) => (index ? index.getX(i) : i)

  // the cut height, nudged so that no vertex sits exactly on it
  let cutY = height * cutAt
  for (let i = 0; i < P.count; i++)
    if (Math.abs((P.getY(i) + offset.y) * scale - cutY) < 1e-6) {
      cutY += 1e-5
      i = -1
    }

  const vert = (i: number): Vert => {
    const p = new THREE.Vector3(P.getX(i), P.getY(i), P.getZ(i)).add(offset).multiplyScalar(scale)
    return {
      p,
      n: new THREE.Vector3(N.getX(i), N.getY(i), N.getZ(i)),
      uv: new THREE.Vector2(UV.getX(i), UV.getY(i)),
      d: p.y - cutY,
      // vertices are keyed by position: UV seams duplicate vertices, the cut must not see a seam
      k: `${p.x.toFixed(5)},${p.y.toFixed(5)},${p.z.toFixed(5)}`,
    }
  }

  const top = new Mesh()
  const bottom = new Mesh()
  const segments: [Vert, Vert][] = []
  for (let t = 0; t < count; t += 3) {
    const tri = [vert(at(t)), vert(at(t + 1)), vert(at(t + 2))]
    const above = tri.filter((v) => v.d > 0).length
    if (above === 3) top.poly(tri)
    else if (above === 0) bottom.poly(tri)
    else {
      // clip against the plane (Sutherland–Hodgman), keeping the winding
      const up: Vert[] = []
      const down: Vert[] = []
      const cut: Vert[] = []
      for (let i = 0; i < 3; i++) {
        const a = tri[i]
        const b = tri[(i + 1) % 3]
        ;(a.d > 0 ? up : down).push(a)
        if (a.d > 0 !== b.d > 0) {
          const x = crossing(a, b)
          up.push(x)
          down.push(x)
          cut.push(x)
        }
      }
      top.poly(up)
      bottom.poly(down)
      if (cut.length === 2) segments.push([cut[0], cut[1]])
    }
  }

  // chain the cut edges into closed loops
  const byKey = new Map<string, number[]>()
  segments.forEach(([a, b], i) => {
    for (const v of [a, b]) {
      const list = byKey.get(v.k)
      if (list) list.push(i)
      else byKey.set(v.k, [i])
    }
  })
  const used = new Uint8Array(segments.length)
  const loops: THREE.Vector2[][] = []
  for (let s = 0; s < segments.length; s++) {
    if (used[s]) continue
    const loop: THREE.Vector2[] = []
    let cur = s
    let from = segments[s][0]
    loop.push(new THREE.Vector2(from.p.x, from.p.z))
    for (;;) {
      used[cur] = 1
      const [a, b] = segments[cur]
      const next = a.k === from.k ? b : a
      loop.push(new THREE.Vector2(next.p.x, next.p.z))
      from = next
      const j = byKey.get(next.k)?.find((i) => !used[i])
      if (j === undefined) break
      cur = j
    }
    // drop the closing duplicate and points too close together for the triangulation
    const clean = loop.filter((v, i) => i === 0 || v.distanceToSquared(loop[i - 1]) > 1e-10)
    if (clean.length > 3 && clean[0].distanceToSquared(clean[clean.length - 1]) < 1e-10) clean.pop()
    if (clean.length >= 3 && Math.abs(THREE.ShapeUtils.area(clean)) > 1e-4) loops.push(clean)
  }

  const box = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity }
  for (const loop of loops)
    for (const v of loop) {
      box.minX = Math.min(box.minX, v.x)
      box.maxX = Math.max(box.maxX, v.x)
      box.minZ = Math.min(box.minZ, v.y)
      box.maxZ = Math.max(box.maxZ, v.y)
    }

  // the face's extent across, sampled along the croissant
  const STEPS = 96
  const across = Array.from({ length: STEPS + 1 }, (_, i) => {
    const x = box.minX + ((box.maxX - box.minX) * i) / STEPS
    let lo = Infinity
    let hi = -Infinity
    for (const loop of loops)
      for (let j = 0; j < loop.length; j++) {
        const a = loop[j]
        const b = loop[(j + 1) % loop.length]
        if ((a.x - x) * (b.x - x) > 0 || a.x === b.x) continue
        const z = a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x)
        lo = Math.min(lo, z)
        hi = Math.max(hi, z)
      }
    return { x, lo: lo === Infinity ? 0 : lo, hi: hi === -Infinity ? 0 : hi }
  })
  const face: FaceSampler = {
    at(u, q, out) {
      const f = THREE.MathUtils.clamp(u, 0, 1) * STEPS
      const i = Math.min(STEPS - 1, Math.floor(f))
      const k = f - i
      const lo = THREE.MathUtils.lerp(across[i].lo, across[i + 1].lo, k)
      const hi = THREE.MathUtils.lerp(across[i].hi, across[i + 1].hi, k)
      const x = THREE.MathUtils.lerp(across[i].x, across[i + 1].x, k)
      out.set(x, cutY, THREE.MathUtils.lerp(lo, hi, q))
      return (hi - lo) / 2
    },
  }
  const hinge = new THREE.Vector3()
  face.at(0.5, 0, hinge)

  return {
    bottom: bottom.build(),
    bottomFace: faceGeometry(loops, cutY, 1, box),
    top: top.build(),
    topFace: faceGeometry(loops, cutY, -1, box),
    cutY,
    height,
    loops,
    box,
    hinge,
    face,
  }
}

/**
 * The crumb of the cut, painted for its outline. Distances are in millimetres (1 unit = 100 mm). A band at a
 * given distance from the edge is drawn by stroking the outline with twice that width, clipped to the inside, so
 * the crust and the layers follow the real edge of the scan.
 */
export function cutFaceTexture(cut: CutCroissant, width: number) {
  const { box, loops } = cut
  const unitsW = box.maxX - box.minX
  const unitsH = box.maxZ - box.minZ
  const W = width
  const H = Math.round((width * unitsH) / unitsW)
  const px = W / unitsW / 100 // pixels per millimetre
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const r = mulberry32(23)
  const toX = (x: number) => ((x - box.minX) / unitsW) * W
  const toY = (z: number) => ((z - box.minZ) / unitsH) * H

  const outline = new Path2D()
  const edges: [number, number, number, number][] = []
  for (const loop of loops) {
    loop.forEach((v, i) => (i ? outline.lineTo(toX(v.x), toY(v.y)) : outline.moveTo(toX(v.x), toY(v.y))))
    outline.closePath()
    loop.forEach((v, i) => {
      const w = loop[(i + 1) % loop.length]
      edges.push([toX(v.x), toY(v.y), toX(w.x), toY(w.y)])
    })
  }
  /** Distance to the edge (px) and the edge's direction there (radians). */
  const nearest = (x: number, y: number) => {
    let best = Infinity
    let dir = 0
    for (const [ax, ay, bx, by] of edges) {
      const dx = bx - ax
      const dy = by - ay
      const t = THREE.MathUtils.clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1)
      const d = Math.hypot(ax + dx * t - x, ay + dy * t - y)
      if (d < best) {
        best = d
        dir = Math.atan2(dy, dx)
      }
    }
    return { d: best, dir }
  }

  ctx.fillStyle = '#3a2210'
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  ctx.clip(outline)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  // the crumb: creamy, a little more golden toward the crust
  ctx.fillStyle = '#f1ddb0'
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = 'rgba(226,186,118,0.55)'
  ctx.lineWidth = 2 * 9 * px
  ctx.stroke(outline)
  ctx.strokeStyle = 'rgba(214,168,96,0.5)'
  ctx.lineWidth = 2 * 5 * px
  ctx.stroke(outline)
  for (let i = 0; i < 160; i++) {
    const x = r() * W
    const y = r() * H
    const rad = (3 + r() * 10) * px
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
    const light = r() > 0.5
    g.addColorStop(0, light ? 'rgba(250,238,208,0.5)' : 'rgba(228,190,124,0.35)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }

  // lamination: broken rings following the edge, a little off-true each
  const ring = document.createElement('canvas')
  ring.width = W
  ring.height = H
  const rc = ring.getContext('2d')!
  rc.lineJoin = 'round'
  for (let d = 3.2; d < 40; d += 1.6 + r() * 2.2) {
    const lw = (0.25 + r() * 0.5) * px
    rc.clearRect(0, 0, W, H)
    rc.save()
    rc.translate((r() - 0.5) * 0.8 * px, (r() - 0.5) * 0.8 * px)
    rc.setLineDash([(6 + r() * 40) * px, (1 + r() * 6) * px, (3 + r() * 20) * px, (0.5 + r() * 4) * px])
    rc.lineDashOffset = r() * 100 * px
    rc.strokeStyle = d < 8 ? 'rgba(176,112,48,0.55)' : 'rgba(186,128,62,0.4)'
    rc.lineWidth = 2 * d * px + lw
    rc.stroke(outline)
    rc.globalCompositeOperation = 'destination-out'
    rc.setLineDash([])
    rc.lineWidth = 2 * d * px - lw
    rc.stroke(outline)
    rc.restore()
    ctx.drawImage(ring, 0, 0)
  }

  // open cells, stretched along the layers, bigger toward the middle
  const cell = (x: number, y: number, len: number, h: number, ang: number) => {
    const wob = Array.from({ length: 24 }, () => 0.75 + r() * 0.45)
    // outline point at angle a, with the cell's own irregular wobble
    const at = (a: number): [number, number] => {
      const w = wob[Math.round((a / (Math.PI * 2)) * 24) % 24]
      return [Math.cos(a) * (len / 2) * w, Math.sin(a) * (h / 2) * w]
    }
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(ang)
    ctx.beginPath()
    for (let i = 0; i < 24; i++) ctx.lineTo(...at((i / 24) * Math.PI * 2))
    ctx.closePath()
    ctx.save()
    ctx.scale(1, h / len)
    const g = ctx.createRadialGradient(0, -len * 0.08, 0, 0, 0, len * 0.55)
    g.addColorStop(0, 'rgba(118,68,28,0.95)')
    g.addColorStop(0.45, 'rgba(176,118,56,0.92)')
    g.addColorStop(0.8, 'rgba(214,166,98,0.9)')
    g.addColorStop(1, 'rgba(232,196,136,0.85)')
    ctx.fillStyle = g
    ctx.fill()
    ctx.restore()
    // the far wall catches the light
    ctx.beginPath()
    for (let i = 0; i <= 12; i++) ctx.lineTo(...at(Math.PI * (0.18 + (0.64 * i) / 12)))
    ctx.strokeStyle = 'rgba(255,246,222,0.75)'
    ctx.lineWidth = Math.max(1, h * 0.12)
    ctx.stroke()
    ctx.restore()
  }
  const cells = Math.round((W * H) / (px * px) / 26)
  for (let i = 0; i < cells; i++) {
    const x = r() * W
    const y = r() * H
    if (!ctx.isPointInPath(outline, x, y)) continue
    const { d, dir } = nearest(x, y)
    const mm = d / px
    if (mm < 2.6) continue
    const h = (0.5 + Math.pow(r(), 2) * 1.6 + Math.min(mm, 14) * 0.07) * px
    const len = h * (2 + r() * 3.5)
    cell(x, y, len, h, dir + (r() - 0.5) * 0.35)
  }
  // fine pores
  ctx.fillStyle = 'rgba(160,100,44,0.55)'
  for (let i = 0; i < cells * 3; i++) {
    const x = r() * W
    const y = r() * H
    const rad = (0.12 + Math.pow(r(), 2) * 0.35) * px
    ctx.beginPath()
    ctx.ellipse(x, y, rad * (1.4 + r()), rad, r() * Math.PI, 0, Math.PI * 2)
    ctx.fill()
  }

  // the crust: a golden band, darker at the very edge, a bright layer just inside it
  ctx.setLineDash([])
  ctx.strokeStyle = 'rgba(248,230,186,0.9)'
  ctx.lineWidth = 2 * 2.9 * px
  ctx.stroke(outline)
  ctx.strokeStyle = '#c78a44'
  ctx.lineWidth = 2 * 2.3 * px
  ctx.stroke(outline)
  ctx.strokeStyle = '#a8642a'
  ctx.lineWidth = 2 * 1.3 * px
  ctx.stroke(outline)
  ctx.strokeStyle = '#6e3412'
  ctx.lineWidth = 2 * 0.6 * px
  ctx.stroke(outline)
  // flakes in the crust band
  for (let i = 0; i < W / 3; i++) {
    const x = r() * W
    const y = r() * H
    const { d, dir } = nearest(x, y)
    if (d > 2.4 * px) continue
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(dir)
    ctx.fillStyle = r() > 0.5 ? 'rgba(236,190,120,0.7)' : 'rgba(110,52,18,0.6)'
    ctx.fillRect(0, 0, (1 + r() * 3) * px, 0.35 * px)
    ctx.restore()
  }
  // flour and tiny bubbles
  for (let i = 0; i < (W * H) / 220; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(255,250,236,0.18)' : 'rgba(90,46,14,0.14)'
    ctx.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 1.5)
  }
  ctx.restore()

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  // the face's v runs with z from the box's minimum, as the canvas rows do
  tex.flipY = false
  tex.anisotropy = 8
  return tex
}
