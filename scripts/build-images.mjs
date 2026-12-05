// Image pipeline.
//  1. Seeds assets-src/images/<slot>.jpg from the brand renders (crops) or, for a missing collection/ingredient
//     slot, a drawn placeholder (`npm run specimens` renders the real 3D specimens over those).
//     Existing files are NEVER overwritten, except crops with --force, so your real photos are safe.
//  2. Builds responsive variants into public/images/ (AVIF + WebP + JPG) and src/content/imageManifest.json.
// Usage: npm run images            (add -- --force to re-crop the brand-render slots)
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import opentype from 'opentype.js'

const root = path.resolve(
  path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')),
  '..',
)
const brandDir = path.join(root, 'assets-src/brand')
const srcDir = path.join(root, 'assets-src/images')
const outDir = path.join(root, 'public/images')
const manifestPath = path.join(root, 'src/content/imageManifest.json')
const force = process.argv.includes('--force')
fs.mkdirSync(srcDir, { recursive: true })
fs.mkdirSync(outDir, { recursive: true })
fs.mkdirSync(path.dirname(manifestPath), { recursive: true })

const font = (pkg, file) => {
  const buf = fs.readFileSync(path.join(root, 'node_modules/@fontsource', pkg, 'files', file))
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
}
const mono = font('jetbrains-mono', 'jetbrains-mono-latin-400-normal.woff')
const serifItalic = font('cormorant-garamond', 'cormorant-garamond-latin-400-italic.woff')

/** text → SVG path data, anchored start|middle|end, tracking in em */
function textPath(f, text, x, y, size, { anchor = 'start', tracking = 0 } = {}) {
  const scale = size / f.unitsPerEm
  const glyphs = f.stringToGlyphs(text)
  const width = glyphs.reduce((s, g) => s + g.advanceWidth * scale + tracking * size, 0) - tracking * size
  let cx = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x
  let d = ''
  for (const g of glyphs) {
    d += g.getPath(cx, y, size).toPathData(2)
    cx += g.advanceWidth * scale + tracking * size
  }
  return d
}

// ---------- Crops from the brand renders (coordinates in source pixels) ----------
const CROPS = {
  'hero-poster': { file: 'render-03.webp', left: 0, top: 200, width: 2048, height: 1152 },
  'hero-poster-portrait': { file: 'render-03.webp', left: 330, top: 0, width: 1100, height: 2048 },
  'atelier-01': { file: 'render-04.webp', left: 0, top: 296, width: 394, height: 600 },
  'atelier-02': { file: 'render-04.webp', left: 405, top: 60, width: 390, height: 836 },
  'atelier-03': { file: 'render-06.webp', left: 380, top: 0, width: 620, height: 760 },
  'atelier-04': { file: 'render-01.webp', left: 330, top: 0, width: 1750, height: 1136 },
  'interior-wide': { file: 'render-09.webp', left: 0, top: 124, width: 1376, height: 644 },
  'brunch-table': { file: 'render-03.webp', left: 0, top: 880, width: 1500, height: 1168 },
  'visit-exterior': { file: 'render-12.webp', left: 0, top: 0, width: 1677, height: 938 },
  'og-image': { file: 'render-12.webp', left: 0, top: 24, width: 1677, height: 880, resize: [1200, 630] },
}

// ---------- Placeholders: "specimen plates" ----------
const PLACEHOLDERS = {
  'collection-01': { name: 'Croissant au beurre', tint: '#D9A85B', size: [1200, 1500] },
  'collection-02': { name: 'Pain au chocolat', tint: '#7A4430', size: [1200, 1500] },
  'collection-03': { name: 'Croissant aux amandes', tint: '#C9A46A', size: [1200, 1500] },
  'collection-04': { name: 'Simit au sésame', tint: '#A8692F', size: [1200, 1500] },
  'collection-05': { name: 'Börek feta & épinards', tint: '#7F8F5A', size: [1200, 1500] },
  'collection-06': { name: 'Baklava pistache', tint: '#9DAA7E', size: [1200, 1500] },
  'collection-07': { name: 'Künefe', tint: '#C0602E', size: [1200, 1500] },
  'collection-08': { name: 'Entremet Atelier', tint: '#C77B43', size: [1200, 1500] },
  'ingredients-01': { name: 'Farine de blé', tint: '#E8D9C0', size: [1200, 1200] },
  'ingredients-02': { name: 'Vanille de Madagascar', tint: '#8C6A3A', size: [1200, 1200] },
  'ingredients-03': { name: 'Fèves de cacao', tint: '#6B3A26', size: [1200, 1200] },
  'ingredients-04': { name: 'Beurre de baratte', tint: '#E8CF9B', size: [1200, 1200] },
}

function placeholderSvg(slot, { name, tint, size: [w, h] }, index) {
  const gold = '#C9A46A'
  const grid = []
  for (let x = 60; x < w; x += 60) grid.push(`M${x} 0V${h}`)
  for (let y = 60; y < h; y += 60) grid.push(`M0 ${y}H${w}`)
  const m = 48 // crop-mark inset
  const L = 36
  const crop = [
    `M${m} ${m + L}V${m}H${m + L}`,
    `M${w - m - L} ${m}H${w - m}V${m + L}`,
    `M${m} ${h - m - L}V${h - m}H${m + L}`,
    `M${w - m - L} ${h - m}H${w - m}V${h - m - L}`,
  ].join('')
  const cx = w / 2
  const plateY = h * 0.62
  const fig = `FIG. ${String(index).padStart(2, '0')}`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs>
  <radialGradient id="light" cx="50%" cy="8%" r="85%">
    <stop offset="0" stop-color="${tint}" stop-opacity=".55"/>
    <stop offset=".35" stop-color="#3A2418" stop-opacity=".9"/>
    <stop offset="1" stop-color="#140E0B"/>
  </radialGradient>
  <radialGradient id="plate" cx="50%" cy="40%" r="60%">
    <stop offset="0" stop-color="${tint}" stop-opacity=".55"/>
    <stop offset=".6" stop-color="${tint}" stop-opacity=".12"/>
    <stop offset="1" stop-color="${tint}" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FFE7C2" stop-opacity=".16"/>
    <stop offset="1" stop-color="#FFE7C2" stop-opacity="0"/>
  </linearGradient>
</defs>
<rect width="${w}" height="${h}" fill="#140E0B"/>
<rect width="${w}" height="${h}" fill="url(#light)"/>
<path d="M${cx - 120} 0L${cx + 120} 0L${cx + w * 0.34} ${plateY}L${cx - w * 0.34} ${plateY}Z" fill="url(#beam)"/>
<path d="${grid.join('')}" stroke="#F5EFE6" stroke-opacity=".045" stroke-width="1"/>
<ellipse cx="${cx}" cy="${plateY}" rx="${w * 0.36}" ry="${w * 0.09}" fill="url(#plate)"/>
<ellipse cx="${cx}" cy="${plateY}" rx="${w * 0.36}" ry="${w * 0.09}" fill="none" stroke="${gold}" stroke-opacity=".35" stroke-width="1.2"/>
<path d="M${cx - 18} ${h * 0.45}H${cx + 18}M${cx} ${h * 0.45 - 18}V${h * 0.45 + 18}" stroke="${gold}" stroke-opacity=".6" stroke-width="1.2"/>
<path d="${crop}" fill="none" stroke="${gold}" stroke-width="1.6"/>
<path fill="#F2E8D9" fill-opacity=".88" d="${textPath(serifItalic, name, cx, h * 0.34, w * 0.085, { anchor: 'middle' })}"/>
<g fill="${gold}">
  <path d="${textPath(mono, fig, m + 6, m + 70, 22, { tracking: 0.15 })}"/>
  <path d="${textPath(mono, `${slot}.jpg`, w - m - 6, m + 70, 22, { anchor: 'end', tracking: 0.1 })}"/>
  <path fill-opacity=".75" d="${textPath(mono, 'PLACEHOLDER - REPLACE WITH PHOTOGRAPHY', m + 6, h - m - 34, 19, { tracking: 0.15 })}"/>
  <path fill-opacity=".75" d="${textPath(mono, `${w} x ${h}`, w - m - 6, h - m - 34, 19, { anchor: 'end', tracking: 0.1 })}"/>
</g>
</svg>`
}

// ---------- 1. Seed sources ----------
let seeded = 0
for (const [slot, c] of Object.entries(CROPS)) {
  const dest = path.join(srcDir, `${slot}.jpg`)
  if (fs.existsSync(dest) && !force) continue
  let img = sharp(path.join(brandDir, c.file)).extract({
    left: c.left,
    top: c.top,
    width: c.width,
    height: c.height,
  })
  if (c.resize) img = img.resize(c.resize[0], c.resize[1], { fit: 'cover' })
  await img.modulate({ saturation: 0.94 }).jpeg({ quality: 92, mozjpeg: true }).toFile(dest)
  seeded++
}
for (const [slot, p] of Object.entries(PLACEHOLDERS)) {
  const i = Number(slot.slice(-2))
  const dest = path.join(srcDir, `${slot}.jpg`)
  // placeholders only fill a gap: never replace a photo or a specimen render, even with --force
  if (fs.existsSync(dest)) continue
  await sharp(Buffer.from(placeholderSvg(slot, p, i)))
    .jpeg({ quality: 90, mozjpeg: true })
    .toFile(dest)
  seeded++
}

// ---------- 2. Variants + manifest ----------
const WIDTHS = [480, 960, 1600]
const manifest = {}
const files = fs.readdirSync(srcDir).filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f))
for (const f of files) {
  const slot = f.replace(/\.[^.]+$/, '')
  const input = path.join(srcDir, f)
  const meta = await sharp(input).metadata()
  const widths = WIDTHS.filter((w) => w < meta.width).concat(Math.min(meta.width, 2400))
  const uniq = [...new Set(widths)]
  for (const w of uniq) {
    const base = sharp(input).resize({ width: w, withoutEnlargement: true })
    await base
      .clone()
      .avif({ quality: 52, effort: 4 })
      .toFile(path.join(outDir, `${slot}-${w}.avif`))
    await base
      .clone()
      .webp({ quality: 78 })
      .toFile(path.join(outDir, `${slot}-${w}.webp`))
  }
  const fallbackW = Math.min(meta.width, 1600)
  await sharp(input)
    .resize({ width: fallbackW, withoutEnlargement: true })
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(path.join(outDir, `${slot}.jpg`))
  manifest[slot] = { w: meta.width, h: meta.height, widths: uniq }
}
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
console.log(`seeded ${seeded} source images, built variants for ${files.length} slots`)
