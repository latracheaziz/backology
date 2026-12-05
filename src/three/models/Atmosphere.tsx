import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { beamFragment, beamVertex, dustFragment, dustVertex } from '../shaders/dust'
import { glowTexture } from '../textures'
import { mulberry32 } from '../math'

/** Instanced gold dust. `speed` is read every frame (scroll can accelerate it). */
export function GoldDust({
  count = 900,
  box = [7, 3.2, 5],
  speed,
}: {
  count?: number
  box?: [number, number, number]
  speed: () => number
}) {
  const { gl, camera } = useThree()
  const geo = useMemo(() => {
    const r = mulberry32(9)
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    const size = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (r() * 2 - 1) * box[0]
      pos[i * 3 + 1] = (r() * 2 - 1) * box[1]
      pos[i * 3 + 2] = (r() * 2 - 1) * box[2]
      seed[i] = r()
      size[i] = 0.6 + Math.pow(r(), 3) * 2.2
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    return g
  }, [count, box])
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: dustVertex,
        fragmentShader: dustFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uDrift: { value: 0 },
          uPixelRatio: { value: Math.min(gl.getPixelRatio(), 1.75) },
          uFocus: { value: 5.5 },
          uBox: { value: new THREE.Vector3(...box) },
          uColor: { value: new THREE.Color('#ffe3a8') },
          uColor2: { value: new THREE.Color('#d48847') },
          uOpacity: { value: 1 },
        },
      }),
    [gl, box],
  )
  useEffect(
    () => () => {
      geo.dispose()
      mat.dispose()
    },
    [geo, mat],
  )
  useFrame((_, dt) => {
    const u = mat.uniforms
    u.uTime.value += dt
    u.uDrift.value += dt * speed()
    u.uFocus.value = camera.position.length()
  })
  return <points geometry={geo} material={mat} frustumCulled={false} />
}

/** Cone of warm light falling on the specimen. */
export function LightBeam({ opacity = 0.075 }: { opacity?: number }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: beamVertex,
        fragmentShader: beamFragment,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: opacity },
          uColor: { value: new THREE.Color('#ffd9a6') },
        },
      }),
    [opacity],
  )
  const geo = useMemo(() => new THREE.CylinderGeometry(0.25, 2.3, 7.5, 64, 1, true), [])
  useEffect(
    () => () => {
      geo.dispose()
      mat.dispose()
    },
    [geo, mat],
  )
  useFrame((_, dt) => {
    mat.uniforms.uTime.value += dt
  })
  return <mesh geometry={geo} material={mat} position={[0, 3.4, -0.2]} />
}

/** Soft warm pool on the "floor" to ground the floating specimen. */
export function GlowPool({ size = 5.5, opacity = 0.32 }: { size?: number; opacity?: number }) {
  const ref = useRef<THREE.Mesh>(null)
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: glowTexture(),
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [opacity],
  )
  useEffect(() => () => mat.dispose(), [mat])
  return (
    <mesh ref={ref} material={mat} rotation-x={-Math.PI / 2} position={[0, -0.04, 0]}>
      <planeGeometry args={[size, size]} />
    </mesh>
  )
}
