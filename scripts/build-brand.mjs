// Builds the Bakeology wordmark + seal as pure SVG paths (no font dependency) and the favicon set.
// Usage: npm run brand
import fs from 'node:fs'
import path from 'node:path'
import opentype from 'opentype.js'
import sharp from 'sharp'

const root = path.resolve(
  path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')),
  '..',
)
const fontDir = path.join(root, 'node_modules/@fontsource/cormorant-garamond/files')
const outPublic = path.join(root, 'public')
const outLogo = path.join(outPublic, 'logo')
const outTs = path.join(root, 'src/components/logo/logoPaths.ts')
fs.mkdirSync(outLogo, { recursive: true })
fs.mkdirSync(path.dirname(outTs), { recursive: true })

const loadFont = (file) => {
  const buf = fs.readFileSync(path.join(fontDir, file))
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
}
const serif500 = loadFont('cormorant-garamond-latin-500-normal.woff')
const serif600 = loadFont('cormorant-garamond-latin-600-normal.woff')

const BRAND = 'BAKEOLOGY'
const r2 = (n) => Math.round(n * 100) / 100

/** Lay out text glyph by glyph with tracking (em fraction) and kerning. */
function layout(font, text, size, tracking = 0) {
  const scale = size / font.unitsPerEm
  const p = new opentype.Path()
  let x = 0
  const glyphs = font.stringToGlyphs(text)
  glyphs.forEach((g, i) => {
    const gp = g.getPath(x, 0, size)
    p.extend(gp)
    x += g.advanceWidth * scale
    if (i < glyphs.length - 1) x += font.getKerningValue(g, glyphs[i + 1]) * scale + tracking * size
  })
  return { path: p, width: x }
}

/** Transform every point of an opentype path. */
function transformPath(p, fn) {
  const out = new opentype.Path()
  for (const c of p.commands) {
    const n = { ...c }
    if ('x' in c) [n.x, n.y] = fn(c.x, c.y)
    if ('x1' in c) [n.x1, n.y1] = fn(c.x1, c.y1)
    if ('x2' in c) [n.x2, n.y2] = fn(c.x2, c.y2)
    out.commands.push(n)
  }
  return out
}

// ---------- Wordmark ----------
const wm = layout(serif500, BRAND, 100, 0.16)
const wmBox = wm.path.getBoundingBox()
const wmPad = 2
const wmView = [
  r2(wmBox.x1 - wmPad),
  r2(wmBox.y1 - wmPad),
  r2(wmBox.x2 - wmBox.x1 + wmPad * 2),
  r2(wmBox.y2 - wmBox.y1 + wmPad * 2),
]
const wordmarkD = wm.path.toPathData(2)

// ---------- Seal (viewBox 0 0 200 200) ----------
const C = 100
const ringText = 'BAKEOLOGY  ·  THE SCIENCE OF BAKING  ·  '
const ringSize = 12.5
const ringR = 78 // baseline radius
const ringFont = serif600
// tracking is fitted below so the text closes the circle exactly
const circumference = 2 * Math.PI * ringR
const scaleRing = ringSize / ringFont.unitsPerEm
const ringGlyphs = ringFont.stringToGlyphs(ringText)
const rawWidth = ringGlyphs.reduce((s, g) => s + g.advanceWidth * scaleRing, 0)
const extra = (circumference - rawWidth) / ringGlyphs.length
const ringPath = new opentype.Path()
// centre the brand name at 12 o'clock
const firstWord =
  ringGlyphs.slice(0, BRAND.length).reduce((s, g) => s + g.advanceWidth * scaleRing + extra, 0) - extra
let arc = -firstWord / 2
for (const g of ringGlyphs) {
  const w = g.advanceWidth * scaleRing
  const mid = arc + w / 2
  const theta = (mid / circumference) * Math.PI * 2 - Math.PI / 2
  const gp = g.getPath(-w / 2, 0, ringSize)
  const rot = theta + Math.PI / 2
  const cos = Math.cos(rot)
  const sin = Math.sin(rot)
  const t = transformPath(gp, (x, y) => {
    const yy = y - ringR
    return [C + x * cos - yy * sin, C + x * sin + yy * cos]
  })
  ringPath.extend(t)
  arc += w + extra
}
const ringD = ringPath.toPathData(2)

// tick marks between r=90 and r=94 (every 6th longer) — the "measurement" ring
let ticks = ''
for (let i = 0; i < 120; i++) {
  const a = (i / 120) * Math.PI * 2
  const long = i % 10 === 0
  const r1 = long ? 88.5 : 90.5
  const rr = 93
  const x1 = C + Math.cos(a) * r1
  const y1 = C + Math.sin(a) * r1
  const x2 = C + Math.cos(a) * rr
  const y2 = C + Math.sin(a) * rr
  ticks += `M${r2(x1)} ${r2(y1)}L${r2(x2)} ${r2(y2)}`
}

// shield (brand mark): square with a large rounded bottom-left corner
const sx = 74
const sy = 70
const sw = 52
const sh = 60
const sr = 22
const shieldD = `M${sx} ${sy}H${sx + sw}V${sy + sh}H${sx + sr}A${sr} ${sr} 0 0 1 ${sx} ${sy + sh - sr}Z`

// B glyph centred in the shield
const bLay = layout(serif600, 'B', 50, 0)
const bBox = bLay.path.getBoundingBox()
const bW = bBox.x2 - bBox.x1
const bH = bBox.y2 - bBox.y1
const bCx = sx + sw / 2 + 1
const bCy = sy + sh / 2 - 3
const bPath = transformPath(bLay.path, (x, y) => [x - bBox.x1 - bW / 2 + bCx, y - bBox.y1 - bH / 2 + bCy])
const bD = bPath.toPathData(2)
const dropCy = r2(bCy + bH / 2 + 6.5)

const seal = { ringD, ticks, shieldD, bD, drop: { cx: bCx, cy: dropCy, r: 2.4 } }

// ---------- Colors ----------
const palettes = {
  gold: { fill: 'url(#bk-gold)', stroke: 'url(#bk-gold)', bg: null },
  cream: { fill: '#F2E8D9', stroke: '#F2E8D9', bg: null },
  dark: { fill: '#1A1310', stroke: '#1A1310', bg: null },
}
const goldDefs = `<defs><linearGradient id="bk-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E8CF9B"/><stop offset=".45" stop-color="#C9A46A"/><stop offset="1" stop-color="#9C7A43"/></linearGradient></defs>`

function wordmarkSvg(variant) {
  const p = palettes[variant]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${wmView.join(' ')}" role="img" aria-label="Bakeology">${variant === 'gold' ? goldDefs : ''}<path fill="${p.fill}" d="${wordmarkD}"/></svg>\n`
}
function sealSvg(variant) {
  const p = palettes[variant]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="Bakeology seal">${variant === 'gold' ? goldDefs : ''}<g fill="none" stroke="${p.stroke}"><circle cx="100" cy="100" r="97" stroke-width="1.1"/><circle cx="100" cy="100" r="66" stroke-width=".7"/><path d="${ticks}" stroke-width=".6"/><path d="${shieldD}" stroke-width="1.3"/></g><g fill="${p.fill}"><path d="${ringD}"/><path d="${bD}"/><circle cx="${seal.drop.cx}" cy="${seal.drop.cy}" r="${seal.drop.r}"/></g></svg>\n`
}
for (const v of Object.keys(palettes)) {
  fs.writeFileSync(path.join(outLogo, `bakeology-wordmark-${v}.svg`), wordmarkSvg(v))
  fs.writeFileSync(path.join(outLogo, `bakeology-seal-${v}.svg`), sealSvg(v))
}

// ---------- Favicons ----------
const favB = layout(serif600, 'B', 40, 0)
const fb = favB.path.getBoundingBox()
const favBPath = transformPath(favB.path, (x, y) => [
  x - fb.x1 - (fb.x2 - fb.x1) / 2 + 32.5,
  y - fb.y1 - (fb.y2 - fb.y1) / 2 + 31,
])
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${goldDefs}<rect width="64" height="64" rx="14" fill="#140E0B"/><circle cx="32" cy="32" r="25" fill="none" stroke="url(#bk-gold)" stroke-width="1.4"/><path fill="url(#bk-gold)" d="${favBPath.toPathData(2)}"/></svg>\n`
fs.writeFileSync(path.join(outPublic, 'favicon.svg'), favicon)
const favBuf = Buffer.from(favicon)
await sharp(favBuf, { density: 600 }).resize(32, 32).png().toFile(path.join(outPublic, 'favicon-32.png'))
await sharp(favBuf, { density: 600 })
  .resize(180, 180)
  .flatten({ background: '#140E0B' })
  .png()
  .toFile(path.join(outPublic, 'apple-touch-icon.png'))
await sharp(favBuf, { density: 600 }).resize(192, 192).png().toFile(path.join(outPublic, 'icon-192.png'))
await sharp(favBuf, { density: 600 }).resize(512, 512).png().toFile(path.join(outPublic, 'icon-512.png'))

// ---------- TS module for inline React logo ----------
const ts = `// AUTO-GENERATED by scripts/build-brand.mjs — do not edit by hand.
export const WORDMARK = { d: ${JSON.stringify(wordmarkD)}, viewBox: ${JSON.stringify(wmView.join(' '))} } as const
export const SEAL = ${JSON.stringify(seal, null, 2)} as const
`
fs.writeFileSync(outTs, ts)
console.log('brand assets written:', { wordmarkView: wmView, ringGlyphs: ringGlyphs.length })
