import { forwardRef, useEffect, useMemo, type ComponentProps } from 'react'
import * as THREE from 'three'
import { macaronGeometry } from './geometry'
import { grainTexture } from '../textures'

type Props = ComponentProps<'group'> & { shell: string; filling: string }

/**
 * One macaron: two lathe shells, ruffled feet and a ganache disc (radius 0.5, height ≈ 0.52).
 * Swap for a GLB by replacing this component's body with useGLTF('/models/macaron.glb') and tinting
 * the shell material — the tower only needs a group it can position.
 */
export const Macaron = forwardRef<THREE.Group, Props>(function Macaron({ shell, filling, ...rest }, ref) {
  const g = macaronGeometry()
  const mats = useMemo(() => {
    const grain = grainTexture()
    const shellColor = new THREE.Color(shell)
    return {
      shell: new THREE.MeshPhysicalMaterial({
        color: shellColor,
        roughness: 0.62,
        bumpMap: grain,
        bumpScale: 0.6,
        sheen: 0.45,
        sheenColor: shellColor.clone().lerp(new THREE.Color('#ffffff'), 0.55),
      }),
      foot: new THREE.MeshStandardMaterial({
        color: shellColor.clone().lerp(new THREE.Color('#fff4dc'), 0.12),
        roughness: 0.95,
        bumpMap: grain,
        bumpScale: 0.5,
        envMapIntensity: 0.4,
      }),
      fill: new THREE.MeshPhysicalMaterial({
        color: filling,
        roughness: 0.38,
        clearcoat: 0.25,
        clearcoatRoughness: 0.35,
      }),
    }
  }, [shell, filling])
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats])

  return (
    <group ref={ref} {...rest}>
      <mesh geometry={g.shell} material={mats.shell} />
      <mesh geometry={g.foot} material={mats.foot} />
      <mesh geometry={g.filling} material={mats.fill} />
      <group scale={[1, -1, 1]}>
        <mesh geometry={g.shell} material={mats.shell} />
        <mesh geometry={g.foot} material={mats.foot} />
      </group>
    </group>
  )
})
