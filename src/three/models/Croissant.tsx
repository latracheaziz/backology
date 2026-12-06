import { useEffect, useMemo, type MutableRefObject, type ReactNode } from 'react'
import * as THREE from 'three'
import { croissantPart, HINGE, type CroissantMesh } from './croissantShape'
import { grainTexture, honeycombBump, honeycombColor } from '../textures'

export type CroissantPart = 'base' | 'butter' | 'lamination' | 'crust' | 'lid'
export type CroissantParts = MutableRefObject<Partial<Record<CroissantPart, THREE.Group | null>>>

type Props = {
  /** anatomy: the top half as three nested sheets that can lift apart. sandwich: the top half as one hinged lid. */
  variant?: 'anatomy' | 'sandwich'
  quality?: 'high' | 'low'
  parts?: CroissantParts
  /** Rendered on the cut face of the bottom half (fillings). */
  children?: ReactNode
}

/**
 * The butter croissant, built from code (see croissantShape.ts): an egg-washed crust over laminated sheets, a
 * honeycomb crumb where it is cut. Every part is a group the parent can move through `parts`.
 *
 * To use a scanned model instead, load a .glb with useGLTF('/models/croissant.glb') and put its nodes in the
 * same groups (README → 3D models).
 */
export function Croissant({ variant = 'anatomy', quality = 'high', parts, children }: Props) {
  // built once per page and shared (see croissantPart); only this variant's parts are asked for
  const geo = (name: CroissantMesh) => croissantPart(quality, name)

  const mat = useMemo(() => {
    const grain = grainTexture().clone()
    grain.repeat.set(14, 5)
    const pastry = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.52,
      clearcoat: 0.42,
      clearcoatRoughness: 0.36,
      bumpMap: grain,
      bumpScale: 0.9,
      sheen: 0.3,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color('#ffd6a0'),
    })
    const butter = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.24,
      clearcoat: 0.8,
      clearcoatRoughness: 0.14,
      sheen: 0.3,
      sheenColor: new THREE.Color('#fff2c4'),
    })
    const crumb = new THREE.MeshStandardMaterial({
      map: honeycombColor(),
      bumpMap: honeycombBump(),
      bumpScale: 2.6,
      roughness: 0.86,
    })
    return { pastry, butter, crumb, grain }
  }, [])

  useEffect(
    () => () => {
      mat.pastry.dispose()
      mat.butter.dispose()
      mat.crumb.dispose()
      mat.grain.dispose()
    },
    [mat],
  )

  const set = (id: CroissantPart) => (el: THREE.Group | null) => {
    if (parts) parts.current[id] = el
  }

  return (
    <group>
      <group ref={set('base')}>
        <mesh geometry={geo('base')} material={mat.pastry} />
        <mesh geometry={geo('crumb')} material={mat.crumb} />
        {children}
      </group>
      {variant === 'anatomy' ? (
        <>
          <group ref={set('butter')}>
            <mesh geometry={geo('butter')} material={mat.butter} />
          </group>
          <group ref={set('lamination')}>
            <mesh geometry={geo('lamination')} material={mat.pastry} />
          </group>
          <group ref={set('crust')}>
            <mesh geometry={geo('crust')} material={mat.pastry} />
          </group>
        </>
      ) : (
        // the lid turns about the back of the crescent: the pivot sits on the hinge, the lid is offset back
        <group ref={set('lid')} position={HINGE}>
          <group position={[-HINGE.x, -HINGE.y, -HINGE.z]}>
            <mesh geometry={geo('lid')} material={mat.pastry} />
            <mesh geometry={geo('lidFace')} material={mat.crumb} />
          </group>
        </group>
      )}
    </group>
  )
}
