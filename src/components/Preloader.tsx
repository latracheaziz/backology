import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { gsap } from '@/lib/gsap'
import { loader } from '@/lib/loader'
import { ui } from '@/lib/store'
import { lockScroll } from '@/lib/scroll'
import { prefersReducedMotion } from '@/lib/device'
import { Seal } from './Logo'

/**
 * The full ceremony (seal drawn line by line, knife cut) plays once per visit. Reloads and pages opened later in
 * the session get a short version that leaves as soon as loading is done. Read once at module load (StrictMode
 * runs effects twice in development).
 */
/** Latest moment (from navigation start) the preloader waits for the 3D stage before opening the page anyway. */
const SOFT_AT_MS = 5500

const RETURNING = (() => {
  try {
    const seen = sessionStorage.getItem('bk-intro') === '1'
    sessionStorage.setItem('bk-intro', '1')
    return seen
  } catch {
    return false
  }
})()

/**
 * Black screen → the seal draws itself → counter follows real loading progress → a gold knife line
 * crosses the screen and the two halves part like a cake being cut.
 * The content is rendered twice, each copy clipped to one half, so the seal splits along the cut.
 */
export function Preloader() {
  const { t } = useTranslation()
  const root = useRef<HTMLDivElement>(null)
  const [gone, setGone] = useState(false)

  // layout effect: the seal is hidden and the static boot screen (index.html) swapped out before the first paint
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    document.getElementById('boot')?.remove()
    lockScroll(true)
    const reduced = prefersReducedMotion()
    const returning = RETURNING
    const q = gsap.utils.selector(el)
    const counters = q('[data-counter]')
    const bars = q('[data-bar]')
    const start = performance.now()
    // The ceremony lasts until 2.1 s after navigation, and at least 1.2 s once mounted. On a slow phone React
    // mounts late (the boot screen in index.html has been showing meanwhile), so the seal draws faster.
    const late = start > 1500
    const MIN_MS = reduced ? 400 : returning ? 250 : Math.max(1200, 2100 - start)
    let shown = 0
    let raf = 0
    let exiting = false

    const ctx = gsap.context(() => {
      if (reduced) return
      if (returning) {
        gsap.from(q('svg'), { opacity: 0, duration: 0.35, ease: 'power2.out' })
        return
      }
      gsap.set(q('[data-part="outer"], [data-part="inner"], [data-part="shield"]'), {
        strokeDasharray: 1,
        strokeDashoffset: 1,
      })
      gsap.set(q('[data-part="ticks"], [data-part="text"], [data-part="b"], [data-part="drop"]'), {
        opacity: 0,
      })
      const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } })
      if (late) tl.timeScale(1.8)
      tl.to(q('[data-part="outer"]'), { strokeDashoffset: 0, duration: 1.5 })
        .to(q('[data-part="inner"]'), { strokeDashoffset: 0, duration: 1.2 }, 0.25)
        .to(q('[data-part="ticks"]'), { opacity: 1, duration: 0.8 }, 0.6)
        .to(q('[data-part="text"]'), { opacity: 1, duration: 0.8 }, 0.9)
        .to(q('[data-part="shield"]'), { strokeDashoffset: 0, duration: 0.9 }, 0.8)
        .fromTo(
          q('[data-part="b"]'),
          { opacity: 0, scale: 0.86, transformOrigin: '50% 50%' },
          { opacity: 1, scale: 1, duration: 0.9, ease: 'power3.out' },
          1.25,
        )
        .to(q('[data-part="drop"]'), { opacity: 1, duration: 0.4 }, 1.6)
    }, el)

    const exit = () => {
      exiting = true
      performance.mark('preloader:exit')
      const halves = q('[data-half]')
      const tl = gsap.timeline({
        onComplete: () => {
          setGone(true)
        },
      })
      if (returning) tl.timeScale(1.8)
      if (reduced) {
        tl.to(el, { opacity: 0, duration: 0.5 }).add(() => {
          ui.set({ loaded: true })
          lockScroll(false)
        }, 0.1)
        return
      }
      const rtl = document.documentElement.dir === 'rtl'
      tl.fromTo(
        q('[data-knife]'),
        { scaleX: 0, transformOrigin: rtl ? '100% 50%' : '0% 50%' },
        { scaleX: 1, duration: 0.7, ease: 'power3.inOut' },
      )
        .to(q('[data-fade]'), { opacity: 0, duration: 0.3 }, 0.55)
        .to(halves[0], { yPercent: -100, duration: 1.25, ease: 'power4.inOut' }, 0.7)
        .to(halves[1], { yPercent: 100, duration: 1.25, ease: 'power4.inOut' }, 0.7)
        .to(q('[data-knife]'), { opacity: 0, duration: 0.4 }, 0.85)
        .add(() => {
          ui.set({ loaded: true })
          lockScroll(false)
        }, 1.05)
    }

    let lastT = start
    const loop = () => {
      const now = performance.now()
      const target = loader.value() * 100
      const elapsed = now - start
      const pace = Math.min(100, (elapsed / MIN_MS) * 100)
      const goal = Math.min(target, pace)
      // time-based easing (~0.2 s to close most of the gap): a per-frame factor crawls on slow phones, where a
      // busy main thread may only manage a few frames per second
      const dt = Math.min(0.25, (now - lastT) / 1000)
      lastT = now
      shown += (goal - shown) * (1 - Math.exp(-dt * 12))
      if (goal - shown < 0.6) shown = goal
      const label = String(Math.floor(shown)).padStart(3, '0')
      counters.forEach((c) => (c.textContent = label))
      bars.forEach((b) => ((b as HTMLElement).style.transform = `scaleX(${shown / 100})`))
      if (shown >= 100 && !exiting) exit()
      else if (!exiting) raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    // The 3D stage and its textures are scenery: on a slow phone the page opens SOFT_AT_MS after navigation at
    // the latest, and the cake fades in when its first frame is drawn (CanvasHost). Fonts stay a requirement.
    const soft = window.setTimeout(
      () => {
        if (exiting) return
        loader.done('stage')
        loader.done('textures')
      },
      Math.max(0, SOFT_AT_MS - performance.now()),
    )
    // Never hold visitors hostage: release after 10s whatever happens.
    const safety = window.setTimeout(() => {
      if (!exiting) loader.releaseAll()
    }, 10000)

    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(safety)
      clearTimeout(soft)
      ctx.revert()
    }
  }, [])

  if (gone) return null

  const content = (hidden: boolean) => (
    <div className="absolute inset-0 grid place-items-center" aria-hidden={hidden || undefined}>
      <div className="flex flex-col items-center gap-10">
        <Seal decorative className="h-40 w-40 sm:h-48 sm:w-48" />
        <div data-fade className="flex flex-col items-center gap-3 text-champagne">
          <span className="lab tabular-nums text-[13px] tracking-[0.3em] text-gold-light" data-counter>
            000
          </span>
          <span className="block h-px w-28 bg-ganache">
            <span
              data-bar
              className="block h-full origin-left bg-champagne rtl:origin-right"
              style={{ transform: 'scaleX(0)' }}
            />
          </span>
          <span className="lab lab-sm text-muted">{t('preloader.label')}</span>
        </div>
      </div>
    </div>
  )

  return (
    <div
      ref={root}
      className="fixed inset-0 z-[100] text-paper"
      role="progressbar"
      aria-label={t('preloader.label')}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div data-half className="absolute inset-0 bg-noir" style={{ clipPath: 'inset(0 0 50% 0)' }}>
        {content(false)}
      </div>
      <div data-half className="absolute inset-0 bg-noir" style={{ clipPath: 'inset(50% 0 0 0)' }}>
        {content(true)}
      </div>
      <span
        data-knife
        className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-gold-light"
        style={{ transform: 'scaleX(0)' }}
      />
    </div>
  )
}
