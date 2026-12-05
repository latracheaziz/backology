/**
 * Specimen studio (development only, not part of the site build). Renders one procedural product on the
 * stone plinth under the site's lighting, at /specimens.html?id=<id>&tint=<hex>&square=1.
 * scripts/render-specimens.mjs screenshots it into assets-src/images/.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import { StudioEnv } from '@/three/env/StudioEnv'
import { Entremet } from '@/three/models/Entremet'
import { crumbTexture, grainTexture, strandsBump, strandsColor, texturesReady } from '@/three/textures'
import { BUILDERS, type SpecimenId } from './products'

const params = new URLSearchParams(location.search)
const id = (params.get('id') ?? 'croissant') as SpecimenId
const tint = params.get('tint') ?? '#C9A46A'
const square = params.get('square') === '1'

declare global {
  interface Window {
    __specimenReady?: boolean
  }
}

/** Warm studio backdrop: a pool of light from above tinted by the product, darkening to cacao at the edges. */
function Backdrop() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uTop: { value: new THREE.Color('#2d1f17') },
          uBottom: { value: new THREE.Color('#110b08') },
          uTint: { value: new THREE.Color(tint) },
          uAspect: { value: square ? 1 : 0.8 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uTop; uniform vec3 uBottom; uniform vec3 uTint; uniform float uAspect;
          varying vec2 vUv;
          void main(){
            vec2 p = (vUv - vec2(0.5, 0.78)) * vec2(uAspect * 1.5, 1.0);
            float pool = exp(-dot(p, p) * 3.2);
            vec3 col = mix(uBottom, uTop, smoothstep(0.05, 0.95, vUv.y) * 0.65 + pool * 0.5);
            col += uTint * pool * 0.035;
            col *= 1.0 - 0.35 * smoothstep(0.25, 0.75, abs(vUv.x - 0.5) * 1.4);
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }
        `,
      }),
    [],
  )
  return (
    <mesh renderOrder={-10} frustumCulled={false} material={mat}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  )
}

function Plinth() {
  const mats = useMemo(() => {
    const bump = grainTexture().clone()
    bump.repeat.set(8, 2)
    bump.needsUpdate = true
    return {
      stone: new THREE.MeshStandardMaterial({
        color: '#2b1e17',
        roughness: 0.8,
        bumpMap: bump,
        bumpScale: 1.2,
      }),
      brass: new THREE.MeshStandardMaterial({ color: '#c9a46a', metalness: 1, roughness: 0.3 }),
    }
  }, [])
  return (
    <group>
      <mesh material={mats.stone} position={[0, -0.2, 0]} receiveShadow>
        <cylinderGeometry args={[1.2, 1.24, 0.4, 160]} />
      </mesh>
      <mesh material={mats.brass} rotation-x={Math.PI / 2}>
        <torusGeometry args={[1.2, 0.006, 8, 200]} />
      </mesh>
    </group>
  )
}

/** Camera elevation per specimen: flat pieces are shot from higher up, the tall entremet almost level. */
const ELEVATION: Partial<Record<SpecimenId, number>> = {
  croissant: 30,
  amande: 30,
  painChocolat: 27,
  simit: 40,
  borek: 27,
  baklava: 34,
  kunefe: 42,
  entremet: 18,
  flour: 26,
  vanilla: 44,
  cocoa: 30,
  butter: 26,
}
/** Share of the frame width the product spans (the cards crop the sides; the arch takes the top corners). */
const FILL = square ? 0.7 : 0.76
/** Where the product's centre sits vertically, in clip space (slightly below the middle). */
const CENTER_Y = -0.06

/**
 * Fits the product to the plinth (same footprint for every specimen), rests it on the top, then places the camera
 * so the product fills the same share of every frame.
 */
function Product() {
  const group = useRef<THREE.Group>(null)
  const object = useMemo(() => (id === 'entremet' ? null : BUILDERS[id]()), [])
  const refs = useRef<(THREE.Group | null)[]>([])
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  useLayoutEffect(() => {
    const g = group.current
    if (!g) return
    g.scale.setScalar(1)
    g.position.set(0, 0, 0)
    g.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(g)
    const dim = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    const k = Math.min(1.9 / Math.max(dim.x, dim.z), 1.2 / dim.y, 1.25)
    g.scale.setScalar(k)
    g.position.set(-center.x * k, -box.min.y * k + 0.001, -center.z * k)
    g.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    g.updateMatrixWorld(true)
    box.setFromObject(g)

    // camera: fixed elevation, distance and height solved so the projected box hits FILL and CENTER_Y
    camera.aspect = size.width / size.height
    camera.updateProjectionMatrix()
    const elev = THREE.MathUtils.degToRad(ELEVATION[id] ?? 28)
    const dir = new THREE.Vector3(0, Math.sin(elev), Math.cos(elev))
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(
      (i) =>
        new THREE.Vector3(
          i & 1 ? box.max.x : box.min.x,
          i & 2 ? box.max.y : box.min.y,
          i & 4 ? box.max.z : box.min.z,
        ),
    )
    const target = box.getCenter(new THREE.Vector3())
    const v = new THREE.Vector3()
    const frame = (d: number, lift: number) => {
      camera.position
        .copy(target)
        .addScaledVector(dir, d)
        .setY(camera.position.y + lift)
      camera.lookAt(target.x, target.y + lift, target.z)
      camera.updateMatrixWorld(true)
      let w = 0
      let lo = Infinity
      let hi = -Infinity
      for (const c of corners) {
        v.copy(c).project(camera)
        w = Math.max(w, Math.abs(v.x))
        lo = Math.min(lo, v.y)
        hi = Math.max(hi, v.y)
      }
      return { w, mid: (lo + hi) / 2, h: hi - lo }
    }
    let near = 1
    let far = 40
    for (let i = 0; i < 40; i++) {
      const d = (near + far) / 2
      const f = frame(d, 0)
      // too big (wider than FILL, or taller than 70% of the frame) → move away
      if (f.w > FILL || f.h > 1.4) near = d
      else far = d
    }
    const d = far
    let lift = 0
    for (let i = 0; i < 6; i++) {
      const f = frame(d, lift)
      const unitsPerClip = d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      lift += (f.mid - CENTER_Y) * unitsPerClip
    }
    frame(d, lift)
  }, [camera, size])
  return <group ref={group}>{object ? <primitive object={object} /> : <Entremet layerRefs={refs} />}</group>
}

function Ready() {
  const frames = useRef(0)
  useFrame(() => {
    frames.current++
    if (frames.current === 30) window.__specimenReady = true
  })
  return null
}

export function Studio() {
  // the procedural textures are drawn in a worker: build the product once their pixels are in
  const [texReady, setTexReady] = useState(false)
  useEffect(() => {
    grainTexture()
    crumbTexture()
    strandsColor()
    strandsBump()
    void texturesReady().then(() => setTexReady(true))
  }, [])
  return (
    <Canvas
      shadows="soft"
      dpr={2}
      camera={{ fov: 24, near: 0.1, far: 60 }}
      gl={{
        antialias: true,
        preserveDrawingBuffer: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
    >
      <Backdrop />
      <StudioEnv intensity={0.55} />
      <ambientLight intensity={0.08} color="#ffdcb0" />
      {/* key: high on the left, so lamination ridges and seeds throw small shadows */}
      <spotLight
        position={[-2.6, 6.4, 3.2]}
        angle={0.34}
        penumbra={0.85}
        intensity={120}
        decay={1.6}
        color="#ffe0b8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.015}
      />
      {/* copper rim from behind on the right, as on the site's hero */}
      <directionalLight position={[4.2, 2.4, -4]} intensity={2.6} color="#d4823f" />
      <directionalLight position={[3, 1.6, 4.5]} intensity={0.45} color="#ffe9cc" />
      <Plinth />
      {texReady && <Product />}
      {texReady && (
        <ContactShadows
          position={[0, 0.002, 0]}
          scale={2.6}
          resolution={1024}
          blur={1.4}
          far={0.5}
          opacity={0.55}
          color="#000000"
          frames={1}
        />
      )}
      {texReady && <Ready />}
    </Canvas>
  )
}
