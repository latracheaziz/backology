import * as THREE from 'three'
import { mulberry32 } from '../math'
import type { SocialId } from '@/content/social'
import { bonbonPaint, socialMarks } from '@/content/socialMarks'
import { WORDMARK } from '@/components/logo/logoPaths'

/*
 * Painted textures for the contact page's box of bonbons, drawn once on canvases.
 * Each returns a colour map and a "surface" map read by the material twice: green = roughness, blue = metalness
 * (three.js reads those channels), so the gold leaf and lustre paint are metal while the chocolate stays glossy.
 */

const GOLD = ['#f6e4b5', '#e2c486', '#b98d4d']

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function seedOf(id: string) {
  let h = 7
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return h
}

function goldFill(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  GOLD.forEach((c, i) => g.addColorStop(i / (GOLD.length - 1), c))
  return g
}

/** rgb for the surface map: roughness in green, metalness in blue. */
const surface = (rough: number, metal: number) =>
  `rgb(0, ${Math.round(rough * 255)}, ${Math.round(metal * 255)})`

const SIZE = 512

/**
 * The top of a bonbon, seen from above (the dome's UVs are a projection from the top: the canvas centre is the
 * crown, its edge the foot). Coloured cocoa butter is brushed around the shoulder; the crown is a chocolate
 * medallion carrying the network's mark in gold leaf.
 */
export function bonbonTextures(id: SocialId) {
  const S = SIZE
  const C = S / 2
  const color = canvas(S, S)
  const surf = canvas(S, S)
  const g = color.getContext('2d')!
  const m = surf.getContext('2d')!
  const r = mulberry32(seedOf(id))
  const { colors, lustre } = bonbonPaint[id]

  // tempered chocolate shell
  const shell = g.createRadialGradient(C * 0.9, C * 0.85, 0, C, C, C)
  shell.addColorStop(0, '#3b2214')
  shell.addColorStop(1, '#1c0e07')
  g.fillStyle = shell
  g.fillRect(0, 0, S, S)
  m.fillStyle = surface(0.16, 0)
  m.fillRect(0, 0, S, S)

  const both = (draw: (ctx: CanvasRenderingContext2D, onSurface: boolean) => void) => {
    draw(g, false)
    if (lustre) draw(m, true)
  }

  // Instagram's own gradient, airbrushed as a ring
  if (id === 'instagram' && 'createConicGradient' in g) {
    const ring = g.createConicGradient(-Math.PI / 2, C, C)
    colors.forEach((c, i) => ring.addColorStop(i / colors.length, c))
    ring.addColorStop(1, colors[0])
    g.save()
    g.filter = 'blur(6px)'
    g.globalAlpha = 0.9
    g.lineWidth = C * 0.4
    g.strokeStyle = ring
    g.beginPath()
    g.arc(C, C, C * 0.73, 0, Math.PI * 2)
    g.stroke()
    g.restore()
  }

  // brushed strokes of coloured cocoa butter around the shoulder
  const strokes = Array.from({ length: colors.length * 3 }, (_, i) => ({
    color: colors[i % colors.length],
    radius: C * (0.55 + r() * 0.38),
    start: r() * Math.PI * 2,
    sweep: 0.5 + r() * 1.8,
    width: S * (0.025 + r() * 0.06),
    alpha: 0.7 + r() * 0.3,
  }))
  both((ctx, onSurface) => {
    ctx.save()
    ctx.lineCap = 'round'
    ctx.filter = 'blur(1.5px)'
    for (const s of strokes) {
      ctx.globalAlpha = s.alpha
      ctx.strokeStyle = onSurface ? surface(0.22, 0.85) : s.color
      ctx.lineWidth = s.width
      ctx.beginPath()
      ctx.arc(C, C, s.radius, s.start, s.start + s.sweep)
      ctx.stroke()
    }
    ctx.restore()
  })

  // a fine splatter flicked across it
  const dots = Array.from({ length: 70 }, () => {
    const a = r() * Math.PI * 2
    const d = C * (0.52 + r() * 0.46)
    return {
      x: C + Math.cos(a) * d,
      y: C + Math.sin(a) * d,
      s: S * (0.002 + r() * 0.01),
      c: colors[(r() * colors.length) | 0],
    }
  })
  both((ctx, onSurface) => {
    for (const d of dots) {
      ctx.fillStyle = onSurface ? surface(0.22, 0.85) : d.c
      ctx.beginPath()
      ctx.arc(d.x, d.y, d.s, 0, Math.PI * 2)
      ctx.fill()
    }
  })

  // the crown: a chocolate medallion inside a gold filet
  const med = C * 0.45
  const crown = g.createRadialGradient(C * 0.92, C * 0.9, 0, C, C, med)
  crown.addColorStop(0, '#36200f')
  crown.addColorStop(1, '#241208')
  g.fillStyle = crown
  g.beginPath()
  g.arc(C, C, med, 0, Math.PI * 2)
  g.fill()
  m.fillStyle = surface(0.14, 0)
  m.beginPath()
  m.arc(C, C, med, 0, Math.PI * 2)
  m.fill()
  g.strokeStyle = goldFill(g, C - med, C - med, C + med, C + med)
  g.lineWidth = S * 0.007
  g.beginPath()
  g.arc(C, C, med, 0, Math.PI * 2)
  g.stroke()
  m.strokeStyle = surface(0.32, 1)
  m.lineWidth = S * 0.007
  m.beginPath()
  m.arc(C, C, med, 0, Math.PI * 2)
  m.stroke()

  // the mark, in gold leaf
  const mark = new Path2D(socialMarks[id].path)
  const box = med * 1.16
  const place = (ctx: CanvasRenderingContext2D) => {
    ctx.translate(C - box / 2, C - box / 2)
    ctx.scale(box / 24, box / 24)
  }
  g.save()
  g.shadowColor = 'rgba(0,0,0,.55)'
  g.shadowBlur = 6
  g.shadowOffsetY = 2
  place(g)
  g.fillStyle = goldFill(g, 0, 0, 24, 24)
  g.fill(mark)
  g.restore()
  m.save()
  place(m)
  m.fillStyle = surface(0.3, 1)
  m.fill(mark)
  m.restore()

  return { map: toTexture(color, true), surface: toTexture(surf, false) }
}

/** The lid: dark lacquered card, a double gold filet and the wordmark in gold foil. */
export function lidTextures(aspect: number) {
  const w = 1024
  const h = Math.round(w / aspect)
  const color = canvas(w, h)
  const surf = canvas(w, h)
  const g = color.getContext('2d')!
  const m = surf.getContext('2d')!
  const r = mulberry32(11)

  g.fillStyle = '#17100c'
  g.fillRect(0, 0, w, h)
  // a faint paper grain
  g.globalAlpha = 0.05
  for (let i = 0; i < 900; i++) {
    g.fillStyle = r() < 0.5 ? '#000' : '#5a4030'
    g.fillRect(r() * w, r() * h, 1 + r() * 3, 1)
  }
  g.globalAlpha = 1
  m.fillStyle = surface(0.5, 0)
  m.fillRect(0, 0, w, h)

  const frame = (ctx: CanvasRenderingContext2D, style: string | CanvasGradient) => {
    ctx.strokeStyle = style
    ctx.lineWidth = 3
    ctx.strokeRect(34, 34, w - 68, h - 68)
    ctx.lineWidth = 1.2
    ctx.strokeRect(46, 46, w - 92, h - 92)
  }
  frame(g, goldFill(g, 0, 0, w, h))
  frame(m, surface(0.35, 1))

  const [vx, vy, vw, vh] = WORDMARK.viewBox.split(' ').map(Number)
  const word = new Path2D(WORDMARK.d)
  // wider on the tall lid of the phone layout, where the card is narrow
  const ww = w * (aspect < 1 ? 0.8 : 0.56)
  const k = ww / vw
  const place = (ctx: CanvasRenderingContext2D) => {
    ctx.translate((w - ww) / 2, h / 2 - (vh * k) / 2)
    ctx.scale(k, k)
    ctx.translate(-vx, -vy)
  }
  g.save()
  place(g)
  g.fillStyle = goldFill(g, vx, vy, vx + vw, vy + vh)
  g.fill(word)
  g.restore()
  m.save()
  place(m)
  m.fillStyle = surface(0.3, 1)
  m.fill(word)
  m.restore()

  return { map: toTexture(color, true), surface: toTexture(surf, false) }
}

function toTexture(c: HTMLCanvasElement, srgb: boolean) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
