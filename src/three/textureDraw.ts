/**
 * Drawing code for the procedural textures, free of three.js and the DOM so it runs both in the texture worker
 * (OffscreenCanvas) and, as a fallback, on the main thread.
 */
import { mulberry32 } from './math'

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export type TextureKey = 'grain' | 'crumb' | 'strands-color' | 'strands-bump'

export const TEXTURE_SIZE: Record<TextureKey, number> = {
  grain: 256,
  crumb: 512,
  'strands-color': 512,
  'strands-bump': 512,
}

/**
 * Tileable value-noise fBm: the lattice wraps with the frequency of each octave, so one sample per pixel tiles
 * seamlessly (a 4-way blend of non-periodic noise would cost four).
 */
function periodicFbm(seed: number) {
  const rand = mulberry32(seed)
  const perm = new Uint8Array(512)
  const p = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[p[i], p[j]] = [p[j], p[i]]
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]
  const vals = Float32Array.from({ length: 256 }, () => rand())
  const at = (x: number, y: number) => vals[perm[(x & 255) + perm[y & 255]]]
  const noise = (x: number, y: number, period: number) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const xf = x - xi
    const yf = y - yi
    const u = xf * xf * (3 - 2 * xf)
    const v = yf * yf * (3 - 2 * yf)
    const x0 = xi % period
    const y0 = yi % period
    const x1 = (xi + 1) % period
    const y1 = (yi + 1) % period
    const a = at(x0, y0) + (at(x1, y0) - at(x0, y0)) * u
    const b = at(x0, y1) + (at(x1, y1) - at(x0, y1)) * u
    return a + (b - a) * v
  }
  /** u, v in 0..1; `scale` lattice cells across the tile. */
  return (u: number, v: number, scale: number, oct: number) => {
    let s = 0
    let amp = 0.5
    let f = scale
    for (let i = 0; i < oct; i++) {
      s += amp * noise(u * f, v * f, f)
      f *= 2
      amp *= 0.5
    }
    return s
  }
}

function noiseField(
  ctx: Ctx,
  size: number,
  scale: number,
  oct: number,
  seed: number,
  lo: number,
  hi: number,
) {
  const fbm = periodicFbm(seed)
  const img = ctx.createImageData(size, size)
  const d = img.data
  for (let y = 0, i = 0; y < size; y++)
    for (let x = 0; x < size; x++, i += 4) {
      const g = lo + (hi - lo) * fbm(x / size, y / size, scale, oct)
      d[i] = d[i + 1] = d[i + 2] = g
      d[i + 3] = 255
    }
  ctx.putImageData(img, 0, 0)
}

function strands(ctx: Ctx, s: number, color: boolean) {
  ctx.fillStyle = color ? '#7a4518' : '#404040'
  ctx.fillRect(0, 0, s, s)
  const r = mulberry32(5)
  for (let i = 0; i < 2600; i++) {
    const x = r() * s
    const y = r() * s
    const len = 20 + r() * 80
    const a = r() * Math.PI * 2
    if (color) {
      const light = 45 + r() * 30
      ctx.strokeStyle = `hsla(${30 + r() * 10}, ${60 + r() * 20}%, ${light}%, ${0.5 + r() * 0.5})`
    } else {
      ctx.strokeStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`
    }
    ctx.lineWidth = 0.6 + r() * 1.4
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(
      x + Math.cos(a + 0.6) * len * 0.5,
      y + Math.sin(a + 0.6) * len * 0.5,
      x + Math.cos(a) * len,
      y + Math.sin(a) * len,
    )
    ctx.stroke()
  }
}

export function drawTexture(key: TextureKey, ctx: Ctx) {
  const s = TEXTURE_SIZE[key]
  switch (key) {
    // fine grain: mousse, crémeux, macaron shells
    case 'grain':
      return noiseField(ctx, s, 24, 4, 7, 90, 200)
    // sponge crumb: soft noise and open holes
    case 'crumb': {
      noiseField(ctx, s, 10, 4, 3, 150, 230)
      const r = mulberry32(11)
      for (let i = 0; i < 1400; i++) {
        const x = r() * s
        const y = r() * s
        const rad = 1.5 + Math.pow(r(), 3) * 9
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
        g.addColorStop(0, 'rgba(20,20,20,0.85)')
        g.addColorStop(1, 'rgba(20,20,20,0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.ellipse(x, y, rad, rad * (0.6 + r() * 0.5), r() * Math.PI, 0, Math.PI * 2)
        ctx.fill()
      }
      return
    }
    // kadayıf strands: many thin warm threads, as a colour map and as a bump map
    case 'strands-color':
      return strands(ctx, s, true)
    case 'strands-bump':
      return strands(ctx, s, false)
  }
}
