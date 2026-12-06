/* global window, document */
/**
 * Screenshots every section at 1440px and 390px and reports console errors.
 *   npm run build && npm run preview   (in another terminal)
 *   npm run screenshots                 → screenshots/<viewport>/<name>.png
 * Options: BASE_URL (default http://localhost:4173), ONLY=desktop|mobile, LNG=en|ar, GL=swiftshader
 */
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const BASE = process.env.BASE_URL ?? 'http://localhost:4173'
const LANG = process.env.LANG_UI ?? process.env.LNG ?? 'en'
const OUT = path.resolve('screenshots')
const viewports = [
  { name: 'desktop', width: 1440, height: 900, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
  { name: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
].filter((v) => !process.env.ONLY || v.name === process.env.ONLY)

/** [name, selector, fraction of the section's scrollable length (0..1) or 'top'] */
const homeShots = [
  ['00-hero', null, 0],
  ['01-hero-dive', '#anatomy', -0.6],
  ['02-anatomy-start', '#anatomy', 0.08],
  ['03-anatomy-mid', '#anatomy', 0.5],
  ['04-anatomy-end', '#anatomy', 0.92],
  ['05-manifesto', '#manifesto', 'mid'],
  ['06-collection-start', '#collection', 0.02],
  ['07-collection-mid', '#collection', 0.5],
  ['08-lab-select', '#laboratory', 0.1],
  ['09-lab-craft', '#laboratory', 0.62],
  ['10-lab-finish', '#laboratory', 0.95],
  ['11-atelier', '#atelier', 'top'],
  ['12-atelier-quote', '#atelier', 'mid'],
  ['13-counter-open', '#counter', 0.02],
  ['14-counter-turn', '#counter', 0.5],
  ['15-promises', '#kind-words', 'top'],
  ['16-compose', '#compose', 'top'],
  ['17-visit', '#visit', 'top'],
  ['18-footer', 'footer', 'end'],
]

const pages = [
  ['p-collection', '/collection'],
  ['p-atelier', '/atelier'],
  ['p-composer', '/composer'],
  ['p-contact', '/contact'],
  ['p-404', '/nope'],
]

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function scrollTo(page, sel, frac) {
  await page.evaluate(
    ({ sel, frac }) => {
      const vh = window.innerHeight
      let y = 0
      if (sel) {
        const el = document.querySelector(sel)
        if (!el) return
        const top = el.getBoundingClientRect().top + window.scrollY
        const h = el.offsetHeight
        if (frac === 'top') y = top
        else if (frac === 'mid') y = top + h / 2 - vh / 2
        else if (frac === 'end') y = document.documentElement.scrollHeight - vh
        else if (frac < 0) y = top + frac * vh
        else y = top + frac * Math.max(0, h - vh)
      }
      const l = window.__lenis
      if (l) l.scrollTo(y, { immediate: true, force: true })
      else window.scrollTo(0, y)
    },
    { sel, frac },
  )
}

async function waitLoaded(page) {
  await page.waitForFunction(() => !document.documentElement.classList.contains('is-locked'), null, {
    timeout: 30000,
  })
  await wait(2600)
}

// New headless mode on the real GPU (ANGLE). Set GL=swiftshader to force software rendering (very slow).
const angle = process.platform === 'win32' ? 'd3d11' : process.platform === 'darwin' ? 'metal' : 'gl'
const browser = await chromium.launch({
  channel: 'chromium',
  args:
    process.env.GL === 'swiftshader'
      ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
      : [`--use-angle=${angle}`, '--enable-gpu', '--ignore-gpu-blocklist'],
})
const problems = []

for (const vp of viewports) {
  const dir = path.join(OUT, LANG === 'en' ? vp.name : `${vp.name}-${LANG}`)
  fs.mkdirSync(dir, { recursive: true })
  const ctx = await browser.newContext({ ...vp, viewport: { width: vp.width, height: vp.height } })
  const page = await ctx.newPage()
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning')
      problems.push(`[${vp.name}] console.${m.type()}: ${m.text()}`)
  })
  page.on('pageerror', (e) => problems.push(`[${vp.name}] pageerror: ${e.message}`))

  await page.goto(`${BASE}/?lang=${LANG}`, { waitUntil: 'networkidle' })
  await waitLoaded(page)
  for (const [name, sel, frac] of homeShots) {
    await scrollTo(page, sel, frac)
    await wait(
      name.includes('collection') ||
        name.includes('lab') ||
        name.includes('counter') ||
        name.includes('compose')
        ? 2600
        : 1600,
    )
    await page.screenshot({ path: path.join(dir, `${name}.png`) })
    console.log(`${vp.name} ${name}`)
  }
  for (const [name, url] of pages) {
    await page.goto(`${BASE}${url}?lang=${LANG}`, { waitUntil: 'networkidle' })
    await waitLoaded(page)
    await page.screenshot({ path: path.join(dir, `${name}.png`) })
    await scrollTo(page, 'main', 'mid')
    await wait(1400)
    await page.screenshot({ path: path.join(dir, `${name}-mid.png`) })
    console.log(`${vp.name} ${name}`)
  }
  await ctx.close()
}
await browser.close()

const filtered = problems.filter(
  (p) => !/GPU stall|swiftshader|WebGL: INVALID|Automatic fallback to software/i.test(p),
)
if (filtered.length) {
  console.log(`\n${filtered.length} console problem(s):`)
  for (const p of [...new Set(filtered)]) console.log('  ' + p)
} else console.log('\nNo console errors.')
