import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { ContactShadows, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { StudioEnv } from '../env/StudioEnv'
import { bonbonTextures, lidTextures } from '../models/bonbonTextures'
import { damp, lerp, smoothstep } from '../math'
import { pointer, stage, ui } from '@/lib/store'
import { socialIds, type SocialId } from '@/content/social'
import { site } from '@/content/site'

/*
 * The contact page's box of bonbons: eight painted chocolates in gold paper cups, one per social network.
 * Scrolling turns the closed box toward the viewer, lifts the lid off, then the bonbons rise from their cups
 * one after another. Hovering a bonbon brings it up to face the viewer; a click opens the network.
 */

const PITCH = 0.92
const WALL = 0.07
const HW = 0.36
const R = 0.33
const FLOOR = 0.04

/** A domed bonbon: flat foot, rounded shoulder, low crown. UVs project from above (see bonbonTextures). */
function domeGeometry(segments: number) {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0), new THREE.Vector2(R * 0.96, 0)]
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * (Math.PI / 2)
    pts.push(
      new THREE.Vector2(R * Math.pow(Math.cos(a), 0.62), 0.012 + R * 0.74 * Math.pow(Math.sin(a), 0.85)),
    )
  }
  const g = new THREE.LatheGeometry(pts, segments)
  const p = g.getAttribute('position')
  const uv = g.getAttribute('uv')
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (2 * R), 0.5 - p.getZ(i) / (2 * R))
  return g
}

/** A pleated paper cup (caissette): a flared, open lathe whose rim zigzags. */
function cupGeometry(segments: number) {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(R * 0.9, 0),
    new THREE.Vector2(R * 0.97, 0.03),
    new THREE.Vector2(R * 1.16, 0.15),
  ]
  const g = new THREE.LatheGeometry(pts, segments)
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const z = p.getZ(i)
    const rad = Math.hypot(x, z)
    if (rad < 0.01) continue
    const k = 1 + 0.045 * Math.cos(Math.atan2(z, x) * 36) * Math.min(1, p.getY(i) / 0.05)
    p.setXYZ(i, x * k, p.getY(i), z * k)
  }
  g.computeVertexNormals()
  return g
}

/**
 * The tray: four by two on a wide canvas, two by four on a tall one (a phone), where a wide tray would leave
 * the bonbons tiny. `turn` is the closed box's quarter-turn away from the viewer; `y` lifts the tall tray
 * clear of the card shown under it.
 */
function trayOf(cols: number) {
  const rows = socialIds.length / cols
  return {
    W: cols * PITCH + 0.34,
    D: rows * PITCH + 0.34,
    turn: cols === 4 ? -0.62 : -0.36,
    y: cols === 4 ? -0.15 : 0.08,
    slot: (i: number) => ({
      x: ((i % cols) - (cols - 1) / 2) * PITCH,
      z: (Math.floor(i / cols) - (rows - 1) / 2) * PITCH,
    }),
  }
}

export default function BonbonBoxScene({
  touch,
  reduced,
  quality,
}: {
  touch: boolean
  reduced: boolean
  quality: 'high' | 'low'
}) {
  const { camera, size } = useThree()
  const root = useRef<THREE.Group>(null)
  const lid = useRef<THREE.Group>(null)
  const items = useRef<(THREE.Group | null)[]>([])
  const st = useRef({ p: 0, focus: new Array(socialIds.length).fill(0) })
  const cols = size.width / size.height < 0.75 ? 2 : 4
  const tray = useMemo(() => trayOf(cols), [cols])
  const { W, D, slot } = tray

  const dome = useMemo(() => domeGeometry(quality === 'high' ? 96 : 56), [quality])
  const cup = useMemo(() => cupGeometry(quality === 'high' ? 144 : 96), [quality])
  const bonbons = useMemo(
    () =>
      socialIds.map((id) => {
        const t = bonbonTextures(id)
        return new THREE.MeshPhysicalMaterial({
          map: t.map,
          roughnessMap: t.surface,
          metalnessMap: t.surface,
          roughness: 1,
          metalness: 1,
          clearcoat: 1,
          clearcoatRoughness: 0.07,
        })
      }),
    [],
  )
  const lidTop = useMemo(() => {
    const t = lidTextures((tray.W - 0.12) / (tray.D - 0.12))
    return new THREE.MeshStandardMaterial({
      map: t.map,
      roughnessMap: t.surface,
      metalnessMap: t.surface,
      roughness: 1,
      metalness: 1,
    })
  }, [tray])
  const gold = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#c9a46a',
        metalness: 0.9,
        roughness: 0.38,
        side: THREE.DoubleSide,
      }),
    [],
  )
  useEffect(() => () => dome.dispose(), [dome])
  useEffect(() => () => cup.dispose(), [cup])
  useEffect(() => () => gold.dispose(), [gold])
  useEffect(
    () => () => {
      for (const mat of [...bonbons, lidTop]) {
        mat.map?.dispose()
        mat.roughnessMap?.dispose()
        mat.dispose()
      }
    },
    [bonbons, lidTop],
  )
  useEffect(() => () => ui.set({ hoveredSocial: null, selectedSocial: null, cursorLabel: null }), [])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20)
    const s = st.current
    s.p = reduced ? 1 : damp(s.p, stage.contact, 4, dt)
    const p = s.p
    const t = state.clock.elapsedTime
    const open = smoothstep(0.1, 0.42, p)

    // keep the whole box in frame whatever the canvas shape, as turned (it grows a little as it faces you)
    const cam = camera as THREE.PerspectiveCamera
    const vh = 2 * cam.position.length() * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))
    const vw = vh * (size.width / size.height)
    const turn = lerp(tray.turn, 0, smoothstep(0, 0.5, p))
    const span = W * Math.cos(turn) + D * Math.abs(Math.sin(turn))
    const fit = Math.min(1.08, (vw * 0.88) / span, (vh * 0.74) / (D * 0.72 + 0.7))
    if (root.current) {
      root.current.scale.setScalar(fit)
      root.current.rotation.y = turn + pointer.nx * 0.12
      root.current.rotation.x = lerp(-0.12, 0.16, smoothstep(0.2, 0.7, p)) - pointer.ny * 0.05
      root.current.position.y = (reduced ? 0 : Math.sin(t * 0.6) * 0.03) + tray.y
    }
    if (lid.current) {
      lid.current.position.set(0, open * 2.4, -open * 1.2)
      lid.current.rotation.x = -open * 0.6
      lid.current.visible = open < 0.995
    }

    const { hoveredSocial: hov, selectedSocial: sel } = ui.get()
    socialIds.forEach((id, i) => {
      const g = items.current[i]
      if (!g) return
      const rise = reduced ? 1 : smoothstep(0.4 + i * 0.045, 0.6 + i * 0.045, p)
      // a bonbon can only come up once the lid is off
      s.focus[i] = damp(s.focus[i], (hov === id || sel === id) && open > 0.9 ? 1 : 0, 7, dt)
      const f = s.focus[i]
      const { x, z } = slot(i)
      g.position.set(x, FLOOR + 0.012 + rise * 0.1 + f * 0.42, z + f * 0.12)
      // tilt the crown toward the viewer: the mark reads straight on when focused
      g.rotation.set(rise * 0.2 + f * 0.62, 0, f * Math.sin(t * 2.2 + i) * 0.05)
      g.scale.setScalar(1 + f * 0.14)
    })
  })

  const closed = () => st.current.p < 0.4
  const over = (id: SocialId) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    if (touch || e.pointerType === 'touch' || closed()) return
    ui.set({ hoveredSocial: id, cursorLabel: site.social[id] ? 'follow' : null })
  }
  const out = () => {
    if (touch) return
    ui.set({ hoveredSocial: null, cursorLabel: null })
  }
  const click = (id: SocialId) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (closed()) return
    const url = site.social[id]
    // a mouse click goes straight to the network; a tap shows its card first (with the link)
    if (url && !touch && (e.nativeEvent as PointerEvent).pointerType !== 'touch') {
      window.open(url, '_blank', 'noopener,noreferrer')
      return
    }
    ui.set({ selectedSocial: ui.get().selectedSocial === id ? null : id })
  }

  const inner = { w: W - WALL * 2, d: D - WALL * 2 }
  return (
    <>
      <StudioEnv intensity={0.85} />
      <ambientLight intensity={0.16} color="#ffdcb0" />
      <directionalLight position={[2.5, 5, 3.5]} intensity={1.5} color="#ffe6c4" />
      <directionalLight position={[-4, 2, -3]} intensity={0.9} color="#d48847" />

      <group ref={root}>
        {/* the box: lacquered card, a velvet liner, gold filet on the rim */}
        <RoundedBox args={[W, 0.08, D]} radius={0.035} smoothness={3} position={[0, -0.04, 0]}>
          <meshStandardMaterial color="#1f140e" roughness={0.6} />
        </RoundedBox>
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.002, 0]}>
          <planeGeometry args={[inner.w, inner.d]} />
          <meshStandardMaterial color="#2c1a11" roughness={0.95} />
        </mesh>
        {[
          { p: [0, HW / 2, -D / 2 + WALL / 2], a: [W, HW, WALL] },
          { p: [0, HW / 2, D / 2 - WALL / 2], a: [W, HW, WALL] },
          { p: [-W / 2 + WALL / 2, HW / 2, 0], a: [WALL, HW, D] },
          { p: [W / 2 - WALL / 2, HW / 2, 0], a: [WALL, HW, D] },
        ].map((w, i) => (
          <group key={i}>
            <RoundedBox
              args={w.a as [number, number, number]}
              radius={0.02}
              smoothness={2}
              position={w.p as [number, number, number]}
            >
              <meshStandardMaterial color="#1f140e" roughness={0.55} />
            </RoundedBox>
            <mesh position={[w.p[0], HW + 0.004, w.p[2]]} material={gold}>
              <boxGeometry args={[w.a[0] + 0.004, 0.008, w.a[2] + 0.004]} />
            </mesh>
          </group>
        ))}

        {socialIds.map((id, i) => {
          const { x, z } = slot(i)
          return (
            <group key={id}>
              <mesh geometry={cup} material={gold} position={[x, FLOOR - 0.03, z]} />
              <group
                ref={(el) => {
                  items.current[i] = el
                }}
              >
                <mesh
                  geometry={dome}
                  material={bonbons[i]}
                  onPointerOver={over(id)}
                  onPointerOut={out}
                  onClick={click(id)}
                />
              </group>
            </group>
          )
        })}

        {/* the lid, tied with a satin ribbon */}
        <group ref={lid}>
          <RoundedBox
            args={[W + 0.05, 0.3, D + 0.05]}
            radius={0.04}
            smoothness={3}
            position={[0, HW + 0.03, 0]}
          >
            <meshStandardMaterial color="#17100c" roughness={0.5} />
          </RoundedBox>
          <mesh rotation-x={-Math.PI / 2} position={[0, HW + 0.181, 0]} material={lidTop}>
            <planeGeometry args={[W - 0.12, D - 0.12]} />
          </mesh>
          <RoundedBox
            args={cols === 4 ? [0.17, 0.31, D + 0.07] : [W + 0.07, 0.31, 0.17]}
            radius={0.012}
            smoothness={2}
            position={cols === 4 ? [-W * 0.36, HW + 0.03, 0] : [0, HW + 0.03, -D * 0.34]}
          >
            <meshStandardMaterial color="#c9a46a" roughness={0.32} metalness={0.45} />
          </RoundedBox>
        </group>
      </group>

      <ContactShadows
        position={[0, -0.3, 0]}
        opacity={0.55}
        scale={10}
        blur={2.4}
        far={3}
        color="#000000"
        frames={reduced ? 1 : Infinity}
      />
    </>
  )
}
