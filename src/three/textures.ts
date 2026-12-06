import * as THREE from 'three'
import { loader } from '@/lib/loader'
import { drawTexture, TEXTURE_SIZE, type TextureKey } from './textureDraw'
import { whenTexture } from './textureWorker'

/**
 * Procedural textures (bump / roughness / colour), so the site ships zero texture files.
 *
 * The heavy ones are drawn in a Web Worker on OffscreenCanvas: the getters below return a texture at once, and
 * its pixels arrive a moment later (the preloader waits for them through the "textures" task). Browsers without
 * OffscreenCanvas draw on the main thread instead. Each texture is generated once and cached.
 */
/**
 * A texture whose pixels may arrive after it is handed out. Until then it stays at version 0, so three.js binds
 * nothing and uploads nothing (a placeholder upload would fix the GPU storage at the wrong size). Clones share the
 * same Source, so they are tracked and all marked for upload together when the image lands.
 */
class LateTexture extends THREE.Texture {
  family: Set<THREE.Texture> = new Set([this])
  clone(): this {
    const c = super.clone()
    this.family.add(c)
    ;(c as LateTexture).family = this.family
    if (this.image === null) c.version = 0
    return c
  }
  land(image: TexImageSource) {
    this.image = image
    this.family.forEach((t) => (t.needsUpdate = true))
  }
}

const cache = new Map<string, THREE.Texture>()
let outstanding = 0
let ready = Promise.resolve()
let settle: (() => void) | null = null

function fill(tex: LateTexture, key: TextureKey) {
  const c = document.createElement('canvas')
  c.width = c.height = TEXTURE_SIZE[key]
  drawTexture(key, c.getContext('2d')!)
  tex.land(c)
}

function procedural(key: TextureKey, color = false) {
  const hit = cache.get(key)
  if (hit) return hit
  const tex = new LateTexture()
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.anisotropy = 4
  // ImageBitmaps ignore UNPACK_FLIP_Y; the patterns tile, so orientation does not matter either way
  tex.flipY = false
  cache.set(key, tex)
  if (outstanding++ === 0) {
    loader.add('textures')
    ready = new Promise((r) => (settle = r))
  }
  const finish = () => {
    if (--outstanding > 0) return
    loader.done('textures')
    settle?.()
    settle = null
  }
  // the worker may already have drawn it (main.tsx starts it early on the home page)
  whenTexture(
    key,
    (bitmap) => {
      tex.land(bitmap)
      finish()
    },
    () => {
      fill(tex, key)
      finish()
    },
  )
  return tex
}

/** Resolves once every texture requested so far has its pixels. */
export const texturesReady = () => ready

/** Fine grain: mousse, crémeux, macaron shells. */
export const grainTexture = () => procedural('grain')
/** Sponge crumb: soft noise and open holes. */
export const crumbTexture = () => procedural('crumb')
/** Kadayıf strands (colour map). */
export const strandsColor = () => procedural('strands-color', true)
/** Same strands as a bump map. */
export const strandsBump = () => procedural('strands-bump')
/** A croissant's cut face: laminated sheets and open cells (colour map). */
export const honeycombColor = () => procedural('honeycomb-color', true)
/** Same cut face as a bump map. */
export const honeycombBump = () => procedural('honeycomb-bump')

/** Soft radial pool of light used under the specimen (one gradient: cheap enough to draw right here). */
export const glowTexture = () => {
  const hit = cache.get('glow')
  if (hit) return hit
  const s = 256
  const c = document.createElement('canvas')
  c.width = c.height = s
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, 'rgba(255,214,160,1)')
  g.addColorStop(0.35, 'rgba(232,160,90,0.35)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  cache.set('glow', tex)
  return tex
}
