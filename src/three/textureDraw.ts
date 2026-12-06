/**
 * Drawing code for the procedural textures, free of three.js and the DOM so it runs both in the texture worker
 * (OffscreenCanvas) and, as a fallback, on the main thread.
 */
import { mulberry32 } from './math'

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export type TextureKey =
  'grain' | 'crumb' | 'strands-color' | 'strands-bump' | 'honeycomb-color' | 'honeycomb-bump'

export const TEXTURE_SIZE: Record<TextureKey, number> = {
  grain: 256,
  crumb: 512,
  'strands-color': 512,
  'strands-bump': 512,
  'honeycomb-color': 1024,
  'honeycomb-bump': 1024,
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

/**
 * The cut face of a croissant ("alvéolage"), seen when it is sliced open: a creamy crumb crossed by faint
 * lamination lines, with open cells stretched along the layers, deep and golden inside, and the crust at both
 * edges. x runs along the croissant (tiles horizontally), y across the cut, from one crust to the other.
 */
function honeycomb(ctx: Ctx, s: number, color: boolean) {
  const fbm = periodicFbm(21)
  const r = mulberry32(17)
  const C = color
    ? {
        crumb: '#f3e0b4',
        blotch: 'rgba(236,200,138,0.35)',
        line: 'rgba(186,124,58,0.3)',
        rim: 'rgba(226,178,112,0.95)',
        mid: 'rgba(190,128,62,0.95)',
        core: 'rgba(122,70,28,0.95)',
        lip: 'rgba(255,249,230,0.75)',
        pore: 'rgba(168,108,50,0.5)',
        crust: '#8a451a',
        crustLight: '#c27631',
      }
    : {
        crumb: '#d4d4d4',
        blotch: 'rgba(190,190,190,0.3)',
        line: 'rgba(60,60,60,0.35)',
        rim: 'rgba(120,120,120,1)',
        mid: 'rgba(60,60,60,1)',
        core: 'rgba(8,8,8,1)',
        lip: 'rgba(255,255,255,0.8)',
        pore: 'rgba(40,40,40,0.7)',
        crust: '#8a8a8a',
        crustLight: '#a8a8a8',
      }
  const wrap = (x: number) => ((x % s) + s) % s
  const OFFSETS = [-s, 0, s]
  ctx.fillStyle = C.crumb
  ctx.fillRect(0, 0, s, s)

  // soft variation in the crumb
  for (let i = 0; i < 140; i++) {
    const x = r() * s
    const y = r() * s
    const rad = (0.03 + r() * 0.08) * s
    for (const ox of OFFSETS) {
      const g = ctx.createRadialGradient(x + ox, y, 0, x + ox, y, rad)
      g.addColorStop(0, C.blotch)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(x + ox - rad, y - rad, rad * 2, rad * 2)
    }
  }

  const edge = 0.06 * s
  const N = 9
  const step = 6
  // lamination lines: wavy, periodic along x so the texture tiles
  const lines = Array.from({ length: N }, (_, k) => {
    const base = edge + (k * (s - 2 * edge)) / (N - 1)
    const freq = 1 + (k % 3)
    const phase = r() * Math.PI * 2
    const amp = (0.008 + r() * 0.014) * s
    return (x: number) =>
      base +
      Math.sin((Math.PI * 2 * freq * x) / s + phase) * amp +
      (fbm(wrap(x) / s, 0.05 + k * 0.11, 5, 3) - 0.47) * 0.05 * s
  })
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = C.line
  for (const y of lines.slice(1, -1)) {
    ctx.lineWidth = s * (0.002 + r() * 0.002)
    ctx.beginPath()
    for (let x = 0; x <= s; x += step) ctx.lineTo(x, y(x))
    ctx.stroke()
  }

  // an open cell: an irregular lens leaning with the layers, darker toward its depth, its lower wall lit
  const cell = (cx: number, cy: number, len: number, h: number, ang: number, seed: number) => {
    const wob = (a: number) => 0.74 + 0.5 * fbm(0.5 + Math.cos(a) * 0.1, wrap(seed * s) / s, 6, 2)
    for (const ox of OFFSETS) {
      if (cx + ox < -len || cx + ox > s + len) continue
      ctx.save()
      ctx.translate(cx + ox, cy)
      ctx.rotate(ang)
      ctx.beginPath()
      for (let i = 0; i <= 28; i++) {
        const a = (i / 28) * Math.PI * 2
        const w = wob(a)
        ctx.lineTo(Math.cos(a) * (len / 2) * w, Math.sin(a) * (h / 2) * w)
      }
      ctx.closePath()
      ctx.scale(1, h / len)
      const g = ctx.createRadialGradient(0, -len * 0.12, 0, 0, 0, len * 0.55)
      g.addColorStop(0, C.core)
      g.addColorStop(0.5, C.mid)
      g.addColorStop(1, C.rim)
      ctx.fillStyle = g
      ctx.fill()
      ctx.restore()
      ctx.save()
      ctx.translate(cx + ox, cy)
      ctx.rotate(ang)
      ctx.beginPath()
      for (let i = 0; i <= 14; i++) {
        const a = Math.PI * (0.15 + (0.7 * i) / 14)
        const w = wob(a)
        ctx.lineTo(Math.cos(a) * (len / 2) * w, Math.sin(a) * (h / 2) * w)
      }
      ctx.strokeStyle = C.lip
      ctx.lineWidth = Math.max(1, h * 0.09)
      ctx.stroke()
      ctx.restore()
    }
  }

  // the cells sit between the lamination lines, long and flat, more of them toward the middle of the cut
  for (let k = 0; k < N - 1; k++) {
    const middle = 1 - Math.abs((k + 0.5) / (N - 1) - 0.5) * 2
    const n = 5 + Math.floor(r() * 4 + middle * 6)
    for (let i = 0; i < n; i++) {
      const x = r() * s
      const a = lines[k](x)
      const b = lines[k + 1](x)
      const gap = b - a
      const cy = a + gap * (0.3 + r() * 0.4)
      const h = gap * (0.22 + Math.pow(r(), 1.5) * (0.35 + middle * 0.25))
      const len = Math.min(0.2 * s, h * (2 + r() * 3.5))
      const slope = (lines[k](x + 8) - lines[k](x - 8)) / 16
      cell(x, cy, len, h, Math.atan(slope) + (r() - 0.5) * 0.15, r())
    }
  }
  // small round pores everywhere in the crumb
  ctx.fillStyle = C.pore
  for (let i = 0; i < 1600; i++) {
    const x = r() * s
    const y = edge + r() * (s - 2 * edge)
    const rad = (0.0015 + Math.pow(r(), 2) * 0.006) * s
    ctx.beginPath()
    ctx.ellipse(x, y, rad * (1.4 + r()), rad, (r() - 0.5) * 0.4, 0, Math.PI * 2)
    ctx.fill()
  }

  // crust at both edges, with a ragged inner border
  for (const top of [true, false]) {
    const g = ctx.createLinearGradient(0, top ? 0 : s, 0, top ? edge : s - edge)
    g.addColorStop(0, C.crust)
    g.addColorStop(1, C.crustLight)
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(0, top ? 0 : s)
    for (let x = 0; x <= s; x += step) {
      const d = edge * (0.55 + 0.6 * fbm(x / s, top ? 0.9 : 0.1, 12, 2))
      ctx.lineTo(x, top ? d : s - d)
    }
    ctx.lineTo(s, top ? 0 : s)
    ctx.closePath()
    ctx.fill()
  }

  // fine speckle: flour, tiny bubbles
  for (let i = 0; i < 5000; i++) {
    const light = r() > 0.5
    ctx.fillStyle = light ? 'rgba(255,250,235,0.16)' : 'rgba(60,30,10,0.14)'
    ctx.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 1.5)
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
    case 'honeycomb-color':
      return honeycomb(ctx, s, true)
    case 'honeycomb-bump':
      return honeycomb(ctx, s, false)
  }
}
