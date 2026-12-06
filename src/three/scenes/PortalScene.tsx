import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { buildPieces } from '../models/scanProducts'
import { crustMaterial, useScan } from '../models/useScan'
import {
  ARCH,
  ARCH_Z,
  BACK_Z,
  FLOOR,
  RING,
  archBead,
  archGeometry,
  glowTexture,
  ovenTexture,
  plinthGeometry,
  poolTexture,
  ringTextures,
  wheat,
  worldUV,
  type Sheaf,
} from '../models/portal'
import { StudioEnv } from '../env/StudioEnv'
import { GoldDust, LightBeam } from '../models/Atmosphere'
import { clamp, damp, easeInOut } from '../math'
import { pointer, stage } from '@/lib/store'
import { loader } from '@/lib/loader'
import type { CollectionId } from '@/content/data'

type Props = { quality: 'high' | 'low'; reduced: boolean }

const PLASTER = ['diff', 'nor', 'arm'].map((m) => `/textures/plaster/plaster_${m}_1k.webp`)

type Float = { id: CollectionId; at: [number, number, number]; s: number; rot: [number, number, number] }
/** Pieces in the air around the plinth (true size × s), tilted to show their tops. */
const FLOATERS: Float[] = [
  { id: 'painChocolat', at: [-2.55, 2.0, 0.9], s: 0.62, rot: [0.55, 0.6, 0.18] },
  { id: 'amande', at: [2.75, 1.5, 0.5], s: 0.62, rot: [0.6, -0.7, -0.12] },
  { id: 'pistache', at: [-2.4, 0.6, 2.2], s: 0.5, rot: [0.75, 0.9, 0.2] },
  { id: 'chocolat', at: [2.45, 0.25, 2.4], s: 0.5, rot: [0.65, -1.1, -0.15] },
  { id: 'croissant', at: [-1.55, 3.15, -1.7], s: 0.42, rot: [0.45, 1.8, 0.1] },
]
/** Copies of some of them further in, passed on the way through the arches. */
const ECHOES: { of: number; at: [number, number, number]; s: number; rot: [number, number, number] }[] = [
  { of: 4, at: [1.55, 2.75, -6.3], s: 0.45, rot: [0.5, -0.8, 0] },
  { of: 0, at: [-1.4, 2.2, -8.7], s: 0.5, rot: [0.45, 1.2, 0.1] },
  { of: 1, at: [1.3, 0.7, -10.9], s: 0.45, rot: [0.6, -0.4, 0] },
]
const SHEAVES: Sheaf[] = [
  { x: -3.75, z: -1.3, height: 3.1, stalks: 28, seed: 3 },
  { x: 3.75, z: -1.3, height: 3.1, stalks: 28, seed: 5 },
  { x: -3.45, z: -3.8, height: 3.45, stalks: 26, seed: 7 },
  { x: 3.45, z: -3.8, height: 3.45, stalks: 26, seed: 11 },
  { x: -1.8, z: -6.2, height: 2.5, stalks: 18, seed: 13 },
  { x: 1.8, z: -6.2, height: 2.5, stalks: 18, seed: 17 },
]

/** Where the ring floats: its centre and tilt (the front dips, so it reads as a ring from the camera). */
const RING_Y = 0.34
const RING_TILT: [number, number, number] = [0.26, 0, -0.07]

/**
 * The flight through the world, keyed on the hero's scroll progress: a front view of the plinth framed by the
 * arches, a pass over the croissant and its ring, then down the enfilade to the oven's mouth.
 */
const PATH = (front: number) => ({
  pos: new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.75, front),
    new THREE.Vector3(0, 2.55, 3.7),
    new THREE.Vector3(0, 2.35, -0.5),
    new THREE.Vector3(0, 1.75, -6.0),
    new THREE.Vector3(0, 1.4, -10.7),
  ]),
  look: new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.95, -2),
    new THREE.Vector3(0, 0.3, -1.3),
    new THREE.Vector3(0, 1.55, -7),
    new THREE.Vector3(0, 1.25, -13),
    new THREE.Vector3(0, 0.6, -16),
  ]),
})

/** Dust in the air down the whole enfilade (half extents, centred on z = -4.5). */
const DUST_BOX: [number, number, number] = [4.6, 3.2, 10]

const POS = new THREE.Vector3()
const LOOK = new THREE.Vector3()

/** The oven's mouth in the far wall: a thick wall with an arched opening, fire light inside. */
function backWallGeometry() {
  const wall = new THREE.Shape()
  wall.moveTo(-5.2, FLOOR)
  wall.lineTo(5.2, FLOOR)
  wall.lineTo(5.2, 6.2)
  wall.lineTo(-5.2, 6.2)
  wall.closePath()
  const mouth = new THREE.Path()
  const w = 1.05
  const sill = -0.5
  const spring = 0.25
  mouth.moveTo(-w, sill)
  mouth.lineTo(-w, spring)
  mouth.absarc(0, spring, w, Math.PI, 0, true)
  mouth.lineTo(w, sill)
  mouth.closePath()
  wall.holes.push(mouth)
  const g = new THREE.ExtrudeGeometry(wall, {
    depth: 0.7,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 3,
    curveSegments: 48,
  })
  g.translate(0, 0, BACK_Z - 0.7)
  g.deleteAttribute('uv')
  g.computeVertexNormals()
  return worldUV(g, 0.42)
}

/**
 * Home entrance: the world of the brand. Reads `stage.hero` (scroll progress through the hero) and flies the camera
 * through it; the pointer sways the view a little.
 */
export default function PortalScene({ quality, reduced }: Props) {
  const { camera, size, gl } = useThree()
  const high = quality === 'high'
  const s = useRef({ p: 0, spin: 0, turn: 0, px: 0, py: 0, ready: 0, fire: 0 })
  const hero = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Group>(null)
  const floaters = useRef<(THREE.Group | null)[]>([])
  const fire = useRef<THREE.PointLight>(null)
  const spotTarget = useMemo(() => {
    const o = new THREE.Object3D()
    o.position.set(0, 0.2, 0)
    return o
  }, [])

  // product-photo colour: the neutral curve keeps the crust the colour it was photographed
  useLayoutEffect(() => {
    const before = gl.toneMapping
    gl.toneMapping = THREE.NeutralToneMapping
    return () => {
      gl.toneMapping = before
    }
  }, [gl])

  // the preloader waits for the first frames (see StageCanvas)
  useEffect(() => {
    loader.progress('stage', 0.7)
  }, [])

  // ---- the croissants -------------------------------------------------------------------------------------
  const { source, maps } = useScan(quality)
  const crust = useMemo(() => crustMaterial(maps), [maps])
  const built = useMemo(
    () => buildPieces(source, crust, ['croissant', ...FLOATERS.map((f) => f.id)], (i) => i === 0),
    [source, crust],
  )
  const echoes = useMemo(() => ECHOES.map((e) => built.pieces[e.of + 1].clone()), [built])
  useEffect(() => {
    built.pieces[0].traverse((o) => {
      if (o instanceof THREE.Mesh && !(o.material as THREE.Material).transparent) o.castShadow = true
    })
  }, [built])

  // ---- the architecture -------------------------------------------------------------------------------------
  const plaster = useLoader(THREE.TextureLoader, PLASTER)
  useMemo(() => {
    for (const t of plaster) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
      t.needsUpdate = true
    }
    plaster[0].colorSpace = THREE.SRGBColorSpace
  }, [plaster, gl])

  const world = useMemo(() => {
    const [diff, nor, arm] = plaster
    const stone = new THREE.MeshStandardMaterial({
      map: diff,
      normalMap: nor,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: arm,
      aoMap: arm,
      // a pale lime plaster: brighter than the photographed wall
      color: new THREE.Color(1.22, 1.17, 1.1),
      roughness: 1,
    })
    const floor = new THREE.MeshStandardMaterial({
      map: diff,
      normalMap: nor,
      normalScale: new THREE.Vector2(0.3, 0.3),
      color: '#5a4a3d',
      roughness: 0.36,
    })
    const gold = new THREE.MeshStandardMaterial({ color: '#d9b77a', metalness: 1, roughness: 0.26 })
    const ringTex = ringTextures()
    const band = new THREE.MeshStandardMaterial({
      map: ringTex.map,
      roughnessMap: ringTex.ormMap,
      metalnessMap: ringTex.ormMap,
      bumpMap: ringTex.bumpMap,
      bumpScale: 1.6,
      roughness: 1,
      metalness: 1,
    })
    const goldInside = gold.clone()
    goldInside.side = THREE.BackSide
    goldInside.roughness = 0.34
    const glow = glowTexture()
    const halo = new THREE.MeshBasicMaterial({
      map: glow,
      color: new THREE.Color(1.1, 0.8, 0.55),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
    })
    const oven = ovenTexture()
    const embers = new THREE.MeshBasicMaterial({
      map: oven,
      color: new THREE.Color(2.4, 1.7, 1.25),
      fog: false,
      toneMapped: false,
    })
    const pool = poolTexture()
    const shade = new THREE.MeshBasicMaterial({
      map: pool,
      transparent: true,
      depthWrite: false,
      opacity: 0.8,
    })

    const arch = archGeometry()
    const bead = archBead()
    const plinth = plinthGeometry()
    const back = backWallGeometry()
    const floorGeo = new THREE.PlaneGeometry(16, 36)
    floorGeo.rotateX(-Math.PI / 2)
    floorGeo.translate(0, FLOOR, -6)
    worldUV(floorGeo, 0.42)
    const bandGeo = new THREE.CylinderGeometry(RING.radius, RING.radius, RING.height, 256, 1, true)
    const insideGeo = new THREE.CylinderGeometry(
      RING.radius - 0.006,
      RING.radius - 0.006,
      RING.height,
      256,
      1,
      true,
    )
    const rimGeo = new THREE.TorusGeometry(RING.radius - 0.003, 0.014, 10, 256)
    rimGeo.rotateX(Math.PI / 2)
    const lineGeo = new THREE.TorusGeometry(1.046, 0.011, 8, 180)
    lineGeo.rotateX(Math.PI / 2)
    const plane = new THREE.PlaneGeometry(1, 1)
    const flat = new THREE.PlaneGeometry(1, 1)
    flat.rotateX(-Math.PI / 2)

    // shade where things stand: the plinth, every pier, every sheaf
    const spots: [number, number, number, number][] = [[0, 0, 4.2, 4.2]]
    for (const z of ARCH_Z) {
      for (const side of [-1, 1]) spots.push([side * (ARCH.halfWidth + ARCH.band / 2), z, 1.9, 1.7])
    }
    for (const sh of SHEAVES) spots.push([sh.x, sh.z, 1.1, 1.1])
    const shadeMesh = new THREE.InstancedMesh(flat, shade, spots.length)
    const m = new THREE.Matrix4()
    spots.forEach(([x, z, w, d], i) => {
      m.makeScale(w, 1, d).setPosition(x, FLOOR + 0.004, z)
      shadeMesh.setMatrixAt(i, m)
    })
    shadeMesh.renderOrder = -1

    return {
      stone,
      floor,
      gold,
      band,
      goldInside,
      halo,
      embers,
      arch,
      bead,
      plinth,
      back,
      floorGeo,
      bandGeo,
      insideGeo,
      rimGeo,
      lineGeo,
      plane,
      shadeMesh,
      dispose() {
        for (const x of [stone, floor, gold, band, goldInside, halo, embers, shade]) x.dispose()
        for (const x of [ringTex.map, ringTex.ormMap, ringTex.bumpMap, glow, oven, pool]) x.dispose()
        for (const x of [
          arch,
          bead,
          plinth,
          back,
          floorGeo,
          bandGeo,
          insideGeo,
          rimGeo,
          lineGeo,
          plane,
          flat,
        ])
          x.dispose()
        shadeMesh.dispose()
      },
    }
  }, [plaster])

  const sheaves = useMemo(
    () => wheat(high ? SHEAVES : SHEAVES.map((sh) => ({ ...sh, stalks: Math.round(sh.stalks * 0.6) }))),
    [high],
  )

  useEffect(
    () => () => {
      built.dispose()
      crust.dispose()
    },
    [built, crust],
  )
  useEffect(() => () => world.dispose(), [world])
  useEffect(() => () => sheaves.dispose(), [sheaves])

  // ---- framing --------------------------------------------------------------------------------------------
  const aspect = size.width / size.height
  const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov)
  // the plinth and its ring (about 4 units across) must fit a narrow screen
  const front = Math.max(11.5, 2.05 / (Math.tan(fov / 2) * aspect) + 0.5)
  const path = useMemo(() => PATH(front), [front])
  // on a narrow screen the floating pieces close in around the plinth
  const squeeze = clamp(aspect / 1.5, 0.56, 1)

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20)
    const st = s.current
    if (st.ready < 4) {
      st.ready++
      if (st.ready === 4) loader.done('stage')
    }
    const t = state.clock.elapsedTime
    st.p = damp(st.p, reduced ? 0 : stage.hero, 4, dt)
    const p = easeInOut(clamp(st.p))

    // camera along the path, swayed by the pointer (less as you go in)
    path.pos.getPoint(p, POS)
    path.look.getPoint(p, LOOK)
    st.px = damp(st.px, reduced ? 0 : pointer.nx, 2.2, dt)
    st.py = damp(st.py, reduced ? 0 : pointer.ny, 2.2, dt)
    const sway = 1 - p * 0.6
    POS.x += st.px * 0.42 * sway
    POS.y += st.py * 0.2 * sway
    camera.position.copy(POS)
    camera.lookAt(LOOK)
    camera.updateMatrixWorld()

    if (!reduced) {
      st.spin += dt * 0.2
      st.turn += dt * 0.09
    }
    if (ring.current) {
      ring.current.rotation.y = st.spin
      ring.current.parent!.position.y = RING_Y + (reduced ? 0 : Math.sin(t * 0.7) * 0.025)
    }
    if (hero.current) hero.current.rotation.y = -0.35 + Math.sin(st.turn) * 0.55

    floaters.current.forEach((g, i) => {
      if (!g) return
      const f = i < FLOATERS.length ? FLOATERS[i] : ECHOES[i - FLOATERS.length]
      const ph = i * 1.7
      g.position.set(
        f.at[0] * (i < FLOATERS.length ? squeeze : 1),
        f.at[1] + (reduced ? 0 : Math.sin(t * 0.55 + ph) * 0.07),
        f.at[2],
      )
      g.rotation.set(
        f.rot[0] + (reduced ? 0 : Math.sin(t * 0.4 + ph) * 0.06),
        f.rot[1] + (reduced ? 0 : t * 0.08 * (i % 2 ? 1 : -1)),
        f.rot[2],
      )
    })

    // the fire breathes
    if (fire.current) {
      st.fire = damp(st.fire, reduced ? 0 : Math.sin(t * 2.1) * 0.5 + Math.sin(t * 5.3 + 1) * 0.3, 6, dt)
      fire.current.intensity = 70 * (1 + st.fire * 0.12)
    }
  })

  const dust = high ? 300 : 140

  return (
    <>
      <color attach="background" args={['#0b0705']} />
      <fog attach="fog" args={['#0b0705', 13, 33]} />
      <StudioEnv intensity={0.95} />
      <ambientLight intensity={0.12} color="#ffdcb0" />
      {/* the showcase light on the croissant, from high above the viewer */}
      <spotLight
        position={[0, 7.8, 2.4]}
        target={spotTarget}
        angle={0.3}
        penumbra={0.85}
        decay={2}
        intensity={380}
        color="#fff0dc"
        castShadow={high}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-camera-near={3}
        shadow-camera-far={14}
      />
      <primitive object={spotTarget} />
      {/* soft front light on the architecture, warm rim from behind on the right */}
      <directionalLight position={[-3, 6, 9]} intensity={2.6} color="#fff4e6" />
      <directionalLight position={[5, 3, -5]} intensity={1.8} color="#f0a868" />
      {/* the oven: fire inside the mouth, and a low warm fill down the enfilade */}
      <pointLight ref={fire} position={[0, -0.1, BACK_Z + 0.9]} intensity={70} decay={2} color="#ff9a48" />
      <pointLight position={[0, 3.4, -6.5]} intensity={12} decay={2} color="#ffcf99" />

      {/* floor and shade */}
      <mesh geometry={world.floorGeo} material={world.floor} receiveShadow />
      <primitive object={world.shadeMesh} />

      {/* the arches */}
      {ARCH_Z.map((z) => (
        <group key={z} position-z={z}>
          <mesh geometry={world.arch} material={world.stone} receiveShadow />
          <mesh geometry={world.bead} material={world.gold} />
        </group>
      ))}
      {/* the oven's mouth at the end */}
      <mesh geometry={world.back} material={world.stone} />
      <mesh
        geometry={world.plane}
        material={world.embers}
        position={[0, 0.35, BACK_Z - 1.1]}
        scale={[2.7, 2.1, 1]}
      />
      <mesh
        geometry={world.plane}
        material={world.halo}
        position={[0, 0.3, BACK_Z + 0.08]}
        scale={[6, 5, 1]}
      />

      {/* the plinth, the croissant, the ring */}
      <mesh geometry={world.plinth} material={world.stone} receiveShadow castShadow />
      <mesh geometry={world.lineGeo} material={world.gold} position-y={-0.24} />
      <group ref={hero}>
        <primitive object={built.pieces[0]} />
      </group>
      <group position-y={RING_Y} rotation={RING_TILT}>
        <group ref={ring}>
          <mesh geometry={world.bandGeo} material={world.band} castShadow />
          <mesh geometry={world.insideGeo} material={world.goldInside} />
          <mesh geometry={world.rimGeo} material={world.gold} position-y={RING.height / 2} />
          <mesh geometry={world.rimGeo} material={world.gold} position-y={-RING.height / 2} />
        </group>
      </group>
      <group rotation-x={0.3}>
        <LightBeam opacity={0.05} />
      </group>

      {/* the collection in the air */}
      {FLOATERS.map((f, i) => (
        <group
          key={`f${i}`}
          ref={(g) => {
            floaters.current[i] = g
          }}
          scale={f.s}
        >
          <primitive object={built.pieces[i + 1]} />
        </group>
      ))}
      {ECHOES.map((e, i) => (
        <group
          key={`e${i}`}
          ref={(g) => {
            floaters.current[FLOATERS.length + i] = g
          }}
          scale={e.s}
        >
          <primitive object={echoes[i]} />
        </group>
      ))}

      <primitive object={sheaves.group} />

      <group position-z={-4.5}>
        <GoldDust count={dust} box={DUST_BOX} speed={() => 0.6 + s.current.p * 2} />
      </group>

      {high && (
        // multisampling must stay 0: Bloom + MSAA render targets output black on some GPUs (seen on Intel/D3D11)
        <EffectComposer multisampling={0}>
          <Bloom
            mipmapBlur
            intensity={0.65}
            luminanceThreshold={0.82}
            luminanceSmoothing={0.2}
            radius={0.7}
          />
          <Vignette offset={0.3} darkness={0.7} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <SMAA />
        </EffectComposer>
      )}
    </>
  )
}
