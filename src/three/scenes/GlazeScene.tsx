import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { glazeFragment, glazeVertex } from '../shaders/glaze'
import { damp } from '../math'
import { stage } from '@/lib/store'

/** Full-screen glaze quad (clip-space, no camera math). */
export default function GlazeScene() {
  const { size, gl } = useThree()
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: glazeVertex,
        fragmentShader: glazeFragment,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uProgress: { value: 0 },
          uTime: { value: 0 },
          uRes: { value: new THREE.Vector2(1, 1) },
          uDark: { value: new THREE.Color('#140e0b') },
          uIvory: { value: new THREE.Color('#fbf7f0') },
          uCopper: { value: new THREE.Color('#c77b43') },
        },
      }),
    [],
  )
  useEffect(() => () => mat.dispose(), [mat])
  useFrame((_, dt) => {
    const u = mat.uniforms
    const pr = gl.getPixelRatio()
    u.uRes.value.set(size.width * pr, size.height * pr)
    u.uProgress.value = damp(u.uProgress.value, stage.glaze, 6, Math.min(dt, 1 / 20))
    u.uTime.value += dt
  })
  return (
    <mesh material={mat} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  )
}
