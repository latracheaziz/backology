import { useEffect, useMemo, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { cutCylinder, glazeGeometry, goldLeafGeometry, macaronGeometry } from './geometry'
import { crumbTexture, grainTexture, strandsBump, strandsColor } from '../textures'
import { mulberry32 } from '../math'
import { GLAZE_TOP, LAYER_Y } from './entremetSpec'

type Props = { layerRefs: MutableRefObject<(THREE.Group | null)[]>; glazeColor?: string }

/**
 * The hero specimen: a six-layer entremet with a slice removed so the cross-section reads.
 * Layer groups are exposed through `layerRefs` (index 0 = base … 5 = décor) so the stage can explode them.
 *
 * To replace with a real scan: export each layer as a separate node in a .glb, load it with
 * useGLTF('/models/entremet.glb') and assign the nodes to the same six groups (see README → 3D models).
 */
export function Entremet({ layerRefs, glazeColor = '#5b2613' }: Props) {
  const geo = useMemo(() => {
    const h = (k: keyof typeof LAYER_Y) => LAYER_Y[k][1] - LAYER_Y[k][0]
    return {
      base: cutCylinder(1, h('base')),
      cremeux: cutCylinder(0.995, h('cremeux')),
      sponge: cutCylinder(1, h('sponge')),
      mousse: cutCylinder(1, h('mousse')),
      glaze: glazeGeometry(),
      board: new THREE.CylinderGeometry(1.34, 1.36, 0.035, 128),
      crumb: new THREE.DodecahedronGeometry(0.035, 0),
      leaves: [1, 2, 3, 4, 5, 6].map((s) => goldLeafGeometry(s * 13)),
      dragee: new THREE.SphereGeometry(0.028, 16, 12),
    }
  }, [])

  const mat = useMemo(() => {
    const grain = grainTexture()
    const crumb = crumbTexture()
    const sCol = strandsColor()
    const sBump = strandsBump()
    return {
      base: new THREE.MeshStandardMaterial({
        map: sCol,
        bumpMap: sBump,
        bumpScale: 2.2,
        roughness: 0.62,
        color: '#e2a35a',
      }),
      cremeux: new THREE.MeshPhysicalMaterial({
        color: '#9fae66',
        roughness: 0.38,
        clearcoat: 0.25,
        clearcoatRoughness: 0.4,
        bumpMap: grain,
        bumpScale: 0.4,
        sheen: 0.4,
        sheenColor: new THREE.Color('#e8f0c0'),
      }),
      sponge: new THREE.MeshStandardMaterial({
        color: '#d4a862',
        roughness: 0.92,
        bumpMap: crumb,
        bumpScale: 3,
      }),
      mousse: new THREE.MeshPhysicalMaterial({
        color: '#f1e4cc',
        roughness: 0.58,
        bumpMap: grain,
        bumpScale: 0.3,
        sheen: 0.7,
        sheenColor: new THREE.Color('#fff4e2'),
        sheenRoughness: 0.45,
      }),
      glaze: new THREE.MeshPhysicalMaterial({
        color: glazeColor,
        roughness: 0.07,
        metalness: 0.18,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.6,
        ior: 1.5,
        specularIntensity: 1,
        side: THREE.DoubleSide,
      }),
      gold: new THREE.MeshStandardMaterial({
        color: '#e9c46a',
        metalness: 1,
        roughness: 0.24,
        envMapIntensity: 1.8,
        side: THREE.DoubleSide,
      }),
      board: new THREE.MeshStandardMaterial({
        color: '#b48a4e',
        metalness: 1,
        roughness: 0.32,
        envMapIntensity: 1.2,
      }),
      pistachio: new THREE.MeshStandardMaterial({ color: '#8ea24f', roughness: 0.65 }),
    }
  }, [glazeColor])

  // macaron materials share the module-level geometry
  const mac = useMemo(() => {
    const grain = grainTexture()
    return {
      g: macaronGeometry(),
      shell: new THREE.MeshPhysicalMaterial({
        color: '#a9b97f',
        roughness: 0.6,
        bumpMap: grain,
        bumpScale: 0.6,
        sheen: 0.4,
        sheenColor: new THREE.Color('#eef5d0'),
      }),
      foot: new THREE.MeshStandardMaterial({
        color: '#b6c48e',
        roughness: 0.85,
        bumpMap: grain,
        bumpScale: 1.4,
      }),
      fill: new THREE.MeshPhysicalMaterial({ color: '#dfe5b8', roughness: 0.4, clearcoat: 0.2 }),
    }
  }, [])

  // décor layout (deterministic)
  const decor = useMemo(() => {
    const r = mulberry32(42)
    const leaves = geo.leaves.map((_, i) => {
      const a = -0.9 + i * 0.55 + r() * 0.2
      const rad = 0.22 + r() * 0.5
      return {
        pos: [Math.sin(a) * rad, 0.012 + r() * 0.03, Math.cos(a) * rad - 0.05] as [number, number, number],
        rot: [-Math.PI / 2 + (r() - 0.5) * 0.6, (r() - 0.5) * 0.4, r() * Math.PI] as [number, number, number],
        s: 0.07 + r() * 0.07,
      }
    })
    const crumbs = Array.from({ length: 14 }, (_, i) => {
      const a = 1.9 + (i / 14) * 2.6 + (r() - 0.5) * 0.15
      const rad = 0.78 + r() * 0.12
      return {
        pos: [Math.sin(a) * rad, 0.03, Math.cos(a) * rad] as [number, number, number],
        rot: [r() * 3, r() * 3, r() * 3] as [number, number, number],
        s: [0.7 + r() * 0.8, 0.5 + r() * 0.5, 0.7 + r() * 0.8] as [number, number, number],
      }
    })
    const dragees = Array.from({ length: 5 }, () => {
      const a = 2.2 + r() * 1.8
      const rad = 0.55 + r() * 0.3
      return [Math.sin(a) * rad, 0.03, Math.cos(a) * rad] as [number, number, number]
    })
    return { leaves, crumbs, dragees }
  }, [geo.leaves])

  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => (Array.isArray(g) ? g.forEach((x) => x.dispose()) : g.dispose()))
      Object.values(mat).forEach((m) => m.dispose())
      ;[mac.shell, mac.foot, mac.fill].forEach((m) => m.dispose())
    },
    [geo, mat, mac],
  )

  const setRef = (i: number) => (g: THREE.Group | null) => {
    layerRefs.current[i] = g
  }
  const mid = (k: keyof typeof LAYER_Y) => (LAYER_Y[k][0] + LAYER_Y[k][1]) / 2

  return (
    <group>
      <mesh geometry={geo.board} material={mat.board} position={[0, -0.018, 0]} />
      <group ref={setRef(0)}>
        <mesh geometry={geo.base} material={mat.base} position={[0, mid('base'), 0]} />
      </group>
      <group ref={setRef(1)}>
        <mesh geometry={geo.cremeux} material={mat.cremeux} position={[0, mid('cremeux'), 0]} />
      </group>
      <group ref={setRef(2)}>
        <mesh geometry={geo.sponge} material={mat.sponge} position={[0, mid('sponge'), 0]} />
      </group>
      <group ref={setRef(3)}>
        <mesh geometry={geo.mousse} material={mat.mousse} position={[0, mid('mousse'), 0]} />
      </group>
      <group ref={setRef(4)}>
        <mesh geometry={geo.glaze} material={mat.glaze} position={[0, GLAZE_TOP, 0]} />
      </group>
      <group ref={setRef(5)}>
        <group position={[0, GLAZE_TOP + 0.022, 0]}>
          {/* macaron resting on the glaze, slightly tilted */}
          <group position={[0.22, 0.1, -0.28]} rotation={[0.32, 0.6, -0.12]} scale={0.46}>
            <mesh geometry={mac.g.shell} material={mac.shell} />
            <mesh geometry={mac.g.foot} material={mac.foot} />
            <mesh geometry={mac.g.filling} material={mac.fill} />
            <mesh geometry={mac.g.foot} material={mac.foot} scale={[1, -1, 1]} />
            <mesh geometry={mac.g.shell} material={mac.shell} scale={[1, -1, 1]} />
          </group>
          {decor.leaves.map((l, i) => (
            <mesh
              key={i}
              geometry={geo.leaves[i]}
              material={mat.gold}
              position={l.pos}
              rotation={l.rot}
              scale={l.s}
            />
          ))}
          {decor.crumbs.map((c, i) => (
            <mesh
              key={i}
              geometry={geo.crumb}
              material={mat.pistachio}
              position={c.pos}
              rotation={c.rot}
              scale={c.s}
            />
          ))}
          {decor.dragees.map((p, i) => (
            <mesh key={i} geometry={geo.dragee} material={mat.gold} position={p} />
          ))}
        </group>
      </group>
    </group>
  )
}
