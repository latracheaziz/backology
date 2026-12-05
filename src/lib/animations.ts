/**
 * Reusable scroll-scrubbed animation helpers. Call them inside a useGSAP() scope so everything is
 * reverted automatically on unmount. Every helper is scrubbed: scrolling up plays it backwards.
 */
import { gsap, SplitText } from './gsap'
import { prefersReducedMotion } from './device'
import { stage } from './store'

type Opts = { trigger?: Element; start?: string; end?: string; scrub?: number | boolean }

const isRtl = () => document.documentElement.dir === 'rtl'

const reducedFade = (el: Element, trigger?: Element) =>
  gsap.from(el, {
    opacity: 0,
    duration: 0.9,
    ease: 'power2.out',
    scrollTrigger: { trigger: trigger ?? el, start: 'top 92%', toggleActions: 'play none none reverse' },
  })

/** Lines rise out of a mask. */
export function revealText(
  el: Element | null,
  { trigger, start = 'top 90%', end = 'top 58%', scrub = 1 }: Opts = {},
) {
  if (!el) return
  if (prefersReducedMotion()) return reducedFade(el, trigger)
  return SplitText.create(el, {
    type: 'lines',
    mask: 'lines',
    linesClass: 'split-line',
    autoSplit: true,
    onSplit: (self) =>
      gsap.from(self.lines, {
        yPercent: 115,
        rotate: isRtl() ? -2.5 : 2.5,
        transformOrigin: isRtl() ? '100% 0%' : '0% 0%',
        ease: 'none',
        stagger: 0.14,
        scrollTrigger: { trigger: trigger ?? el, start, end, scrub },
      }),
  })
}

/** Clip-path wipe, bottom → top. */
export function clipReveal(
  el: Element | null,
  { trigger, start = 'top 95%', end = 'top 30%', scrub = 1 }: Opts = {},
) {
  if (!el) return
  if (prefersReducedMotion()) return reducedFade(el, trigger)
  return gsap.fromTo(
    el,
    { clipPath: 'inset(100% 0% 0% 0%)' },
    {
      clipPath: 'inset(0% 0% 0% 0%)',
      ease: 'none',
      scrollTrigger: { trigger: trigger ?? el, start, end, scrub },
    },
  )
}

/** Vertical parallax relative to the element's own passage through the viewport. */
export function parallax(el: Element | null, amount = 12, { trigger }: Opts = {}) {
  if (!el || prefersReducedMotion()) return
  return gsap.fromTo(
    el,
    { yPercent: -amount },
    {
      yPercent: amount,
      ease: 'none',
      scrollTrigger: {
        trigger: trigger ?? el.parentElement ?? el,
        start: 'top bottom',
        end: 'bottom top',
        scrub: true,
      },
    },
  )
}

/** Small elements drift in (used sparingly: labels, captions, meta rows). */
export function driftIn(
  els: Element[] | NodeListOf<Element> | Element | null,
  { trigger, start = 'top 92%', end = 'top 65%' }: Opts = {},
) {
  if (!els) return
  const list = els instanceof Element ? [els] : Array.from(els)
  if (!list.length) return
  if (prefersReducedMotion()) return reducedFade(list[0], trigger ?? list[0])
  return gsap.from(list, {
    opacity: 0,
    y: 28,
    ease: 'none',
    stagger: 0.08,
    scrollTrigger: { trigger: trigger ?? list[0], start, end, scrub: 1 },
  })
}

/** Gold hairline drawing across (scaleX, respects RTL). */
export function drawLine(el: Element | null, { trigger, start = 'top 92%', end = 'top 60%' }: Opts = {}) {
  if (!el) return
  if (prefersReducedMotion()) return
  return gsap.fromTo(
    el,
    { scaleX: 0, transformOrigin: isRtl() ? '100% 50%' : '0% 50%' },
    { scaleX: 1, ease: 'none', scrollTrigger: { trigger: trigger ?? el, start, end, scrub: 1 } },
  )
}

/**
 * Scroll-velocity skew: images lean slightly with the speed of the scroll and settle when it stops.
 * Returns a cleanup function, so return it from the useGSAP() callback.
 */
export function velocitySkew(targets: Element[], max = 2.5) {
  if (!targets.length || prefersReducedMotion()) return
  const skews = targets.map((el) => gsap.quickSetter(el, 'skewY', 'deg'))
  // a touch of scale hides the corners a skewed image would otherwise reveal inside its frame
  const scales = targets.map((el) => gsap.quickSetter(el, 'scale'))
  let skew = 0
  let written = 0
  const tick = () => {
    const goal = gsap.utils.clamp(-max, max, stage.velocity * 0.12)
    skew += (goal - skew) * 0.12
    if (Math.abs(skew) < 0.002) skew = 0
    // at rest nothing changes: skip the style writes instead of repeating them every frame
    if (skew === written) return
    written = skew
    skews.forEach((set) => set(skew))
    scales.forEach((set) => set(1 + Math.abs(skew) * 0.014))
  }
  gsap.ticker.add(tick)
  return () => gsap.ticker.remove(tick)
}
