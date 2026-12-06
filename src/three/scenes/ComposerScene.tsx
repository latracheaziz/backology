import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import * as THREE from 'three'
import { buildFilling, LAYERING, type Filling } from '../models/fillings'
import { cutCroissant, cutFaceTexture } from '../models/scanCroissant'
import { crustMaterial, useScan } from '../models/useScan'
import { StudioEnv } from '../env/StudioEnv'
import { GoldDust } from '../models/Atmosphere'
import { damp } from '../math'
import { pointer } from '@/lib/store'
import { allFillings, type FillingId } from '@/content/site'

type Props = {
  /** Fillings in the order they were chosen (each one stacks on the ones before). Ignored in `demo`. */
  fillings?: readonly FillingId[]
  quality: 'high' | 'low'
  reduced: boolean
  /** Drag to turn the croissant (mouse only: on touch screens a drag must keep scrolling the page). */
  interactive?: boolean
  /** Home page teaser: fillings drop in on their own, then the croissant empties and starts again. */
  demo?: boolean
  /** Close the lid (the order is placed). */
  closed?: boolean
  /** Extra room around the croissant (1 = fill the canvas), e.g. when the canvas is clipped to an arch. */
  margin?: number
  /** Drawn over a light background: a softer, warm shadow. */
  onLight?: boolean
}

/** Height of the cut, as a share of the croissant's height. */
const CUT_AT = 0.42
/** The open lid: tilted back on its hinge, and lifted clear of the fillings. */
const OPEN = 0.52
const LIFT = 0.07
const FALL = 0.42
const POP = 0.34
const OUT = 0.26
const DROP_HEIGHT = 1.1
/** Seen as in a food photograph: from the front, a little above, so the fillings show. */
const VIEW = new THREE.Vector3(0, 0.66, 1).normalize()
const YAW = 0.34
const TARGET = new THREE.Vector3(0, 0.3, 0)
const FALLING = new THREE.Vector3(0.92, 1.1, 0.92)
const SQUASH = new THREE.Vector3()
/** Combinations the teaser cycles through. */
const DEMO: FillingId[][] = [
  ['turkey', 'cheddar', 'tomato'],
  ['pistachio', 'strawberry', 'chocolate'],
  ['salmon', 'mozzarella', 'corn'],
  ['qishta', 'caramel', 'praline'],
]

type Live = { id: FillingId; f: Filling; born: number; dying: number | null }

/**
 * The composer's live preview: the scanned croissant, sliced, its lid raised, each chosen filling dropping onto
 * the crumb with a small squash. Removing a filling shrinks it away; placing the order lowers the lid onto them.
 */
export default function ComposerScene({
  fillings = [],
  quality,
  reduced,
  interactive = false,
  demo = false,
  closed = false,
  margin = 1,
  onLight = false,
}: Props) {
  const { camera, size, invalidate, clock, gl } = useThree()
  const { source, maps } = useScan(quality)
  const root = useRef<THREE.Group>(null)
  const lid = useRef<THREE.Group>(null)
  const holder = useRef<THREE.Group>(null)
  const controls = useRef<OrbitControlsImpl>(null)
  const live = useRef<Live[]>([])
  /** The height each filling rests at in the stack. */
  const place = useRef(new Map<Filling, number>())
  const s = useRef({
    open: 0,
    stack: 0,
    sway: 0,
    tx: 0,
    demoSet: 0,
    demoStep: 0,
    demoAt: 1.2,
    demoClear: false,
  })

  const cut = useMemo(() => cutCroissant(source, CUT_AT), [source])

  // every filling built once and kept hidden: their shaders compile with the scene's before the canvas shows,
  // so picking one never stalls the page while its shader links
  const warm = useMemo(() => allFillings.map((f) => buildFilling(f.id, cut.face)), [cut])
  useEffect(() => () => warm.forEach((f) => f.dispose()), [warm])

  const mat = useMemo(() => {
    const crust = crustMaterial(maps)
    const crumbMap = cutFaceTexture(cut, quality === 'high' ? 2048 : 1024)
    const crumb = new THREE.MeshStandardMaterial({
      map: crumbMap,
      bumpMap: crumbMap,
      bumpScale: 1.4,
      roughness: 0.92,
    })
    return { crust, crumb, crumbMap }
  }, [maps, cut, quality])

  // product-photo colour: the neutral curve keeps the crust the colour it was photographed (ACES pushes it orange)
  useLayoutEffect(() => {
    const before = gl.toneMapping
    gl.toneMapping = THREE.NeutralToneMapping
    return () => {
      gl.toneMapping = before
    }
  }, [gl])

  useEffect(
    () => () => {
      cut.bottom.dispose()
      cut.bottomFace.dispose()
      cut.top.dispose()
      cut.topFace.dispose()
    },
    [cut],
  )
  useEffect(
    () => () => {
      mat.crust.dispose()
      mat.crumb.dispose()
      mat.crumbMap.dispose()
    },
    [mat],
  )

  // fit the croissant to the canvas from the photographer's angle
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    const aspect = size.width / size.height
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)
    const dist = Math.max(2.5 / (2 * tan * aspect), 1.55 / (2 * tan)) * margin
    cam.position.copy(TARGET).addScaledVector(VIEW, dist)
    cam.lookAt(TARGET)
    controls.current?.update()
    invalidate()
  }, [camera, size, invalidate, margin])

  /**
   * Where each filling sits: spreads on the bread, then the slices and the rest, a drizzle over everything; within
   * a kind, in the order chosen. Returns the height of the stack (or, given a filling, the height below it).
   */
  const stackHeight = (until?: Filling) => {
    const kept = live.current.filter((l) => l.dying === null).map((l) => l.f)
    if (until && !kept.includes(until)) kept.push(until)
    const order = kept
      .map((f, i) => ({ f, i }))
      .sort((a, b) => LAYERING[a.f.kind] - LAYERING[b.f.kind] || a.i - b.i)
    let base = 0
    for (const { f } of order) {
      if (f === until) return base
      place.current.set(f, base)
      base += f.height
    }
    return base
  }

  // reconcile the fillings shown with the ones wanted
  const sync = (list: readonly FillingId[], now: number) => {
    const g = holder.current
    if (!g) return
    for (const l of live.current) if (!list.includes(l.id) && l.dying === null) l.dying = now
    list.forEach((id) => {
      if (live.current.some((l) => l.id === id && l.dying === null)) return
      const spreads = live.current.filter((l) => l.dying === null && l.f.kind === 'spread').length
      const f = buildFilling(id, cut.face, spreads)
      // it comes in at its place in the stack (see below)
      f.group.position.y = stackHeight(f)
      g.add(f.group)
      live.current.push({ id, f, born: now, dying: null })
    })
    invalidate()
  }

  useEffect(() => {
    if (demo) return
    sync(fillings, clock.elapsedTime)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fillings.join(','), demo])

  useEffect(
    () => () => {
      live.current.forEach((l) => l.f.dispose())
      live.current = []
    },
    [],
  )

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20)
    const now = state.clock.elapsedTime
    const st = s.current

    // teaser: add one filling at a time, hold, empty, next combination
    if (demo) {
      st.demoAt -= dt
      if (st.demoAt <= 0) {
        const set = DEMO[st.demoSet % DEMO.length]
        if (st.demoClear) {
          st.demoClear = false
          st.demoStep = 0
          st.demoSet++
          sync([], now)
          st.demoAt = 1
        } else if (st.demoStep < set.length) {
          st.demoStep++
          sync(set.slice(0, st.demoStep), now)
          st.demoAt = st.demoStep < set.length ? 0.9 : 2.6
          if (st.demoStep === set.length) st.demoClear = true
        }
      }
    }

    // the lid: raised and tilted back while composing, resting on the fillings once the order is placed
    const total = stackHeight()
    const openTarget = closed ? 0 : 1
    const stackTarget = total ? total + 0.006 : 0
    st.open = reduced ? openTarget : damp(st.open, openTarget, 2.6, dt)
    st.stack = reduced ? stackTarget : damp(st.stack, stackTarget, 3, dt)
    if (lid.current) {
      lid.current.rotation.x = -OPEN * st.open
      lid.current.position.y = cut.hinge.y + st.stack + LIFT * st.open
    }

    // the croissant turns gently on its plate and leans toward the pointer (or the phone's tilt)
    if (!reduced) st.sway += dt
    st.tx = damp(st.tx, reduced ? 0 : pointer.nx * 0.18, 2.5, dt)
    if (root.current) root.current.rotation.y = YAW + Math.sin(st.sway * 0.4) * 0.16 + st.tx

    // fillings: fall, squash, settle; or shrink away
    let moving = false
    for (let i = live.current.length - 1; i >= 0; i--) {
      const l = live.current[i]
      if (l.dying !== null) {
        const k = reduced ? 1 : Math.min(1, (now - l.dying) / OUT)
        for (const p of l.f.pieces) p.object.scale.copy(p.rest.scale).multiplyScalar(Math.max(0.001, 1 - k))
        if (k >= 1) {
          l.f.group.removeFromParent()
          l.f.dispose()
          place.current.delete(l.f)
          live.current.splice(i, 1)
        } else moving = true
        continue
      }
      // a filling chosen later can go below it (a spread goes on the bread): it rises to make room
      const g = l.f.group
      const y = place.current.get(l.f) ?? 0
      if (Math.abs(g.position.y - y) > 1e-4) {
        g.position.y = reduced ? y : damp(g.position.y, y, 7, dt)
        moving = true
      }
      for (const p of l.f.pieces) {
        const t = reduced ? 10 : now - l.born - p.delay
        const o = p.object
        if (t < 0) {
          o.visible = false
          moving = true
          continue
        }
        o.visible = true
        o.position.copy(p.rest.position)
        if (t < FALL) {
          const k = t / FALL
          o.position.y += DROP_HEIGHT * (1 - k * k)
          o.scale.copy(p.rest.scale).multiply(FALLING)
          moving = true
        } else if (t < FALL + POP) {
          const k = (t - FALL) / POP
          const squash = Math.sin(k * Math.PI) * (1 - k) * 0.9
          o.scale
            .copy(p.rest.scale)
            .multiply(SQUASH.set(1 + squash * 0.35, 1 - squash * 0.5, 1 + squash * 0.35))
          moving = true
        } else o.scale.copy(p.rest.scale)
      }
    }
    if (reduced && moving) invalidate()
  })

  const shadows = quality === 'high'
  return (
    <>
      <StudioEnv intensity={0.75} />
      <ambientLight intensity={0.16} color="#ffe2c0" />
      {/* key: high, front right, warm; it casts the lid's shadow onto the fillings */}
      <directionalLight
        position={[2.2, 4.6, 3]}
        intensity={2}
        color="#fff1de"
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-1.6}
        shadow-camera-right={1.6}
        shadow-camera-top={1.6}
        shadow-camera-bottom={-1.6}
        shadow-camera-near={1}
        shadow-camera-far={12}
      />
      {/* rim: low behind, for the glow along the crust */}
      <directionalLight position={[-3.5, 1.6, -3.2]} intensity={1.2} color="#f0a868" />
      {/* soft fill from the viewer's side, into the open sandwich */}
      <directionalLight position={[0, 0.8, 5]} intensity={0.55} color="#fff0dc" />
      <group ref={root} rotation-y={YAW}>
        <mesh geometry={cut.bottom} material={mat.crust} castShadow receiveShadow />
        <mesh geometry={cut.bottomFace} material={mat.crumb} receiveShadow />
        <group ref={holder} />
        <group visible={false}>
          {warm.map((f) => (
            <primitive key={f.group.name} object={f.group} />
          ))}
        </group>
        {/* the lid turns about the back edge of the cut: the pivot sits on the hinge, the half is offset back */}
        <group ref={lid} position={cut.hinge}>
          <group position={[-cut.hinge.x, -cut.hinge.y, -cut.hinge.z]}>
            <mesh geometry={cut.top} material={mat.crust} castShadow receiveShadow />
            <mesh geometry={cut.topFace} material={mat.crumb} />
          </group>
        </group>
      </group>
      <ContactShadows
        position={[0, -0.002, 0]}
        opacity={onLight ? 0.38 : 0.6}
        scale={5}
        blur={onLight ? 2.6 : 2}
        far={1.2}
        color={onLight ? '#6b3c17' : '#000000'}
        frames={reduced || quality === 'low' ? 1 : Infinity}
      />
      {!reduced && !demo && (
        <GoldDust count={quality === 'high' ? 200 : 70} box={[4, 2.4, 2.4]} speed={() => 0.5} />
      )}
      {interactive && (
        <OrbitControls
          ref={controls}
          target={TARGET}
          enableZoom={false}
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          rotateSpeed={0.5}
          minPolarAngle={0.7}
          maxPolarAngle={1.45}
          minAzimuthAngle={-1}
          maxAzimuthAngle={1}
        />
      )}
    </>
  )
}
