/* global window */
/**
 * Renders the procedural product specimens (src/dev/specimens) into assets-src/images/<slot>.jpg, so the
 * collection and ingredient slots show the actual products until real photography arrives.
 *
 *   npm run specimens                 renders every slot that is missing or still a previous specimen render
 *   npm run specimens -- --force      re-renders every slot, replacing whatever is there
 *   npm run specimens -- collection-04 ingredients-02   only these slots
 *   then: npm run images              (builds the AVIF/WebP/JPG variants the site uses)
 *
 * A real photo dropped into assets-src/images is never overwritten without --force: the script only replaces
 * files whose hash it recorded itself in assets-src/images/.specimens.json.
 */
import { createServer } from 'vite'
import { chromium } from 'playwright'
import sharp from 'sharp'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const OUT = path.resolve('assets-src/images')
const LEDGER = path.join(OUT, '.specimens.json')
const force = process.argv.includes('--force')
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'))

/** slot → [specimen id, backdrop tint, square] */
const SLOTS = {
  'collection-01': ['croissant', '#D9A85B', false],
  'collection-02': ['painChocolat', '#7A4430', false],
  'collection-03': ['amande', '#C9A46A', false],
  'collection-04': ['simit', '#A8692F', false],
  'collection-05': ['borek', '#7F8F5A', false],
  'collection-06': ['baklava', '#9DAA7E', false],
  'collection-07': ['kunefe', '#C0602E', false],
  'collection-08': ['entremet', '#C77B43', false],
  'ingredients-01': ['flour', '#E8D9C0', true],
  'ingredients-02': ['vanilla', '#8C6A3A', true],
  'ingredients-03': ['cocoa', '#6B3A26', true],
  'ingredients-04': ['butter', '#E8CF9B', true],
}

const hash = (file) => crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex')
const ledger = fs.existsSync(LEDGER) ? JSON.parse(fs.readFileSync(LEDGER, 'utf8')) : {}

const todo = Object.entries(SLOTS).filter(([slot]) => {
  if (only.length && !only.includes(slot)) return false
  const dest = path.join(OUT, `${slot}.jpg`)
  if (force || !fs.existsSync(dest)) return true
  if (ledger[slot] === hash(dest)) return true
  console.log(
    `skip ${slot}: assets-src/images/${slot}.jpg is not a specimen render (use --force to replace it)`,
  )
  return false
})
if (!todo.length) {
  console.log('Nothing to render.')
  process.exit(0)
}

fs.mkdirSync(OUT, { recursive: true })
const server = await createServer({ server: { port: 5199, strictPort: false }, logLevel: 'warn' })
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')

// a real GPU (ANGLE on D3D11 on Windows); SwiftShader is far too slow for 2048px shadow maps
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})

let failed = 0
try {
  for (const [slot, [id, tint, square]] of todo) {
    const page = await browser.newPage({
      viewport: { width: 600, height: square ? 600 : 750 },
      deviceScaleFactor: 2,
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    const url = `${base}/specimens.html?id=${id}&tint=${encodeURIComponent(tint)}${square ? '&square=1' : ''}`
    try {
      await page.goto(url, { waitUntil: 'load' })
      await page.waitForFunction(() => window.__specimenReady === true, null, { timeout: 60_000 })
      const png = await page.locator('canvas').screenshot({ type: 'png' })
      const dest = path.join(OUT, `${slot}.jpg`)
      await sharp(png).jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(dest)
      ledger[slot] = hash(dest)
      console.log(`✓ ${slot}  ${id}${errors.length ? `  (console: ${errors.join(' | ')})` : ''}`)
    } catch (e) {
      failed++
      console.error(`✗ ${slot}  ${id}: ${e.message}${errors.length ? `\n  ${errors.join('\n  ')}` : ''}`)
    }
    await page.close()
  }
} finally {
  fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + '\n')
  await browser.close()
  await server.close()
}
console.log(failed ? `${failed} failed.` : 'Done. Run `npm run images` to rebuild the site variants.')
process.exit(failed ? 1 : 0)
