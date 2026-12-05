import { useEffect, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { Macaron } from '../models/Macaron'
import { StudioEnv } from '../env/StudioEnv'
import { GoldDust } from '../models/Atmosphere'
import { clamp, damp, smoothstep } from '../math'
import { stage, ui } from '@/lib/store'
import { macarons } from '@/content/data'

const N = macarons.length
const STACK = 0.56

/** Stacked tower (p=0) → open spiral fan (p=1). Each macaron leaves with a small stagger. */
function placement(i: number, p: number, out: { x: number; y: number; z: number; rx: number; ry: number }) {
  const k = smoothstep(i * 0.05, 0.6 + i * 0.05, p)
  const stackY = (i - (N - 1) / 2) * STACK
  const ang = i * ((Math.PI * 2) / N) * 1.08 + 0.4
  const rad = 1.55
  const fanY = (i - (N - 1) / 2) * 0.36
  out.x = Math.sin(ang) * rad * k
  out.z = Math.cos(ang) * rad * k
  out.y = stackY + (fanY - stackY) * k
  out.rx = 0.95 * k
  out.ry = ang * k
  return k
}

export default function TowerScene({
  touch,
  reduced,
  quality,
}: {
  touch: boolean
  reduced: boolean
  quality: 'high' | 'low'
}) {
  const { size } = useThree()
  const root = useRef<THREE.Group>(null)
  const items = useRef<(THREE.Group | null)[]>([])
  const s = useRef({ p: 0, spin: 0, scales: new Array(N).fill(1), pull: new Array(N).fill(0) })
  const clearHover = useRef(0)
  const tmp = useRef({ x: 0, y: 0, z: 0, rx: 0, ry: 0 })

  useEffect(
    () => () => {
      window.clearTimeout(clearHover.current)
      ui.set({ cursorLabel: null, hoveredMacaron: null })
    },
    [],
  )

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20)
    const st = s.current
    st.p = reduced ? 0.85 : damp(st.p, stage.tower, 5, dt)
    if (!reduced) st.spin += dt * (0.12 + Math.min(Math.abs(stage.velocity), 30) * 0.004)
    const { selectedMacaron: selected, hoveredMacaron: hovered } = ui.get()
    const fit = clamp(size.width / size.height / 1.1, 0.62, 1)
    if (root.current) {
      root.current.rotation.y = st.spin + st.p * 1.2
      root.current.scale.setScalar(0.82 * fit)
      root.current.position.y = reduced ? 0 : Math.sin(state.clock.elapsedTime * 0.6) * 0.04
    }
    for (let i = 0; i < N; i++) {
      const g = items.current[i]
      if (!g) continue
      const t = tmp.current
      placement(i, st.p, t)
      const isSel = selected === macarons[i].id
      st.pull[i] = damp(st.pull[i], isSel ? 1 : 0, 6, dt)
      const radial = Math.hypot(t.x, t.z) || 1
      g.position.set(t.x + (t.x / radial) * 0.55 * st.pull[i], t.y, t.z + (t.z / radial) * 0.55 * st.pull[i])
      g.rotation.set(t.rx, t.ry + st.pull[i] * state.clock.elapsedTime * 0.8, 0)
      const target = hovered === macarons[i].id ? 1.12 : isSel ? 1.08 : 1
      st.scales[i] = damp(st.scales[i], target, 8, dt)
      g.scale.setScalar(st.scales[i])
    }
  })

  // Hovering a macaron previews its tasting card. Clearing waits a beat, so moving from one macaron to the
  // next swaps the card instead of closing and reopening it.
  const over = (i: number) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    if (touch || e.pointerType === 'touch') return // a tap selects; no hover preview on touch
    window.clearTimeout(clearHover.current)
    ui.set({ cursorLabel: 'taste', hoveredMacaron: macarons[i].id })
  }
  const out = () => {
    if (touch) return
    ui.set({ cursorLabel: 'drag' })
    window.clearTimeout(clearHover.current)
    clearHover.current = window.setTimeout(() => ui.set({ hoveredMacaron: null }), 220)
  }
  const click = (i: number) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    const id = macarons[i].id
    ui.set({ selectedMacaron: ui.get().selectedMacaron === id ? null : id })
  }

  return (
    <>
      <StudioEnv intensity={0.9} />
      <ambientLight intensity={0.18} color="#ffdcb0" />
      <directionalLight position={[3, 5, 4]} intensity={1.6} color="#ffe6c4" />
      <directionalLight position={[-4, 1, -3]} intensity={1} color="#d48847" />
      <group ref={root}>
        {macarons.map((m, i) => (
          <Macaron
            key={m.id}
            ref={(el) => {
              items.current[i] = el
            }}
            shell={m.shell}
            filling={m.filling}
            onPointerOver={over(i)}
            onPointerOut={out}
            onClick={click(i)}
          />
        ))}
      </group>
      <ContactShadows
        position={[0, -2.6, 0]}
        opacity={0.45}
        scale={9}
        blur={2.6}
        far={4}
        color="#000000"
        frames={reduced ? 1 : Infinity}
      />
      <GoldDust count={quality === 'high' ? 420 : 160} box={[5, 3, 3]} speed={() => 0.6} />
      {!touch && (
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          rotateSpeed={0.55}
          minPolarAngle={Math.PI / 2 - 0.45}
          maxPolarAngle={Math.PI / 2 + 0.3}
        />
      )}
    </>
  )
}
