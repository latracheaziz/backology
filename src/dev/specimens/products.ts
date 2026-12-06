/**
 * Procedural "specimens" for the ingredient photo slots (and the croissants, now shown in real photographs).
 * Each builder returns a THREE.Group resting on y = 0. scripts/render-specimens.mjs renders them to JPG.
 */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { grainTexture } from '@/three/textures'
import { mulberry32, smoothstep } from '@/three/math'
import { hex, instanced, lieOn, noise, scatter, surface, type SurfaceFn } from './shapes'

const TAU = Math.PI * 2

const tex = (t: THREE.Texture, rx: number, ry: number) => {
  const c = t.clone()
  c.repeat.set(rx, ry)
  return c
}

const mesh = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[]) => {
  const x = new THREE.Mesh(g, m)
  x.castShadow = true
  x.receiveShadow = true
  return x
}

// ---------------------------------------------------------------------------------------------------------------
// Viennoiserie
// ---------------------------------------------------------------------------------------------------------------

/** Crescent with seven lobes and twisted lamination; the tips pinch to points. */
const croissantFn =
  (fat = 1): SurfaceFn =>
  (u, v, out) => {
    const a = v * TAU
    const theta = (u - 0.5) * 2.35
    const e = Math.abs(u - 0.5) * 2
    const Rc = 1.05
    const sx = Math.sin(theta) * Rc
    const sz = Math.cos(theta) * Rc - Rc * 0.55 - Math.pow(e, 3) * 0.25
    const sy = -Math.pow(e, 2.2) * 0.12
    const nx = Math.sin(theta)
    const nz = Math.cos(theta)
    const s = Math.sin(Math.PI * u)
    const taper = Math.pow(s, 0.75)
    const lobe = 0.82 + 0.18 * Math.pow(Math.abs(Math.sin(u * Math.PI * 7)), 0.6)
    const twist = 1 + 0.07 * Math.sin(a * 2 + u * 38)
    const r = (0.42 * taper * lobe * twist + 0.035 * Math.pow(s, 0.35)) * fat
    const cy = Math.sin(a)
    const cx = Math.cos(a)
    const flatten = cy < 0 ? 0.36 : 0.8
    out.set(sx + nx * cx * r, sy + cy * r * flatten, sz + nz * cx * r)
  }

function croissantColors(baked: number) {
  const pale = hex('#efcd92')
  const golden = hex('#d0893a').lerp(hex('#b8692a'), baked)
  const deep = hex('#93491a').lerp(hex('#6e3210'), baked)
  const tip = hex('#6f3311')
  return (u: number, v: number, _p: THREE.Vector3, out: THREE.Color) => {
    const a = v * TAU
    const top = Math.sin(a)
    const crest = Math.pow(Math.abs(Math.sin(u * Math.PI * 7)), 0.6)
    const streak = 0.5 + 0.5 * Math.sin(a * 2 + u * 38)
    out.copy(pale).lerp(golden, smoothstep(0, 0.4, crest))
    out.lerp(deep, smoothstep(0.55, 1, crest) * (0.3 + 0.5 * Math.max(0, top)))
    out.lerp(deep, 0.22 * Math.pow(streak, 8))
    // fine lamination lines show in the paler grooves between the lobes
    const lines = Math.pow(0.5 + 0.5 * Math.sin(a * 9 + u * 150), 6)
    out.lerp(golden, lines * (1 - smoothstep(0.2, 0.6, crest)) * 0.55)
    out.lerp(tip, Math.pow(Math.abs(u - 0.5) * 2, 4) * 0.75)
    if (top < -0.25) out.lerp(pale, 0.3)
    out.multiplyScalar(0.88 + noise.fbm(u * 34, v * 14, 3) * 0.24)
  }
}

const pastry = (extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}) =>
  new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.56,
    clearcoat: 0.22,
    clearcoatRoughness: 0.5,
    bumpMap: tex(grainTexture(), 14, 5),
    bumpScale: 0.9,
    sheen: 0.25,
    sheenColor: new THREE.Color('#ffd6a0'),
    ...extra,
  })

export function buildCroissant() {
  const g = new THREE.Group()
  const { geometry } = surface(croissantFn(), 260, 96, croissantColors(0.3))
  g.add(mesh(geometry, pastry()))
  g.rotation.y = Math.PI - 0.3
  return g
}

export function buildAlmondCroissant() {
  const g = new THREE.Group()
  const fn = croissantFn(1.04)
  const base = croissantColors(0.55)
  const sugar = hex('#f7f2ea')
  const { geometry, sign } = surface(fn, 220, 72, (u, v, p, out) => {
    base(u, v, p, out)
    // icing sugar settles on the upward faces, in drifts
    const top = Math.sin(v * TAU)
    const drift = smoothstep(0.38, 0.7, noise.fbm(u * 42 + 3, v * 21, 3))
    out.lerp(sugar, smoothstep(0.3, 0.85, top) * (0.35 + 0.6 * drift))
  })
  g.add(mesh(geometry, pastry({ clearcoat: 0.25, roughness: 0.6 })))

  // toasted flaked almonds
  const spots = scatter(fn, sign, 64, 7, (_u, _v, _p, n, r) => n.y > 0.55 && r() > 0.1)
  const r = mulberry32(3)
  const flake = new THREE.CylinderGeometry(1, 1, 1, 20)
  const almondColors = ['#efdcb2', '#e6c88f', '#d6a865', '#f2e6cc'].map(hex)
  g.add(
    instanced(
      flake,
      new THREE.MeshStandardMaterial({ roughness: 0.62 }),
      spots.map(({ p, n }) =>
        lieOn(p, n, r() * TAU, new THREE.Vector3(0.075, 0.009, 0.048).multiplyScalar(0.8 + r() * 0.4), 0.006),
      ),
      spots.map(() => almondColors[Math.floor(r() * almondColors.length)].clone()),
    ),
  )
  g.rotation.y = Math.PI + 0.35
  return g
}

/** A laminated rectangle with flat, spiralled ends and two batons of dark chocolate showing in each end. */
export function buildPainAuChocolat() {
  const L = 1.5
  const W = 0.47
  const H = 0.26
  const RIM = 0.07
  const CAP = 0.16
  const section = (a: number) => {
    const c = Math.cos(a)
    const s = Math.sin(a)
    const k = 2 / 3.4
    return [
      Math.sign(c) * Math.pow(Math.abs(c), k) * W,
      Math.sign(s) * Math.pow(Math.abs(s), k) * (s > 0 ? H : H * 0.42),
    ]
  }
  // t: 0..CAP cap, then body, then mirrored cap
  const place = (t: number) => {
    if (t < CAP) {
      const q = t / CAP
      return { x: -L / 2 + RIM * (1 - Math.sqrt(Math.max(0, 1 - q ** 4))), s: q, cap: q }
    }
    if (t > 1 - CAP) {
      const q = (1 - t) / CAP
      return { x: L / 2 - RIM * (1 - Math.sqrt(Math.max(0, 1 - q ** 4))), s: q, cap: q }
    }
    const b = (t - CAP) / (1 - 2 * CAP)
    return { x: -L / 2 + RIM + b * (L - 2 * RIM), s: 1, cap: 1 }
  }
  const fn: SurfaceFn = (u, v, out) => {
    const a = v * TAU
    const { x, s } = place(u)
    const [z, y] = section(a)
    const ridge = 0.01 * Math.sin(a * 16) * Math.max(0, Math.sin(a)) * s
    const swell = 1 + 0.06 * Math.sin(Math.PI * ((x + L / 2) / L))
    out.set(x, (y + ridge) * s * swell + H * 0.42 * swell, z * s * swell)
  }
  const crust = hex('#7e4018')
  const dark = hex('#4a2009')
  const under = hex('#dcae6c')
  const dough = hex('#f1d49d')
  const layer = hex('#c98a42')
  const sheet = hex('#d9a764')
  const choc = hex('#2a1309')
  const { geometry } = surface(fn, 220, 120, (u, v, p, out) => {
    const a = v * TAU
    const { cap } = place(u)
    const top = Math.sin(a)
    if (cap < 0.93) {
      // end face: spiral of layers, two chocolate batons
      const zz = cap * Math.cos(a)
      const yy = cap * Math.sin(a)
      const spiral = 0.5 + 0.5 * Math.sin((cap * 3.4 + a / TAU) * TAU)
      out.copy(dough).lerp(layer, smoothstep(0.35, 0.75, spiral))
      for (const cz of [-0.36, 0.34]) {
        const d = Math.hypot((zz - cz) / 0.2, (yy - 0.05) / 0.3)
        out.lerp(choc, 1 - smoothstep(0.75, 1, d))
      }
      out.lerp(crust, smoothstep(0.75, 0.93, cap))
    } else {
      // egg-washed top, browner where it domes; the sides show the folded sheets as fine lines
      const streak = 0.5 + 0.5 * Math.sin(a * 16)
      out.copy(crust).lerp(dark, (0.3 + 0.4 * Math.pow(streak, 5)) * smoothstep(0.2, 0.9, top))
      const sideK = 1 - smoothstep(0.35, 0.75, Math.abs(top))
      const lines = Math.pow(0.5 + 0.5 * Math.sin(p.y * 140), 4)
      out.lerp(sheet.clone().lerp(crust, lines), sideK * 0.7)
      if (top < -0.3) out.lerp(under, 0.55)
    }
    out.multiplyScalar(0.88 + noise.fbm(u * 40, v * 18, 3) * 0.24)
  })
  const g = new THREE.Group()
  g.add(
    mesh(
      geometry,
      pastry({ roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.22, bumpScale: 1.3, sheen: 0 }),
    ),
  )
  g.rotation.y = 0.55
  return g
}

// ---------------------------------------------------------------------------------------------------------------
// Ingredients
// ---------------------------------------------------------------------------------------------------------------

/** A soft mound of flour, a dusting around it and a few wheat kernels. */
export function buildFlour() {
  const g = new THREE.Group()
  const fn: SurfaceFn = (u, v, out) => {
    const a = v * TAU
    const rr = u * 1.0
    const x = Math.cos(a) * rr
    const z = Math.sin(a) * rr
    const h = 0.52 * Math.exp(-Math.pow(rr / 0.55, 2)) * (1 - smoothstep(0.85, 1, u)) + 0.002
    out.set(x, h + 0.035 * (noise.fbm(x * 5 + 2, z * 5, 4) - 0.5) * smoothstep(0, 0.2, u) * (1 - u), z)
  }
  const { geometry } = surface(fn, 120, 160, (u, v, _p, out) => {
    out.set(hex('#f4efe6')).multiplyScalar(0.94 + noise.fbm(u * 20, v * 30, 2) * 0.1)
  })
  g.add(
    mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 1,
        bumpMap: tex(grainTexture(), 18, 18),
        bumpScale: 1.8,
      }),
    ),
  )
  const r = mulberry32(61)
  const dust: THREE.Matrix4[] = []
  for (let i = 0; i < 900; i++) {
    const a = r() * TAU
    const d = 0.75 + Math.pow(r(), 1.5) * 0.35
    dust.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(Math.cos(a) * d, 0.002, Math.sin(a) * d),
        new THREE.Quaternion(),
        new THREE.Vector3(0.012 + r() * 0.02, 0.002, 0.012 + r() * 0.02),
      ),
    )
  }
  g.add(
    instanced(
      new THREE.SphereGeometry(1, 8, 4),
      new THREE.MeshStandardMaterial({ color: '#efe9de', roughness: 1 }),
      dust,
    ),
  )
  const kernels: THREE.Matrix4[] = []
  for (let i = 0; i < 9; i++) {
    const a = 0.4 + r() * 2.4
    const d = 0.78 + r() * 0.25
    kernels.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(Math.cos(a) * d, 0.03, Math.sin(a) * d),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * TAU, 0)),
        new THREE.Vector3(0.07, 0.03, 0.035),
      ),
    )
  }
  g.add(
    instanced(
      new THREE.SphereGeometry(1, 16, 10),
      new THREE.MeshPhysicalMaterial({ color: '#c8964f', roughness: 0.45, clearcoat: 0.3 }),
      kernels,
    ),
  )
  return g
}

/** A bundle of cured Madagascar vanilla pods, oily and finely wrinkled, tied with raw twine. */
export function buildVanilla() {
  const g = new THREE.Group()
  const R = 0.062
  const pod = (len: number, bend: number, phase: number): SurfaceFn => {
    return (u, v, out) => {
      const a = v * TAU
      const x = (u - 0.5) * len
      const zc = bend * Math.sin(u * Math.PI + phase) * Math.abs(u - 0.5) * 2
      const s = Math.sin(Math.PI * u)
      const r =
        (R * Math.pow(s, 0.4) + 0.004) *
        (1 + 0.08 * Math.sin(a * 9 + u * 11) * noise.fbm(u * 30 + phase, v * 4, 2))
      out.set(x, Math.sin(a) * r * 0.62, zc + Math.cos(a) * r)
    }
  }
  const dark = hex('#24130a')
  const warm = hex('#4a2a15')
  const mat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.38,
    clearcoat: 0.65,
    clearcoatRoughness: 0.28,
    bumpMap: tex(grainTexture(), 26, 2),
    bumpScale: 1.6,
  })
  // [length, bend, phase, z, y, spin]
  const pods: [number, number, number, number, number, number][] = [
    [1.78, 0.05, 0.2, -0.16, 0, 0.04],
    [1.7, -0.04, 1.1, -0.055, 0, -0.03],
    [1.82, 0.03, 2.2, 0.055, 0, 0.02],
    [1.66, -0.05, 2.9, 0.16, 0, -0.05],
    [1.74, 0.04, 3.7, -0.1, 0.07, 0.07],
    [1.68, -0.03, 4.4, 0.1, 0.07, -0.06],
  ]
  for (const [len, bend, phase, z, y, spin] of pods) {
    const { geometry } = surface(pod(len, bend, phase), 220, 28, (u, v, _p, out) => {
      out.copy(dark).lerp(warm, noise.fbm(u * 50 + phase, v * 6, 3))
    })
    const m = mesh(geometry, mat)
    m.position.set(0, R * 0.62 + y, z)
    m.rotation.y = spin
    g.add(m)
  }
  // twine: three turns around the middle of the bundle
  const twine = new THREE.MeshStandardMaterial({
    color: '#c8b088',
    roughness: 0.95,
    bumpMap: tex(grainTexture(), 12, 1),
    bumpScale: 2,
  })
  for (let i = 0; i < 3; i++) {
    const ring = mesh(new THREE.TorusGeometry(1, 0.075, 10, 64), twine)
    ring.scale.set(0.25, 0.1, 0.11)
    ring.rotation.y = Math.PI / 2
    ring.position.set(-0.05 + i * 0.03, 0.085, 0)
    g.add(ring)
  }
  // one loose end
  const end = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, 0.2, 0.05),
    new THREE.Vector3(0.12, 0.17, 0.2),
    new THREE.Vector3(0.22, 0.02, 0.3),
    new THREE.Vector3(0.36, 0.008, 0.36),
  ])
  g.add(mesh(new THREE.TubeGeometry(end, 40, 0.009, 8), twine))
  g.rotation.y = -0.28
  return g
}

/** A pile of roasted cocoa beans in front of a whole ribbed pod. */
export function buildCocoa() {
  const g = new THREE.Group()
  const r = mulberry32(71)
  const beanColors = ['#6b3b22', '#7a4428', '#5a301b', '#8a5232', '#4f2a18'].map(hex)
  const bean = new THREE.SphereGeometry(1, 36, 24)
  const bp = bean.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i)
    const y = bp.getY(i)
    const z = bp.getZ(i)
    const k = 1 + 0.05 * (noise.fbm(x * 3 + 1, z * 3 + y * 2, 3) - 0.5) + 0.03 * Math.sin(z * 18)
    bp.setXYZ(i, x * k, y * k, z * k)
  }
  bean.computeVertexNormals()
  const beanMat = new THREE.MeshPhysicalMaterial({
    roughness: 0.55,
    clearcoat: 0.25,
    bumpMap: tex(grainTexture(), 2, 2),
    bumpScale: 1.5,
  })
  const mats: THREE.Matrix4[] = []
  const cols: THREE.Color[] = []
  const placed: THREE.Vector3[] = []
  for (let i = 0; i < 26 && placed.length < 17; i++) {
    const a = r() * TAU
    const d = Math.sqrt(r()) * 0.55
    const p = new THREE.Vector3(Math.cos(a) * d + 0.1, 0, Math.sin(a) * d + 0.25)
    if (placed.some((q) => q.distanceTo(p) < 0.2)) continue
    placed.push(p)
    p.y = 0.075
    mats.push(
      new THREE.Matrix4().compose(
        p,
        new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.3, r() * TAU, (r() - 0.5) * 0.3)),
        new THREE.Vector3(0.16, 0.08, 0.105).multiplyScalar(0.9 + r() * 0.2),
      ),
    )
    cols.push(beanColors[Math.floor(r() * beanColors.length)].clone())
  }
  // a second layer on the pile
  for (let i = 0; i < 4; i++) {
    const a = r() * TAU
    const d = r() * 0.2
    mats.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(Math.cos(a) * d + 0.1, 0.19, Math.sin(a) * d + 0.25),
        new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.6, r() * TAU, (r() - 0.5) * 0.6)),
        new THREE.Vector3(0.16, 0.08, 0.105),
      ),
    )
    cols.push(beanColors[Math.floor(r() * beanColors.length)].clone())
  }
  g.add(instanced(bean, beanMat, mats, cols))

  // the pod: ten ribs, tapering to a point
  const fn: SurfaceFn = (u, v, out) => {
    const a = v * TAU
    const s = Math.sin(Math.PI * u)
    const rr =
      0.3 *
      Math.pow(s, 0.7) *
      (1 + 0.075 * Math.pow(Math.abs(Math.cos(5 * a)), 0.6)) *
      (1 + 0.03 * noise.fbm(u * 12, v * 9, 2))
    out.set((u - 0.5) * 1.25 + 0.06 * Math.pow(u, 6), Math.sin(a) * rr, Math.cos(a) * rr)
  }
  const ridge = hex('#ad5f2a')
  const groove = hex('#56230d')
  const { geometry } = surface(fn, 120, 120, (u, v, _p, out) => {
    const rib = Math.pow(Math.abs(Math.cos(5 * v * TAU)), 0.6)
    out
      .copy(groove)
      .lerp(ridge, rib)
      .multiplyScalar(0.85 + noise.fbm(u * 30, v * 20, 3) * 0.3)
  })
  const podMesh = mesh(
    geometry,
    new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.62,
      clearcoat: 0.2,
      bumpMap: tex(grainTexture(), 8, 8),
      bumpScale: 1.4,
    }),
  )
  podMesh.position.set(-0.15, 0.28, -0.42)
  podMesh.rotation.set(0, -0.35, 0.05)
  g.add(podMesh)
  return g
}

/** A block of churned butter on a copper dish, with a curl on top and a few drops of water. */
export function buildButter() {
  const g = new THREE.Group()
  const butterMat = new THREE.MeshPhysicalMaterial({
    color: '#efcf78',
    roughness: 0.42,
    clearcoat: 0.18,
    clearcoatRoughness: 0.4,
    sheen: 0.5,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#fff0bc'),
    bumpMap: tex(grainTexture(), 2, 2),
    bumpScale: 0.6,
  })
  const dish = mesh(
    new RoundedBoxGeometry(1.7, 0.05, 1.05, 4, 0.024),
    new THREE.MeshStandardMaterial({ color: '#d08a5a', metalness: 0.9, roughness: 0.4 }),
  )
  dish.position.y = 0.025
  g.add(dish)
  const block = mesh(new RoundedBoxGeometry(1.08, 0.44, 0.64, 6, 0.05), butterMat)
  block.position.set(0.05, 0.05 + 0.22, 0)
  block.rotation.y = -0.12
  g.add(block)

  // curl: a thin sheet rolled up on itself, ruffled at the edges
  const fn: SurfaceFn = (u, v, out) => {
    const phi = v * TAU * 1.6
    const rho = 0.085 * (1 - phi / (TAU * 2.1)) + 0.004 * Math.sin(u * 40) * (1 - v)
    out.set((u - 0.5) * 0.3, Math.sin(phi) * rho, Math.cos(phi) * rho)
  }
  const { geometry } = surface(fn, 48, 120)
  const curl = new THREE.Mesh(
    geometry,
    new THREE.MeshPhysicalMaterial({
      color: '#f3d98e',
      roughness: 0.4,
      clearcoat: 0.2,
      sheen: 0.5,
      sheenColor: new THREE.Color('#fff0bc'),
      side: THREE.DoubleSide,
    }),
  )
  curl.castShadow = true
  curl.position.set(0.12, 0.05 + 0.44 + 0.075, 0.02)
  curl.rotation.set(0, 0.5, 0.15)
  g.add(curl)

  const r = mulberry32(83)
  const drops: THREE.Matrix4[] = []
  for (let i = 0; i < 16; i++) {
    const onTop = i < 9
    const x = onTop ? (r() - 0.5) * 0.9 : (r() > 0.5 ? 1 : -1) * (0.62 + r() * 0.15)
    const z = onTop ? (r() - 0.5) * 0.5 : (r() - 0.5) * 0.8
    const y = onTop ? 0.05 + 0.44 : 0.05
    const s = 0.012 + r() * 0.016
    drops.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, y + s * 0.3, z),
        new THREE.Quaternion(),
        new THREE.Vector3(s, s * 0.6, s),
      ),
    )
  }
  g.add(
    instanced(
      new THREE.SphereGeometry(1, 16, 10),
      new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        roughness: 0.05,
        transmission: 1,
        thickness: 0.02,
        ior: 1.33,
        clearcoat: 1,
      }),
      drops,
    ),
  )
  g.rotation.y = 0.25
  return g
}

export const BUILDERS = {
  croissant: buildCroissant,
  painChocolat: buildPainAuChocolat,
  amande: buildAlmondCroissant,
  flour: buildFlour,
  vanilla: buildVanilla,
  cocoa: buildCocoa,
  butter: buildButter,
} as const
export type SpecimenId = keyof typeof BUILDERS
