import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { distortFragment, distortVertex } from '../shaders/imageDistort'
import { clamp, damp } from '../math'
import { pointer, stage } from '@/lib/store'

type Props = {
  urls: string[]
  cards: MutableRefObject<(HTMLElement | null)[]>
  onReady: () => void
}

const GEO = new THREE.PlaneGeometry(1, 1, 24, 24)
/** Maximum card tilt toward the pointer, in radians (≈ 8°). */
const TILT = 0.14

function Plane({ tex, index, cards }: { tex: THREE.Texture; index: number; cards: Props['cards'] }) {
  const mesh = useRef<THREE.Mesh>(null)
  const { size, gl } = useThree()
  const mat = useMemo(() => {
    const img = tex.image as { width?: number; height?: number } | undefined
    return new THREE.ShaderMaterial({
      vertexShader: distortVertex,
      fragmentShader: distortFragment,
      transparent: true,
      uniforms: {
        uTex: { value: tex },
        uPlane: { value: new THREE.Vector2(1, 1) },
        uImage: { value: new THREE.Vector2(img?.width ?? 1, img?.height ?? 1) },
        uMouse: { value: new THREE.Vector2(0.5, 0.5) },
        uTilt: { value: new THREE.Vector2(0, 0) },
        uHover: { value: 0 },
        uVel: { value: 0 },
        uTime: { value: 0 },
      },
    })
  }, [tex])
  useEffect(() => () => mat.dispose(), [mat])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20)
    const el = cards.current[index]
    const m = mesh.current
    if (!el || !m) return
    const c = gl.domElement.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    m.visible = r.right > c.left - 50 && r.left < c.right + 50 && r.width > 0
    if (!m.visible) return
    m.position.set(
      r.left - c.left + r.width / 2 - size.width / 2,
      -(r.top - c.top + r.height / 2 - size.height / 2),
      0,
    )
    const u = mat.uniforms
    u.uPlane.value.set(r.width, r.height)
    // Hover is read from the pointer every frame (not from DOM events), so a card that scrolls out from
    // under a still mouse settles back flat.
    const hovered =
      pointer.active &&
      pointer.x >= r.left &&
      pointer.x <= r.right &&
      pointer.y >= r.top &&
      pointer.y <= r.bottom
    const pu = hovered ? (pointer.x - r.left) / r.width : 0.5
    const pv = hovered ? 1 - (pointer.y - r.top) / r.height : 0.5
    u.uHover.value = damp(u.uHover.value, hovered ? 1 : 0, 5, dt)
    if (hovered) {
      u.uMouse.value.x = damp(u.uMouse.value.x, pu, 10, dt)
      u.uMouse.value.y = damp(u.uMouse.value.y, pv, 10, dt)
    }
    u.uTilt.value.x = damp(u.uTilt.value.x, -(pv - 0.5) * 2 * TILT, 6, dt)
    u.uTilt.value.y = damp(u.uTilt.value.y, (pu - 0.5) * 2 * TILT, 6, dt)
    u.uVel.value = damp(u.uVel.value, clamp(stage.velocity / 50, -1, 1), 6, dt)
    u.uTime.value += dt
  })

  return <mesh ref={mesh} geometry={GEO} material={mat} frustumCulled={false} />
}

/** All collection textures load together (one Suspense), then the DOM images hand over to WebGL. */
export default function CollectionGL({ urls, cards, onReady }: Props) {
  const textures = useTexture(urls)
  useEffect(() => {
    textures.forEach((t) => {
      t.minFilter = THREE.LinearFilter
      t.generateMipmaps = false
      t.needsUpdate = true
    })
  }, [textures])
  // hand over from the DOM images only after the first frame has actually been drawn (the canvas holds its
  // frame loop until the shaders are compiled, which can take a moment)
  const handed = useRef(false)
  useFrame(() => {
    if (handed.current) return
    handed.current = true
    requestAnimationFrame(onReady)
  })
  return (
    <>
      {textures.map((t, i) => (
        <Plane key={urls[i]} tex={t} index={i} cards={cards} />
      ))}
    </>
  )
}
