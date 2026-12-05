import Lenis from 'lenis'
import { gsap, ScrollTrigger } from './gsap'
import { stage } from './store'
import { prefersReducedMotion } from './device'

export type ScrollInfo = { y: number; velocity: number; direction: 1 | -1 | 0; progress: number }

let lenis: Lenis | null = null
let info: ScrollInfo = { y: 0, velocity: 0, direction: 0, progress: 0 }
const subs = new Set<(s: ScrollInfo) => void>()
const emit = () => subs.forEach((fn) => fn(info))

const tick = (time: number) => lenis?.raf(time * 1000)

let nativeLast = 0
const onNative = () => {
  const y = window.scrollY
  const max = document.documentElement.scrollHeight - window.innerHeight
  const v = y - nativeLast
  nativeLast = y
  info = { y, velocity: v, direction: v > 0 ? 1 : v < 0 ? -1 : 0, progress: max > 0 ? y / max : 0 }
  stage.velocity = v
  emit()
}

/** Starts Lenis (or native scroll when reduced motion is requested) and syncs it with GSAP's ticker. */
export function startScroll() {
  if (lenis) return lenis
  if (prefersReducedMotion()) {
    window.removeEventListener('scroll', onNative)
    window.addEventListener('scroll', onNative, { passive: true })
    return null
  }
  lenis = new Lenis({
    lerp: 0.085,
    smoothWheel: true,
    syncTouch: false,
    wheelMultiplier: 0.95,
    autoRaf: false,
  })
  lenis.on('scroll', (l: Lenis) => {
    info = {
      y: l.scroll,
      velocity: l.velocity,
      direction: (l.direction || 0) as 1 | -1 | 0,
      progress: l.progress,
    }
    stage.velocity = l.velocity
    ScrollTrigger.update()
    emit()
  })
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  if (import.meta.env.DEV) (window as unknown as { __lenis?: Lenis }).__lenis = lenis
  return lenis
}

export function stopScroll() {
  window.removeEventListener('scroll', onNative)
  gsap.ticker.remove(tick)
  lenis?.destroy()
  lenis = null
}

export const getLenis = () => lenis

export function onScroll(fn: (s: ScrollInfo) => void) {
  subs.add(fn)
  fn(info)
  return () => {
    subs.delete(fn)
  }
}

export function lockScroll(locked: boolean) {
  if (lenis) {
    if (locked) lenis.stop()
    else lenis.start()
  }
  document.documentElement.classList.toggle('is-locked', locked)
}

export function scrollToTarget(
  target: string | number | HTMLElement,
  opts: { immediate?: boolean; offset?: number } = {},
) {
  if (lenis) {
    lenis.scrollTo(target, {
      immediate: opts.immediate,
      offset: opts.offset ?? 0,
      force: true,
      duration: opts.immediate ? 0 : 1.6,
    })
    return
  }
  const el =
    typeof target === 'string'
      ? document.querySelector<HTMLElement>(target)
      : typeof target === 'number'
        ? null
        : target
  const y =
    typeof target === 'number'
      ? target
      : el
        ? el.getBoundingClientRect().top + window.scrollY + (opts.offset ?? 0)
        : 0
  window.scrollTo({ top: y, behavior: opts.immediate || prefersReducedMotion() ? 'auto' : 'smooth' })
}

/** Scroll position saved before a language switch remounts the page. */
export const scrollMemory = { y: 0 }
