import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Bloom, DepthOfField, EffectComposer, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode, type DepthOfFieldEffect } from 'postprocessing'
import * as THREE from 'three'
import { Croissant, type CroissantPart } from '../models/Croissant'
import { anchorAt } from '../models/croissantShape'
import { GlowPool, GoldDust, LightBeam } from '../models/Atmosphere'
import { StudioEnv } from '../env/StudioEnv'
import { anatomyState, LABEL_COUNT } from '../choreo'
import { clamp, damp, easeInOut, lerp, smoothstep } from '../math'
import { pointer, stage, useStore } from '@/lib/store'
import { loader } from '@/lib/loader'
import { debugParams } from '@/dev/params'

type Props = { quality: 'high' | 'low'; rtl: boolean; reduced: boolean }

type Shot = { r: number; elev: number; az: number; sx: number; sy: number }
const mixShot = (a: Shot, b: Shot, t: number): Shot => ({
  r: lerp(a.r, b.r, t),
  elev: lerp(a.elev, b.elev, t),
  az: lerp(a.az, b.az, t),
  sx: lerp(a.sx, b.sx, t),
  sy: lerp(a.sy, b.sy, t),
})

/** Distance at which an object of size (w,h) fills fractions (fw,fh) of the frame. */
function fit(w: number, h: number, fw: number, fh: number, aspect: number, fov: number) {
  const tan = Math.tan(fov / 2)
  return Math.max(w / fw / 2 / (tan * aspect), h / fh / 2 / tan)
}

/** Hero depth-of-field strength (bokeh radius in px at half resolution). */
const BOKEH = 2.4

/** The croissant's size on the stage (its model is about 2 units wide). */
const SCALE = 1.45
/** Vertical middle of the croissant, local units. */
const MID_Y = 0.1

/**
 * Label anchors, top → bottom (same order as `layers` in data.ts): a point on the part each label names, and
 * the part whose lift it follows. They sit on the flank that faces the label column once the croissant settles
 * (the right in English, the left in Arabic, where the whole view is mirrored).
 */
type Anchor = { at: THREE.Vector3; part: 'crust' | 'lamination' | 'butter' | null }
const anchors = (rtl: boolean): Anchor[] => {
  const u = (x: number) => (rtl ? x : 1 - x)
  return [
    { at: anchorAt(u(0.66), Math.PI * 0.42, 1), part: 'crust' },
    { at: anchorAt(u(0.7), 0.3, 0.86), part: 'lamination' },
    { at: anchorAt(u(0.64), Math.PI * 0.42, 0.58), part: 'butter' },
    { at: anchorAt(u(0.6), 0, 0.55), part: null },
    { at: anchorAt(u(0.72), Math.PI * 1.7, 1), part: null },
  ]
}
const LIFTED: CroissantPart[] = ['butter', 'lamination', 'crust']

const RIGHT = new THREE.Vector3()
const UP = new THREE.Vector3()
const TARGET = new THREE.Vector3()
const TMP = new THREE.Vector3()

/**
 * Hero + Anatomy director. Reads `stage.hero` and `stage.anatomy` (scroll progress) and drives the camera,
 * the specimen's rotation / tilt, the explosion, the cursor spotlight and the label anchors.
 */
export default function StageScene({ quality, rtl, reduced }: Props) {
  const { camera, size } = useThree()
  const tilt = useRef<THREE.Group>(null)
  const center = useRef<THREE.Group>(null)
  const cake = useRef<THREE.Group>(null)
  const scaled = useRef<THREE.Group>(null)
  const parts = useRef<Partial<Record<CroissantPart, THREE.Group | null>>>({})
  const spot = useRef<THREE.SpotLight>(null)
  const spotTarget = useMemo(() => new THREE.Object3D(), [])
  const dof = useRef<DepthOfFieldEffect>(null)
  const s = useRef({ h: 0, a: 0, rot: 0.6, tx: 0, tz: 0, speed: 1, ready: 0 })
  const ANCHOR_SET = useMemo(() => anchors(rtl), [rtl])

  // Report "stage ready" to the preloader once a few frames have rendered. The canvas only starts its frame
  // loop after compiling every shader in parallel (CanvasHost), so those frames no longer stall on compilation.
  useEffect(() => {
    loader.progress('stage', 0.7)
  }, [])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20)
    const st = s.current
    if (st.ready < 4) {
      st.ready++
      if (st.ready === 4) loader.done('stage')
    }
    st.h = damp(st.h, reduced ? 0 : stage.hero, 5, dt)
    st.a = damp(st.a, reduced ? 0 : stage.anatomy, 5, dt)
    const h = st.h
    const a = st.a

    // --- explosion ---------------------------------------------------------
    const ana = anatomyState(a)
    for (const id of LIFTED) {
      const g = parts.current[id]
      if (g) g.position.y = ana.offset[id as keyof typeof ana.offset]
    }
    if (center.current) center.current.position.y = -(MID_Y + ana.total / 2) * SCALE
    // the croissant is about 12 cm across: one local unit ≈ 60 mm
    stage.gapMm = Math.round(ana.total * 60)

    // --- rotation: free spin in the hero, settles to a 3/4 view of the open side in the anatomy ----------
    const settle = smoothstep(0.0, 0.14, a)
    if (!reduced) st.rot += dt * 0.17 * (1 - settle)
    if (settle > 0) {
      const target = Math.PI + 0.35 * (rtl ? -1 : 1)
      const nearest = target + Math.PI * 2 * Math.round((st.rot - target) / (Math.PI * 2))
      st.rot = damp(st.rot, nearest, 3 * settle, dt)
    }
    if (cake.current) cake.current.rotation.y = st.rot

    // --- tilt toward the pointer ------------------------------------------
    const tiltAmt = reduced ? 0 : 1 - settle * 0.75
    st.tx = damp(st.tx, -pointer.ny * 0.13 * tiltAmt, 2.5, dt)
    st.tz = damp(st.tz, -pointer.nx * 0.09 * tiltAmt, 2.5, dt)
    if (tilt.current) {
      tilt.current.rotation.x = st.tx
      tilt.current.rotation.z = st.tz
      tilt.current.position.y = reduced ? 0 : Math.sin(state.clock.elapsedTime * 0.8) * 0.035 * (1 - settle)
    }

    // --- camera --------------------------------------------------------------
    const aspect = size.width / size.height
    const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov)
    const mobile = aspect < 0.9
    const dir = rtl ? -1 : 1
    const hero: Shot = mobile
      ? { r: fit(3, 1.5, 0.9, 0.4, aspect, fov), elev: 0.46, az: 0, sx: 0, sy: 0.3 }
      : { r: fit(3, 1.5, 0.44, 0.44, aspect, fov), elev: 0.46, az: 0, sx: 0.36 * dir, sy: 0.17 }
    const dive: Shot = mobile
      ? { r: hero.r * 0.74, elev: 0.2, az: -0.55 * dir, sx: 0, sy: 0.22 }
      : { r: hero.r * 0.76, elev: 0.2, az: -0.55 * dir, sx: 0.14 * dir, sy: 0 }
    const anat: Shot = mobile
      ? { r: fit(3, 3, 0.7, 0.44, aspect, fov), elev: 0.2, az: -0.3 * dir, sx: -0.12 * dir, sy: -0.02 }
      : { r: fit(3, 3, 0.36, 0.72, aspect, fov), elev: 0.2, az: -0.3 * dir, sx: -0.08 * dir, sy: -0.02 }
    const shot = mixShot(mixShot(hero, dive, easeInOut(h)), anat, easeInOut(smoothstep(0, 0.22, a)))

    const cosE = Math.cos(shot.elev)
    TMP.set(Math.sin(shot.az) * cosE, Math.sin(shot.elev), Math.cos(shot.az) * cosE).multiplyScalar(shot.r)
    RIGHT.set(Math.cos(shot.az), 0, -Math.sin(shot.az))
    UP.set(0, 1, 0)
    const tan = Math.tan(fov / 2)
    const halfH = tan * shot.r
    const halfW = halfH * aspect
    TARGET.set(0, 0, 0)
      .addScaledVector(RIGHT, -shot.sx * halfW)
      .addScaledVector(UP, -shot.sy * halfH)
    camera.position.copy(TARGET).add(TMP)
    camera.lookAt(TARGET)
    camera.updateMatrixWorld()

    // --- cursor spotlight ------------------------------------------------------
    const spotOn = (1 - settle) * (pointer.active ? 1 : 0.4)
    spotTarget.position.set(
      damp(spotTarget.position.x, pointer.nx * 1.6, 3, dt),
      damp(spotTarget.position.y, 0.3 + pointer.ny * 0.5, 3, dt),
      damp(spotTarget.position.z, -pointer.ny * 0.6, 3, dt),
    )
    spotTarget.updateMatrixWorld()
    if (spot.current) spot.current.intensity = damp(spot.current.intensity, 55 * spotOn, 4, dt)

    // --- dust speed ---------------------------------------------------------------
    const vel = Math.min(Math.abs(stage.velocity), 40)
    st.speed = damp(st.speed, 1 + h * 3 + vel * 0.12, 3, dt)

    // --- depth of field: focus locked on the cake, gentle in the hero, gone once the anatomy needs sharp layers
    if (dof.current) {
      dof.current.bokehScale = damp(dof.current.bokehScale, BOKEH * (1 - settle), 4, dt)
    }

    // --- label anchors (screen space) ----------------------------------------------
    for (let i = 0; i < LABEL_COUNT; i++) {
      const { at, part } = ANCHOR_SET[i]
      const p = TARGET.copy(at)
      if (part) p.y += ana.offset[part]
      if (scaled.current) scaled.current.localToWorld(p)
      p.project(camera)
      const anchor = stage.anchors[i]
      anchor.x = (p.x * 0.5 + 0.5) * size.width
      anchor.y = (-p.y * 0.5 + 0.5) * size.height
      anchor.vis = ana.vis[i]
    }
  })

  const dustCount = quality === 'high' ? 650 : 240
  const debug = useStore(debugParams, (d) => d)

  return (
    <>
      <StudioEnv intensity={debug.envIntensity} />
      <ambientLight intensity={0.12} color="#ffdcb0" />
      <directionalLight position={[3, 6, 4]} intensity={1.4} color="#ffe6c4" />
      <directionalLight position={[-5, 2, -4]} intensity={1.1} color="#d48847" />
      <spotLight
        ref={spot}
        position={[0, 6, 3.5]}
        angle={0.32}
        penumbra={1}
        decay={1.4}
        intensity={0}
        color="#ffd9a3"
        target={spotTarget}
      />
      <primitive object={spotTarget} />

      <group ref={tilt}>
        <group ref={center}>
          <GlowPool />
          <group ref={cake}>
            <group ref={scaled} scale={SCALE}>
              <Croissant parts={parts} quality={quality} />
            </group>
          </group>
        </group>
      </group>

      <LightBeam />
      <GoldDust count={dustCount} speed={() => clamp(s.current.speed, 0, 8)} />

      {quality === 'high' && (
        // multisampling must stay 0: Bloom + MSAA render targets output black on some GPUs (seen on Intel/D3D11).
        // SMAA smooths the edges instead.
        <EffectComposer multisampling={0}>
          <DepthOfField
            ref={dof}
            target={[0, 0, 0]}
            worldFocusRange={2.4}
            bokehScale={BOKEH}
            resolutionScale={0.5}
          />
          <Bloom
            mipmapBlur
            intensity={debug.bloom}
            luminanceThreshold={0.9}
            luminanceSmoothing={0.25}
            radius={0.7}
          />
          <Vignette offset={0.28} darkness={0.72} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <SMAA />
        </EffectComposer>
      )}
    </>
  )
}
