import * as THREE from 'three'
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mulberry32 } from '../math'
import { WORDMARK } from '@/components/logo/logoPaths'

/**
 * The entrance world of the home page: an enfilade of plaster arches that leads to the oven's glow, a plinth for
 * the croissant, the gold ring that carries the wordmark, and sheaves of bearded wheat at the sides.
 *
 * World units: the croissant on the plinth is 2 units long (its real 20 cm); the plinth's top is y = 0.
 */

const TAU = Math.PI * 2

/** Floor level. */
export const FLOOR = -1.2

/** One arch: opening half-width, height where the semicircle starts, width of the band around it, its depth. */
export const ARCH = { halfWidth: 2.3, spring: 1.75, band: 0.5, depth: 0.55 }
/** The arches, front to back. */
export const ARCH_Z = [-2.6, -5.0, -7.4, -9.8, -12.2]
/** The far wall, where the oven glows. */
export const BACK_Z = -14.6

/**
 * Box-projected UVs in world units (one unit of texture per unit of surface), so every plaster part shares one
 * texel density whatever its shape.
 */
export function worldUV(geo: THREE.BufferGeometry, scale = 1) {
  const P = geo.getAttribute('position')
  const N = geo.getAttribute('normal')
  const uv = new Float32Array(P.count * 2)
  for (let i = 0; i < P.count; i++) {
    const nx = Math.abs(N.getX(i))
    const ny = Math.abs(N.getY(i))
    const nz = Math.abs(N.getZ(i))
    const x = P.getX(i)
    const y = P.getY(i)
    const z = P.getZ(i)
    const [u, v] = nx >= ny && nx >= nz ? [z, y] : ny >= nz ? [x, z] : [x, y]
    uv[i * 2] = u * scale
    uv[i * 2 + 1] = v * scale
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return geo
}

/** Outline of an arch of half-width `w`: up the left pier, over the semicircle, down the right pier. */
function archOutline(w: number, steps = 72) {
  const pts: THREE.Vector2[] = [new THREE.Vector2(-w, FLOOR)]
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI - (i / steps) * Math.PI
    pts.push(new THREE.Vector2(Math.cos(a) * w, ARCH.spring + Math.sin(a) * w))
  }
  pts.push(new THREE.Vector2(w, FLOOR))
  return pts
}

/** The same outline as a 3D curve at depth `z`, parametrised by length (for the gold bead). */
class ArchCurve extends THREE.Curve<THREE.Vector3> {
  constructor(
    private w: number,
    private z: number,
  ) {
    super()
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    const { w, z } = this
    const h = ARCH.spring - FLOOR
    const arc = Math.PI * w
    let s = t * (2 * h + arc)
    if (s < h) return target.set(-w, FLOOR + s, z)
    s -= h
    if (s < arc) {
      const a = Math.PI - (s / arc) * Math.PI
      return target.set(Math.cos(a) * w, ARCH.spring + Math.sin(a) * w, z)
    }
    s -= arc
    return target.set(w, ARCH.spring - s, z)
  }
}

/**
 * One arch in plaster: the band, with a moulded impost where the curve springs from each pier and a plinth at
 * its foot. Centred on z = 0.
 */
export function archGeometry() {
  const { halfWidth: w, band: b, depth: d } = ARCH
  const shape = new THREE.Shape([...archOutline(w + b), ...archOutline(w).reverse()])
  const bevel = 0.03
  const band = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 1,
  })
  band.translate(0, 0, -d / 2)
  const parts: THREE.BufferGeometry[] = [band]
  for (const side of [-1, 1]) {
    const x = side * (w + b / 2)
    // impost: a slab with a chamfered underside
    const impost = new THREE.BoxGeometry(b + 0.16, 0.09, d + 0.16)
    impost.translate(x, ARCH.spring + 0.045, 0)
    const fillet = new THREE.BoxGeometry(b + 0.08, 0.06, d + 0.08)
    fillet.translate(x, ARCH.spring - 0.03, 0)
    const plinth = new THREE.BoxGeometry(b + 0.14, 0.32, d + 0.14)
    plinth.translate(x, FLOOR + 0.16, 0)
    parts.push(impost, fillet, plinth)
  }
  // ExtrudeGeometry comes with UVs, boxes too: drop them all so the merge sees one layout, then project anew
  const flat = parts.map((g) => {
    const n = g.index ? g.toNonIndexed() : g
    n.deleteAttribute('uv')
    if (n !== g) g.dispose()
    return n
  })
  const merged = mergeGeometries(flat)!
  flat.forEach((g) => g.dispose())
  // smooth across the curve of the intrados, crisp on every edge
  const creased = toCreasedNormals(merged, Math.PI / 5)
  merged.dispose()
  return worldUV(creased, 0.42)
}

/** The gold bead that runs along the inner edge of an arch's face. */
export function archBead() {
  const z = ARCH.depth / 2 + 0.03 + 0.006
  return new THREE.TubeGeometry(new ArchCurve(ARCH.halfWidth + 0.07, z), 320, 0.016, 8, false)
}

/** The plinth the croissant rests on: a moulded cap, a plain drum, a stepped base. */
export function plinthGeometry() {
  const profile: [number, number][] = [
    [0, 0],
    [1.1, 0],
    [1.15, -0.008],
    [1.185, -0.03],
    [1.195, -0.06],
    [1.19, -0.085],
    [1.165, -0.105],
    [1.12, -0.118],
    [1.075, -0.13],
    [1.05, -0.16],
    [1.04, -0.2],
    [1.04, -0.98],
    [1.055, -1.02],
    [1.1, -1.045],
    [1.16, -1.06],
    [1.2, -1.075],
    [1.215, -1.1],
    [1.215, FLOOR],
  ]
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    160,
  )
  // cylindrical UVs in world units
  const P = g.getAttribute('position')
  const uv = g.getAttribute('uv')
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i)
    const z = P.getZ(i)
    const r = Math.hypot(x, z)
    const top = P.getY(i) > -0.001 && r < 1.12
    uv.setXY(i, top ? x * 0.42 : (Math.atan2(z, x) / TAU) * 6.6 * 0.42, top ? z * 0.42 : P.getY(i) * 0.42)
  }
  uv.needsUpdate = true
  return g
}

/** A soft dark pool (ambient occlusion where things stand on the floor). */
export function poolTexture() {
  const s = 128
  const c = document.createElement('canvas')
  c.width = c.height = s
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, 'rgba(0,0,0,0.9)')
  g.addColorStop(0.45, 'rgba(0,0,0,0.55)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
  return new THREE.CanvasTexture(c)
}

/** The oven's glow on the far wall: a hot core in a wide warm halo. */
export function glowTexture() {
  const s = 256
  const c = document.createElement('canvas')
  c.width = c.height = s
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, 'rgba(255,236,200,1)')
  g.addColorStop(0.12, 'rgba(255,190,110,0.95)')
  g.addColorStop(0.35, 'rgba(240,130,50,0.45)')
  g.addColorStop(0.7, 'rgba(150,60,20,0.12)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/**
 * Inside the oven, seen through its mouth: the vault dark red at the top, the floor of embers bright below.
 */
export function ovenTexture() {
  const s = 256
  const c = document.createElement('canvas')
  c.width = c.height = s
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, s)
  g.addColorStop(0, '#1e0803')
  g.addColorStop(0.4, '#5e1f07')
  g.addColorStop(0.72, '#b4501a')
  g.addColorStop(0.9, '#f08a2e')
  g.addColorStop(1, '#ffc066')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
  ctx.globalCompositeOperation = 'lighter'
  const r = mulberry32(21)
  for (let i = 0; i < 160; i++) {
    const x = r() * s
    const y = s * (0.74 + Math.pow(r(), 0.7) * 0.26)
    const rad = 2 + r() * 9
    const e = ctx.createRadialGradient(x, y, 0, x, y, rad)
    e.addColorStop(0, `rgba(255,${150 + Math.floor(r() * 80)},80,0.55)`)
    e.addColorStop(1, 'rgba(255,120,40,0)')
    ctx.fillStyle = e
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  const core = ctx.createRadialGradient(s / 2, s * 0.9, 0, s / 2, s * 0.9, s * 0.5)
  core.addColorStop(0, 'rgba(255,170,80,0.55)')
  core.addColorStop(1, 'rgba(255,120,40,0)')
  ctx.fillStyle = core
  ctx.fillRect(0, 0, s, s)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// ---------------------------------------------------------------------------------------------------------------
// The ring

/** The ring around the croissant: radius, height of the band. */
export const RING = { radius: 1.62, height: 0.24 }

/**
 * The band's surface, painted once on canvases: black enamel inlaid with the gold wordmark (four times round),
 * a small wheat ear between the words, a fine gold line along each edge.
 * Returns the colour map, a roughness/metalness map (G/B, as three reads them) and a bump map of the inlay.
 */
export function ringTextures() {
  const W = 4096
  const H = 160
  const circumference = TAU * RING.radius
  // canvas pixels are not square on the band: draw everything narrowed so it comes out true
  const sx = (RING.height * W) / (H * circumference)
  const COPIES = 4
  const word = new Path2D(WORDMARK.d)
  const [vx, vy, vw, vh] = WORDMARK.viewBox.split(' ').map(Number)
  const letterH = H * 0.5
  const k = letterH / vh

  const canvas = () => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    return [c, c.getContext('2d')!] as const
  }

  /** Draws the inlay (wordmarks, ears, edge lines) in one fill style. */
  const inlay = (ctx: CanvasRenderingContext2D) => {
    for (let i = 0; i < COPIES; i++) {
      const cx = ((i + 0.5) / COPIES) * W
      ctx.setTransform(k * sx, 0, 0, k, cx - (vx + vw / 2) * k * sx, H / 2 - (vy + vh / 2) * k)
      ctx.fill(word)
      // a wheat ear lying along the band, between this word and the next
      ear(ctx, ((i + 1) / COPIES) * W, H / 2)
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillRect(0, H * 0.075, W, H * 0.022)
    ctx.fillRect(0, H * 0.903, W, H * 0.022)
  }
  const ear = (ctx: CanvasRenderingContext2D, cx: number, cy: number) => {
    const L = H * 0.62
    ctx.save()
    ctx.setTransform(sx, 0, 0, 1, cx, cy)
    ctx.fillRect(-L / 2, -1.2, L * 0.98, 2.4)
    for (let j = 0; j < 6; j++) {
      const x = -L / 2 + L * 0.22 + j * L * 0.12
      for (const side of [-1, 1]) {
        ctx.beginPath()
        ctx.ellipse(x + 4, side * 7, 9, 3.6, side * 0.55, 0, TAU)
        ctx.fill()
      }
    }
    ctx.beginPath()
    ctx.ellipse(L / 2 + 2, 0, 9, 3.4, 0, 0, TAU)
    ctx.fill()
    ctx.restore()
  }

  const [colorC, color] = canvas()
  color.fillStyle = '#17110d'
  color.fillRect(0, 0, W, H)
  color.fillStyle = '#e6c58e'
  inlay(color)

  // roughness (G) and metalness (B): glossy enamel, satin gold
  const [ormC, orm] = canvas()
  orm.fillStyle = 'rgb(255, 40, 0)'
  orm.fillRect(0, 0, W, H)
  orm.fillStyle = 'rgb(255, 78, 255)'
  inlay(orm)

  const [bumpC, bump] = canvas()
  bump.fillStyle = '#000'
  bump.fillRect(0, 0, W, H)
  bump.filter = 'blur(1.5px)'
  bump.fillStyle = '#fff'
  inlay(bump)

  const map = new THREE.CanvasTexture(colorC)
  map.colorSpace = THREE.SRGBColorSpace
  const ormMap = new THREE.CanvasTexture(ormC)
  const bumpMap = new THREE.CanvasTexture(bumpC)
  for (const t of [map, ormMap, bumpMap]) {
    t.wrapS = THREE.RepeatWrapping
    t.anisotropy = 8
  }
  return { map, ormMap, bumpMap }
}

// ---------------------------------------------------------------------------------------------------------------
// Wheat

export type Sheaf = { x: number; z: number; height: number; stalks: number; seed: number }

/** A wheat grain's husk (spikelet): a teardrop, base at y = 0, tip at y = 1, round in section (scaled later). */
function spikeletGeometry() {
  const pts: THREE.Vector2[] = []
  const n = 9
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const r = 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.85)
    pts.push(new THREE.Vector2(Math.max(r, i === 0 || i === n ? 0 : 0.01), t))
  }
  const g = new THREE.LatheGeometry(pts, 9)
  // straw at the base, ripe gold at the belly, pale at the tip
  const P = g.getAttribute('position')
  const col = new Float32Array(P.count * 3)
  const base = new THREE.Color('#a87a3c')
  const belly = new THREE.Color('#dcb86e')
  const tip = new THREE.Color('#f0dca6')
  const c = new THREE.Color()
  for (let i = 0; i < P.count; i++) {
    const t = P.getY(i)
    if (t < 0.45) c.copy(base).lerp(belly, t / 0.45)
    else c.copy(belly).lerp(tip, (t - 0.45) / 0.55)
    c.toArray(col, i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return g
}

/**
 * Sheaves of bearded wheat, each tied with a gold band: stems merged into one mesh, husks and awns instanced, so
 * a few thousand grains are three draw calls.
 */
export function wheat(sheaves: Sheaf[]) {
  const stems: THREE.BufferGeometry[] = []
  const husks: THREE.Matrix4[] = []
  const huskTint: THREE.Color[] = []
  const awns: THREE.Matrix4[] = []
  const ties: THREE.Matrix4[] = []

  const M = new THREE.Matrix4()
  const X = new THREE.Vector3()
  const Y = new THREE.Vector3()
  const Z = new THREE.Vector3()
  const S = new THREE.Vector3()
  const ripe = new THREE.Color('#ffffff')
  const green = new THREE.Color('#e9ecc4')
  const pale = new THREE.Color('#fff0d8')
  const deep = new THREE.Color('#d9b98f')

  /** Places a unit object (base at origin, along +y) at `p`, along `dir`, facing `face`, scaled. */
  const place = (
    p: THREE.Vector3,
    dir: THREE.Vector3,
    face: THREE.Vector3,
    sx: number,
    sy: number,
    sz: number,
  ) => {
    Y.copy(dir).normalize()
    X.crossVectors(Y, face).normalize()
    Z.crossVectors(X, Y)
    M.makeBasis(X.multiplyScalar(sx), Y.multiplyScalar(sy), Z.multiplyScalar(sz)).setPosition(p)
    return M.clone()
  }

  for (const sheaf of sheaves) {
    const r = mulberry32(sheaf.seed)
    const base = new THREE.Vector3(sheaf.x, FLOOR, sheaf.z)
    const TIE = 0.78
    // the sheaf leans away from the arches' axis a little
    const outward = new THREE.Vector3(Math.sign(sheaf.x) || 1, 0, 0)
    for (let s = 0; s < sheaf.stalks; s++) {
      const phi = r() * TAU
      const q = Math.sqrt(r())
      const radial = new THREE.Vector3(Math.cos(phi), 0, Math.sin(phi))
      // bundled stalks cross at the tie: the foot splays one way, the head the other
      const foot = radial.clone().multiplyScalar(-0.2 * q)
      const head = radial
        .clone()
        .multiplyScalar(0.8 * q + 0.15)
        .addScaledVector(outward, 0.35)
      const h = sheaf.height * (0.86 + r() * 0.18)
      const curve = new THREE.CatmullRomCurve3(
        [
          base
            .clone()
            .add(foot)
            .setY(FLOOR - 0.02),
          base
            .clone()
            .addScaledVector(radial, 0.035 * q)
            .setY(FLOOR + TIE),
          base
            .clone()
            .addScaledVector(head, 0.42)
            .setY(FLOOR + TIE + (h - TIE) * 0.6),
          base
            .clone()
            .add(head)
            .setY(FLOOR + h),
        ],
        false,
        'centripetal',
      )
      const tube = new THREE.TubeGeometry(curve, 28, 0.0085 + r() * 0.0025, 5, false)
      stems.push(tube)

      // the ear, nodding outward under its own weight
      const top = curve.getPoint(1)
      const dir = curve
        .getTangent(1)
        .addScaledVector(head.clone().normalize(), 0.45 * q)
        .add(new THREE.Vector3(0, -0.15 - r() * 0.2, 0))
        .normalize()
      S.set(r() - 0.5, r() - 0.5, r() - 0.5)
        .cross(dir)
        .normalize() // the ear's flat side
      const face = new THREE.Vector3().crossVectors(S, dir).normalize()
      const L = 0.4 + r() * 0.08
      const count = 18 + Math.floor(r() * 5)
      const tint = new THREE.Color().copy(ripe).lerp(r() < 0.3 ? green : r() < 0.5 ? deep : pale, r() * 0.7)
      for (let k = 0; k < count; k++) {
        const t = k / (count - 1)
        const side = k % 2 ? 1 : -1
        const size = (0.82 + 0.3 * Math.sin(Math.PI * (0.25 + t * 0.7))) * (t > 0.92 ? 0.8 : 1)
        const axis = dir
          .clone()
          .multiplyScalar(Math.cos(0.44))
          .addScaledVector(S, side * Math.sin(0.44))
        const at = top
          .clone()
          .addScaledVector(dir, 0.015 + t * L)
          .addScaledVector(S, side * 0.014)
        husks.push(place(at, axis, face, 0.05 * size, 0.088 * size, 0.038 * size))
        huskTint.push(tint)
        // the awn: from the husk's tip, long, nearly along the ear
        const awnDir = dir
          .clone()
          .addScaledVector(S, side * (0.16 + r() * 0.08))
          .add(new THREE.Vector3((r() - 0.5) * 0.06, (r() - 0.5) * 0.06, (r() - 0.5) * 0.06))
        const tipAt = at.clone().addScaledVector(axis, 0.082 * size)
        awns.push(place(tipAt, awnDir, face, 1, 0.22 + t * 0.16 + r() * 0.08, 1))
      }
      // the terminal grain, straight up the axis
      const end = top.clone().addScaledVector(dir, 0.02 + L)
      husks.push(place(end, dir, face, 0.04, 0.08, 0.03))
      huskTint.push(tint)
      awns.push(place(end.clone().addScaledVector(dir, 0.075), dir, face, 1, 0.34, 1))
    }
    // the gold band round the bundle
    for (const dy of [-0.035, 0.035]) {
      ties.push(new THREE.Matrix4().makeTranslation(sheaf.x, FLOOR + TIE + dy, sheaf.z))
    }
  }

  // stems: one mesh, straw darker at the foot, gold near the ear
  const stemGeo = mergeGeometries(stems)!
  stems.forEach((g) => g.dispose())
  {
    const uv = stemGeo.getAttribute('uv')
    const col = new Float32Array(uv.count * 3)
    const low = new THREE.Color('#7d5a2c')
    const high = new THREE.Color('#d6b06a')
    const c = new THREE.Color()
    for (let i = 0; i < uv.count; i++) {
      c.copy(low)
        .lerp(high, Math.pow(uv.getX(i), 0.6))
        .toArray(col, i * 3)
    }
    stemGeo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  }
  const straw = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 })
  const stemMesh = new THREE.Mesh(stemGeo, straw)

  const huskGeo = spikeletGeometry()
  const husk = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58 })
  const huskMesh = new THREE.InstancedMesh(huskGeo, husk, husks.length)
  husks.forEach((m, i) => {
    huskMesh.setMatrixAt(i, m)
    huskMesh.setColorAt(i, huskTint[i])
  })

  const awnGeo = new THREE.CylinderGeometry(0.0007, 0.003, 1, 3, 1, true)
  awnGeo.translate(0, 0.5, 0)
  const awn = new THREE.MeshStandardMaterial({ color: '#e2c68c', roughness: 0.5, side: THREE.DoubleSide })
  const awnMesh = new THREE.InstancedMesh(awnGeo, awn, awns.length)
  awns.forEach((m, i) => awnMesh.setMatrixAt(i, m))

  const tieGeo = new THREE.TorusGeometry(0.085, 0.016, 8, 40)
  tieGeo.rotateX(Math.PI / 2)
  const tieMat = new THREE.MeshStandardMaterial({ color: '#d9b77a', metalness: 1, roughness: 0.3 })
  const tieMesh = new THREE.InstancedMesh(tieGeo, tieMat, ties.length)
  ties.forEach((m, i) => tieMesh.setMatrixAt(i, m))

  const group = new THREE.Group()
  group.add(stemMesh, huskMesh, awnMesh, tieMesh)
  for (const m of [huskMesh, awnMesh, tieMesh]) m.computeBoundingSphere()
  return {
    group,
    dispose() {
      for (const g of [stemGeo, huskGeo, awnGeo, tieGeo]) g.dispose()
      for (const m of [straw, husk, awn, tieMat]) m.dispose()
      huskMesh.dispose()
      awnMesh.dispose()
      tieMesh.dispose()
    },
  }
}
