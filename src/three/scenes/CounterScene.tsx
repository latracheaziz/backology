import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { buildPieces } from '../models/scanProducts'
import { crustMaterial, useScan } from '../models/useScan'
import { StudioEnv } from '../env/StudioEnv'
import { GoldDust } from '../models/Atmosphere'
import { damp } from '../math'
import { pointer, stage, ui } from '@/lib/store'
import { counter } from '@/content/data'

const N = counter.length
const STEP = (Math.PI * 2) / N
/** Pieces are built at true size (1 unit = 10 cm); this sets them on the plate. */
const PIECE_SCALE = 0.72
/** Where they stand on the plate, and the plate's own size. */
const RING = 1.6
const PLATE = 2.3

/** Plate angle that brings piece `i` to the front. */
const angleFor = (i: number) => -i * STEP

/** A wide glazed stoneware platter: flat in the middle, a rim that curls up to a rounded lip, a foot ring below. */
function plateGeometry() {
  const profile: [number, number][] = [
    [0, 0],
    [1.86, 0],
    [2.0, 0.012],
    [2.11, 0.04],
    [2.19, 0.085],
    [2.245, 0.13],
    [2.27, 0.152],
    [2.29, 0.16],
    [2.305, 0.155],
    [2.312, 0.14],
    [2.3, 0.1],
    [2.24, 0.04],
    [2.12, -0.02],
    [1.92, -0.05],
    [1.72, -0.058],
    [1.69, -0.085],
    [1.62, -0.09],
    [1.57, -0.07],
    [0, -0.07],
  ]
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r * (PLATE / 2.3), y)),
    160,
  )
  return g
}

/** A soft dark pool under the plate. */
function poolTexture() {
  const s = 256
  const c = document.createElement('canvas')
  c.width = c.height = s
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, 'rgba(0,0,0,0.85)')
  g.addColorStop(0.62, 'rgba(0,0,0,0.6)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
  return new THREE.CanvasTexture(c)
}

/**
 * The viennoiserie counter: the whole collection on a turning platter, every piece built from a photographed
 * croissant. Scrolling turns the plate from one piece to the next (`stage.counter`), a drag (mouse) orbits the
 * view and a click brings a piece forward.
 */
export default function CounterScene({
  quality,
  reduced,
  interactive,
  rtl,
  onPick,
}: {
  quality: 'high' | 'low'
  rtl: boolean
  reduced: boolean
  interactive: boolean
  onPick: (i: number) => void
}) {
  const { invalidate, size, gl } = useThree()
  // wide screens: the plate moves aside for the card on the right (on the left in Arabic)
  const aspect = size.width / size.height
  const shift = aspect > 1.2 ? -0.62 : 0
  // tall screens: a smaller plate, raised into the space between the title and the card below
  const fit = Math.min(1, Math.max(0.45, aspect / 0.95))
  const raise = (1 - fit) * 0.75
  const plate = useRef<THREE.Group>(null)
  const s = useRef({ angle: 0, lean: 0 })

  // product-photo colour: the neutral curve keeps the crust the colour it was photographed (ACES pushes it orange)
  useLayoutEffect(() => {
    const before = gl.toneMapping
    gl.toneMapping = THREE.NeutralToneMapping
    return () => {
      gl.toneMapping = before
    }
  }, [gl])

  const { source, maps } = useScan(quality)
  const crust = useMemo(() => crustMaterial(maps), [maps])
  const built = useMemo(() => buildPieces(source, crust, counter), [source, crust])
  const plateGeo = useMemo(plateGeometry, [])
  const pool = useMemo(poolTexture, [])
  useEffect(
    () => () => {
      built.dispose()
      crust.dispose()
      plateGeo.dispose()
      pool.dispose()
    },
    [built, crust, plateGeo, pool],
  )

  // a static frame (reduced motion) still has to follow the chosen piece
  useEffect(() => ui.subscribe(invalidate), [invalidate])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20)
    const st = s.current
    // reduced motion: no pinned scroll, the plate turns to the piece picked in the list
    const target = reduced ? angleFor(ui.get().counterPiece) : -stage.counter * (N - 1) * STEP
    st.angle = reduced ? target : damp(st.angle, target, 4, dt)
    st.lean = damp(st.lean, reduced ? 0 : pointer.nx * 0.12, 2, dt)
    if (plate.current) plate.current.rotation.y = st.angle + st.lean
  })

  const click = (i: number) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    onPick(i)
  }
  const over = (e: ThreeEvent<PointerEvent>) => {
    if (e.pointerType === 'mouse') ui.set({ cursorLabel: 'view' })
  }
  const out = () => ui.set({ cursorLabel: interactive ? 'drag' : null })

  return (
    <>
      <StudioEnv intensity={0.8} />
      <ambientLight intensity={0.12} color="#ffe6c8" />
      {/* key: high, front left, a warm white (each piece carries its own baked contact shadow) */}
      <directionalLight position={[-2.4, 5, 3.4]} intensity={2.3} color="#fff1de" />
      {/* rim: low behind, for the glow along the crust */}
      <directionalLight position={[3.5, 1.4, -3.5]} intensity={1.4} color="#f0a868" />
      {/* soft fill from the viewer's side */}
      <directionalLight position={[1.5, 1, 5]} intensity={0.45} color="#fff3e4" />
      <group position={[shift * (rtl ? -1 : 1), raise, 0]} scale={0.86 * fit}>
        <mesh rotation-x={-Math.PI / 2} position-y={-0.1} scale={PLATE * 2.9}>
          <planeGeometry />
          <meshBasicMaterial map={pool} transparent depthWrite={false} opacity={0.75} />
        </mesh>
        <group ref={plate}>
          <mesh geometry={plateGeo}>
            <meshStandardMaterial color="#1a1310" roughness={0.24} side={THREE.DoubleSide} />
          </mesh>
          {/* a fine gold line on the lip */}
          <mesh position-y={0.161} rotation-x={Math.PI / 2}>
            <torusGeometry args={[PLATE * (2.292 / 2.3), 0.006, 6, 200]} />
            <meshStandardMaterial color="#d2ae6e" metalness={1} roughness={0.28} />
          </mesh>
          {counter.map((id, i) => {
            const a = i * STEP
            return (
              <group
                key={id}
                position={[Math.sin(a) * RING, 0, Math.cos(a) * RING]}
                // the long side faces out, so the piece in front shows itself to the camera
                rotation-y={a + 0.22}
                scale={PIECE_SCALE}
                onClick={click(i)}
                onPointerOver={over}
                onPointerOut={out}
              >
                <primitive object={built.pieces[i]} />
              </group>
            )
          })}
        </group>
      </group>
      {!reduced && <GoldDust count={quality === 'high' ? 260 : 100} box={[5, 2.6, 3]} speed={() => 0.5} />}
      {interactive && (
        <OrbitControls
          target={[0, 0.15, 0]}
          enableZoom={false}
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          rotateSpeed={0.5}
          minPolarAngle={0.7}
          maxPolarAngle={1.4}
          minAzimuthAngle={-0.7}
          maxAzimuthAngle={0.7}
        />
      )}
    </>
  )
}
