/* global window, document, requestAnimationFrame */
/**
 * Lab performance check in a real-GPU Chromium, with Lighthouse-like throttling.
 *   npm run build && npm run preview     (in another terminal)
 *   npm run perf                          → a table per page and profile
 * Options: BASE_URL (default http://localhost:4173), PAGES=home,collection,composer, ONLY=mobile|desktop, TASKS=1
 *
 * Profiles: "mobile" = 390×844, 4× CPU slowdown, 150 ms RTT, 1.6 Mbps down (Lighthouse's mobile defaults);
 *           "desktop" = 1440×900, no CPU slowdown, 40 ms RTT, 10 Mbps.
 * Metrics: FCP, LCP, CLS, total blocking time (long tasks past 50 ms until the page is ready), the time the
 * preloader releases the page ("ready"), and bytes transferred by type.
 */
import { chromium } from 'playwright'

const BASE = process.env.BASE_URL ?? 'http://localhost:4173'
// route names without the leading slash (Git Bash rewrites "/x" in env vars into Windows paths); "home" is "/"
const PAGES = (process.env.PAGES ?? 'home,collection,composer')
  .split(',')
  .map((p) => (p === 'home' ? '/' : `/${p.replace(/^\/+/, '')}`))
const PROFILES = [
  {
    name: 'mobile',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    cpu: 4,
    net: { latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 },
  },
  {
    name: 'desktop',
    viewport: { width: 1440, height: 900 },
    isMobile: false,
    hasTouch: false,
    deviceScaleFactor: 1,
    cpu: 1,
    net: { latency: 40, downloadThroughput: (10 * 1024 * 1024) / 8, uploadThroughput: (5 * 1024 * 1024) / 8 },
  },
].filter((p) => !process.env.ONLY || p.name === process.env.ONLY)

const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
})

const rows = []
for (const prof of PROFILES) {
  for (const route of PAGES) {
    const ctx = await browser.newContext({
      viewport: prof.viewport,
      isMobile: prof.isMobile,
      hasTouch: prof.hasTouch,
      deviceScaleFactor: prof.deviceScaleFactor,
      locale: 'en-US',
    })
    const page = await ctx.newPage()
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Network.enable')
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    await cdp.send('Network.emulateNetworkConditions', { offline: false, ...prof.net })
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: prof.cpu })

    const bytes = { js: 0, css: 0, font: 0, img: 0, other: 0 }
    let requests = 0
    const types = new Map()
    cdp.on('Network.responseReceived', (e) => types.set(e.requestId, e.type))
    cdp.on('Network.loadingFinished', (e) => {
      requests++
      const t = types.get(e.requestId)
      const k =
        t === 'Script'
          ? 'js'
          : t === 'Stylesheet'
            ? 'css'
            : t === 'Font'
              ? 'font'
              : t === 'Image'
                ? 'img'
                : 'other'
      bytes[k] += e.encodedDataLength
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))

    await page.addInitScript(() => {
      window.__perf = { lcp: 0, cls: 0, tbt: 0, fcp: 0, ready: 0, tasks: [], js: 0 }
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) window.__perf.lcp = e.startTime
      }).observe({ type: 'largest-contentful-paint', buffered: true })
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) if (!e.hadRecentInput) window.__perf.cls += e.value
      }).observe({ type: 'layout-shift', buffered: true })
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) {
          if (!window.__perf.ready) window.__perf.tbt += Math.max(0, e.duration - 50)
          window.__perf.tasks.push([Math.round(e.startTime), Math.round(e.duration)])
        }
      }).observe({ type: 'longtask', buffered: true })
      new PerformanceObserver((l) => {
        for (const e of l.getEntries())
          if (e.name === 'first-contentful-paint') window.__perf.fcp = e.startTime
      }).observe({ type: 'paint', buffered: true })
      // "ready": the preloader appeared and has since left the DOM
      let seen = false
      const check = () => {
        const p = document.querySelector('[role="progressbar"]')
        if (p) seen = true
        if (seen && !p) window.__perf.ready = performance.now()
        else requestAnimationFrame(check)
      }
      requestAnimationFrame(check)
    })

    await page.goto(BASE + route, { waitUntil: 'load', timeout: 120_000 })
    await page.waitForFunction(() => window.__perf.ready > 0, null, { timeout: 120_000 }).catch(() => {})
    await page.waitForTimeout(1500)
    const m = await page.evaluate(() => {
      const js = performance
        .getEntriesByType('resource')
        .filter((r) => r.initiatorType === 'script' || r.name.endsWith('.js'))
        .reduce((a, r) => Math.max(a, r.responseEnd), 0)
      const marks = performance
        .getEntriesByType('mark')
        .filter((m) => /^(loader|preloader):/.test(m.name))
        .map((m) => `${m.name.split(':')[1]} ${(m.startTime / 1000).toFixed(1)}s`)
      return { ...window.__perf, js, marks }
    })
    if (process.env.TASKS) console.log(prof.name, route, 'marks:', m.marks.join(', '))
    if (process.env.TASKS)
      console.log(
        prof.name,
        route,
        'last JS byte',
        Math.round(m.js),
        'ms; long tasks',
        JSON.stringify(m.tasks.filter((t) => t[1] > 150)),
      )
    rows.push({
      profile: prof.name,
      page: route,
      'FCP s': (m.fcp / 1000).toFixed(2),
      'LCP s': (m.lcp / 1000).toFixed(2),
      'ready s': m.ready ? (m.ready / 1000).toFixed(2) : 'timeout',
      'TBT ms': Math.round(m.tbt),
      CLS: m.cls.toFixed(3),
      'JS KB': Math.round(bytes.js / 1024),
      'CSS KB': Math.round(bytes.css / 1024),
      'font KB': Math.round(bytes.font / 1024),
      'img KB': Math.round(bytes.img / 1024),
      req: requests,
      errors: errors.length,
    })
    await ctx.close()
  }
}
await browser.close()
console.table(rows)
