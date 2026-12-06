import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { gsap, useGSAP } from '@/lib/gsap'
import { stage, ui, useStore } from '@/lib/store'
import { hasWebGL, qualityTier } from '@/lib/device'
import { useLang } from '@/hooks/useLang'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { useIsTouch } from '@/hooks/useMediaQuery'
import { useScrollProgress } from '@/hooks/useScrollProgress'
import { collection, counter } from '@/content/data'
import { formatPrice } from '@/content/site'
import { scrollToTarget } from '@/lib/scroll'
import { LazyCanvas } from '@/three/LazyCanvas'
import { Img } from '@/components/Img'
import { TLink } from '@/components/TLink'
import { EASE } from '@/lib/motion'

const CounterScene = lazy(() => import('@/three/scenes/CounterScene'))
const N = counter.length

/**
 * The viennoiserie counter: the section opens through an arch, then scrolling turns a platter carrying the whole
 * collection, one piece after the other. The card follows the piece in front; the list (and a click on a piece)
 * jumps straight to one. With reduced motion the section is not pinned and the list turns the plate instead.
 */
export function Counter() {
  const { t, lang, rtl } = useLang()
  const reduced = useReducedMotion()
  const touch = useIsTouch()
  const ref = useRef<HTMLElement>(null)
  const picked = useStore(ui, (s) => s.counterPiece)
  const [front, setFront] = useState(0)
  const [gl] = useState(() => hasWebGL())
  const [quality] = useState(() => qualityTier())
  const current = reduced ? picked : front

  useScrollProgress(ref, (p) => {
    stage.counter = p
    const i = Math.min(N - 1, Math.max(0, Math.round(p * (N - 1))))
    setFront((f) => (f === i ? f : i))
  })

  useEffect(() => () => ui.set({ counterPiece: 0 }), [])

  useGSAP(
    () => {
      if (reduced) return
      const q = gsap.utils.selector(ref)
      gsap.fromTo(
        q('[data-clip]'),
        { clipPath: 'inset(14% 12% 0% 12% round 46vw 46vw 0px 0px)' },
        {
          clipPath: 'inset(0% 0% 0% 0% round 0vw 0vw 0px 0px)',
          ease: 'none',
          scrollTrigger: { trigger: ref.current, start: 'top bottom', end: 'top top', scrub: true },
        },
      )
      gsap.from(q('[data-head] > *'), {
        opacity: 0,
        y: 30,
        stagger: 0.08,
        ease: 'none',
        scrollTrigger: { trigger: ref.current, start: 'top 40%', end: 'top top', scrub: 1 },
      })
    },
    { scope: ref, dependencies: [lang, reduced] },
  )

  /** Brings piece i to the front: scrolls to its place in the pinned section, or turns the plate directly. */
  const pick = (i: number) => {
    const el = ref.current
    if (reduced || !el) {
      ui.set({ counterPiece: i })
      return
    }
    const top = el.getBoundingClientRect().top + window.scrollY
    const range = el.offsetHeight - window.innerHeight
    scrollToTarget(top + (range * i) / (N - 1))
  }

  const id = counter[current]
  const item = collection.find((c) => c.id === id)!

  return (
    <section
      ref={ref}
      id="counter"
      className={`relative z-10 bg-ivory ${reduced ? '' : 'h-[460vh]'}`}
      aria-labelledby="counter-title"
    >
      <div
        className={`${reduced ? 'relative h-[100svh] min-h-[640px]' : 'sticky top-0 h-[100svh]'} overflow-hidden`}
      >
        <div data-clip className="absolute inset-0 bg-noir">
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background: 'radial-gradient(42% 46% at 50% 62%, rgba(217,149,47,.2), transparent 70%)',
            }}
          />
          {gl ? (
            <LazyCanvas
              className="absolute inset-0"
              camera={{ position: [0, 2.05, 5.2], fov: 30 }}
              mode={reduced ? 'demand' : 'always'}
              maxDpr={quality === 'high' ? 1.75 : 1.4}
              data-cursor={touch ? undefined : 'drag'}
              label={t('counter.title')}
            >
              <Suspense fallback={null}>
                <CounterScene
                  rtl={rtl}
                  quality={quality}
                  reduced={reduced}
                  interactive={!touch}
                  onPick={pick}
                />
              </Suspense>
            </LazyCanvas>
          ) : (
            <div className="absolute inset-x-0 bottom-[18vh] top-[22vh] flex items-center justify-center">
              <Img
                slot={item.slot}
                alt={t(`collection.items.${item.id}.name`)}
                sizes="60vw"
                className="h-full"
                imgClassName="h-full w-auto object-contain"
              />
            </div>
          )}

          <header
            data-head
            className="wrap pointer-events-none absolute inset-x-0 top-[calc(var(--nav-h)+3vh)]"
          >
            <p className="lab text-champagne">{t('counter.kicker')}</p>
            <h2
              id="counter-title"
              className="display mt-4 max-w-[11ch] text-[clamp(40px,5vw,92px)] text-ivory"
            >
              {t('counter.title')}
            </h2>
            {gl && (
              <p className="mt-5 text-[14px] text-muted">
                {touch ? t('counter.hintTouch') : t('counter.hint')}
              </p>
            )}
          </header>

          {/* the card for the piece in front, then the list of pieces: one column beside the plate (below it on phones) */}
          <div className="absolute end-[var(--gutter)] bottom-[4vh] w-[min(360px,calc(100vw-2*var(--gutter)))] md:bottom-auto md:top-[24vh]">
            <div role="region" aria-live="polite" aria-label={t('counter.card')} className="relative">
              <AnimatePresence mode="popLayout" initial={false}>
                <m.div
                  key={id}
                  initial={{ opacity: 0, y: 24, clipPath: 'inset(0% 0% 100% 0%)' }}
                  animate={{ opacity: 1, y: 0, clipPath: 'inset(0% 0% 0% 0%)' }}
                  exit={{ opacity: 0, y: -12, transition: { duration: 0.25, ease: EASE.in } }}
                  transition={{ duration: 0.8, ease: EASE.expo }}
                  className="border border-champagne/25 bg-noir/75 p-6 backdrop-blur-md md:p-7"
                >
                  <p className="text-[13px] text-gold-light">{t(`collection.items.${id}.category`)}</p>
                  <div className="mt-3 flex items-baseline justify-between gap-4">
                    <h3 className="serif text-[clamp(26px,2.2vw,32px)] leading-[1.05] text-ivory">
                      {t(`collection.items.${id}.name`)}
                    </h3>
                    <p className="shrink-0 text-[15px] tabular-nums text-creme">
                      {formatPrice(item.price, lang)}
                    </p>
                  </div>
                  <p className="mt-3 text-[15px] leading-relaxed text-paper/75 max-md:hidden">
                    {t(`collection.items.${id}.notes`)}
                  </p>
                  <p className="lab lab-sm mt-5 border-t border-white/10 pt-4 text-muted">
                    {t(`collection.items.${id}.spec`)}
                  </p>
                </m.div>
              </AnimatePresence>
              <TLink
                to="/composer"
                className="u-link mt-5 inline-block text-[15px] text-gold-light max-md:hidden"
              >
                {t('counter.compose')}
              </TLink>
            </div>
            {/* the pieces: keyboard and screen-reader access to the same cards */}
            <nav aria-label={t('counter.list')} className="mt-4 md:mt-10">
              <ul className="flex flex-wrap gap-x-5 gap-y-1 md:flex-col">
                {counter.map((c, i) => (
                  <li key={c}>
                    <button
                      type="button"
                      onClick={() => pick(i)}
                      aria-current={i === current ? 'true' : undefined}
                      className={`flex items-center gap-3 py-1.5 text-[15px] transition-colors ${i === current ? 'text-paper' : 'text-muted hover:text-paper'}`}
                    >
                      <span
                        aria-hidden
                        className={`block h-px transition-all duration-500 ${i === current ? 'w-8 bg-champagne' : 'w-4 bg-white/25'}`}
                      />
                      {t(`collection.items.${c}.name`)}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
      </div>
    </section>
  )
}
