import { useMemo } from 'react'
import { useLoader, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { ScanLoader, SCAN_DIR } from './scanCroissant'

const MAPS = ['diff', 'nor', 'arm'] as const

/**
 * The scanned croissant's mesh and photographed maps (colour, normal, AO / roughness / metal), 2k on capable
 * devices. useLoader caches both by URL, so the counter and the composer share one download.
 */
export function useScan(quality: 'high' | 'low') {
  const gl = useThree((s) => s.gl)
  const source = useLoader(ScanLoader, `${SCAN_DIR}croissant.gltf`)
  const maps = useLoader(
    THREE.TextureLoader,
    MAPS.map((m) => `${SCAN_DIR}croissant_${m}_${quality === 'high' ? '2k' : '1k'}.webp`),
  )
  useMemo(() => {
    // the scan's UVs follow the glTF convention: no flip
    for (const t of maps) {
      if (t.userData.scan) continue
      t.userData.scan = true
      t.flipY = false
      t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
      t.needsUpdate = true
    }
    maps[0].colorSpace = THREE.SRGBColorSpace
  }, [maps, gl])
  return { source, maps }
}

/** The photographed crust, with the thin soft gloss of the egg wash over it. */
export function crustMaterial(maps: THREE.Texture[]) {
  const [diff, nor, arm] = maps
  return new THREE.MeshPhysicalMaterial({
    map: diff,
    normalMap: nor,
    // three reads normal maps with green up; glTF stores it the other way when the mesh has no tangents
    normalScale: new THREE.Vector2(1, -1),
    roughnessMap: arm,
    aoMap: arm,
    roughness: 1,
    metalness: 0,
    clearcoat: 0.2,
    clearcoatRoughness: 0.45,
    sheen: 0.2,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#ffd9a0'),
    side: THREE.DoubleSide,
  })
}
