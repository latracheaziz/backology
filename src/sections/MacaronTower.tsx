import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { gsap, useGSAP } from '@/lib/gsap'
import { stage, ui, useStore } from '@/lib/store'
import { hasWebGL, qualityTier } from '@/lib/device'
import { useLang } from '@/hooks/useLang'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { useIsTouch } from '@/hooks/useMediaQuery'
import { useScrollProgress } from '@/hooks/useScrollProgress'
import { macarons } from '@/content/data'
import { LazyCanvas } from '@/three/LazyCanvas'
import { EASE } from '@/lib/motion'

const TowerScene = lazy(() => import('@/three/scenes/TowerScene'))

/**
 * Macaron tower: the section opens through an expanding arch, the tower fans into a spiral with the
 * scroll, drag rotates it. Hovering a macaron (or a name in the flavor list) previews its tasting card;
 * a click or tap pins it open. The list also gives keyboards and screen readers the same cards.
 */
export function MacaronTower() {
  const { t, lang } = useLang()
  const reduced = useReducedMotion()
  const touch = useIsTouch()
  const ref = useRef<HTMLElement>(null)
  const selected = useStore(ui, (s) => s.selectedMacaron)
  const hovered = useStore(ui, (s) => s.hoveredMacaron)
  const gl = hasWebGL()
  const [quality] = useState(() => qualityTier())

  useScrollProgress(ref, (p) => {
    stage.tower = p
  })

  useEffect(() => () => ui.set({ selectedMacaron: null, hoveredMacaron: null }), [])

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

  const choose = (id: string) => ui.set({ selectedMacaron: selected === id ? null : id })
  const preview = (id: string | null) => (e: PointerEvent) => {
    if (e.pointerType === 'mouse') ui.set({ hoveredMacaron: id })
  }
  // a pinned card wins over the hover preview
  const current = macarons.find((mac) => mac.id === (selected ?? hovered))
  const pinned = !!selected && current?.id === selected

  return (
    <section
      ref={ref}
      id="tower"
      className={`relative z-10 bg-ivory ${reduced ? '' : 'h-[260vh]'}`}
      aria-labelledby="tower-title"
    >
      <div
        className={`${reduced ? 'relative h-[100svh] min-h-[640px]' : 'sticky top-0 h-[100svh]'} overflow-hidden`}
      >
        <div data-clip className="absolute inset-0 bg-noir">
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background: 'radial-gradient(40% 50% at 50% 55%, rgba(199,123,67,.18), transparent 70%)',
            }}
          />
          {!gl && (
            // drawn tower when WebGL is unavailable: same flavors, same selection behaviour
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 md:gap-3">
              {[...macarons].reverse().map((mac) => (
                <button
                  key={mac.id}
                  type="button"
                  tabIndex={-1}
                  aria-hidden
                  onClick={() => choose(mac.id)}
                  onPointerEnter={preview(mac.id)}
                  onPointerLeave={preview(null)}
                  className={`h-[5.2svh] w-[15svh] rounded-[50%/46%] shadow-[0_10px_24px_rgba(0,0,0,.45)] transition-transform duration-500 hover:scale-110 ${selected === mac.id ? 'translate-x-6 scale-110' : ''}`}
                  style={{
                    background: `linear-gradient(180deg, ${mac.shell} 0 40%, ${mac.filling} 40% 60%, ${mac.shell} 60%)`,
                  }}
                />
              ))}
            </div>
          )}
          {gl && (
            <LazyCanvas
              className="absolute inset-0"
              camera={{ position: [0, 0.4, 8.2], fov: 32 }}
              mode={reduced ? 'demand' : 'always'}
              maxDpr={quality === 'high' ? 1.75 : 1.4}
              data-cursor={touch ? undefined : 'drag'}
              label={t('tower.title')}
            >
              <Suspense fallback={null}>
                <TowerScene touch={touch} reduced={reduced} quality={quality} />
              </Suspense>
            </LazyCanvas>
          )}

          <header
            data-head
            className="wrap pointer-events-none absolute inset-x-0 top-[calc(var(--nav-h)+3vh)]"
          >
            <p className="lab text-champagne">{t('tower.kicker')}</p>
            <h2 id="tower-title" className="display mt-4 max-w-[10ch] text-[clamp(40px,5vw,92px)] text-ivory">
              {t('tower.title')}
            </h2>
            <p className="lab lab-sm mt-5 text-muted">{touch ? t('tower.hintTouch') : t('tower.hint')}</p>
          </header>

          {/* flavor list: keyboard / screen-reader access to the same tasting cards */}
          <nav aria-label={t('tower.list')} className="wrap absolute bottom-[4vh] start-0 md:bottom-[9vh]">
            <ul className="flex max-w-[92vw] flex-wrap gap-x-4 gap-y-1 md:max-w-[220px] md:flex-col">
              {macarons.map((mac) => (
                <li key={mac.id}>
                  <button
                    type="button"
                    onClick={() => choose(mac.id)}
                    onPointerEnter={preview(mac.id)}
                    onPointerLeave={preview(null)}
                    aria-pressed={selected === mac.id}
                    className={`lab lab-sm flex items-center gap-2.5 py-1 transition-colors ${selected === mac.id ? 'text-paper' : 'text-muted hover:text-paper'}`}
                  >
                    <span
                      className="block h-2.5 w-2.5 rounded-full ring-1 ring-white/20"
                      style={{ background: mac.shell }}
                      aria-hidden
                    />
                    {t(`tower.flavors.${mac.id}.name`)}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* tasting card: Framer Motion handles the enter / swap / exit of this small UI state */}
          <div
            role="region"
            aria-live="polite"
            aria-label={t('tower.flavor')}
            className="absolute end-[var(--gutter)] top-[34vh] w-[min(360px,calc(100vw-2*var(--gutter)))] max-md:bottom-[22vh] max-md:top-auto"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {current && (
                <m.div
                  key={current.id}
                  initial={{ opacity: 0, y: 24, clipPath: 'inset(0% 0% 100% 0%)' }}
                  animate={{ opacity: 1, y: 0, clipPath: 'inset(0% 0% 0% 0%)' }}
                  exit={{ opacity: 0, y: -12, transition: { duration: 0.25, ease: EASE.in } }}
                  transition={{ duration: 0.8, ease: EASE.expo }}
                  className="border border-champagne/30 bg-noir/80 p-7 backdrop-blur-md"
                >
                  <div className="flex min-h-7 items-start justify-between gap-6">
                    <p className="lab lab-sm text-gold-light">{t('tower.flavor')}</p>
                    {pinned && (
                      <button
                        type="button"
                        onClick={() => ui.set({ selectedMacaron: null })}
                        className="lab lab-sm -m-2 p-2 text-muted hover:text-paper"
                      >
                        {t('tower.close')}
                      </button>
                    )}
                  </div>
                  <div className="mt-5 flex items-center gap-4">
                    <span
                      className="block h-10 w-10 shrink-0 rounded-full"
                      style={{
                        background: `linear-gradient(180deg, ${current.shell} 0 42%, ${current.filling} 42% 58%, ${current.shell} 58%)`,
                      }}
                      aria-hidden
                    />
                    <h3 className="serif text-[30px] leading-[1.05] text-ivory">
                      {t(`tower.flavors.${current.id}.name`)}
                    </h3>
                  </div>
                  <p className="mt-4 text-[15px] leading-relaxed text-paper/75">
                    {t(`tower.flavors.${current.id}.notes`)}
                  </p>
                  <p className="lab lab-sm mt-5 border-t border-white/10 pt-4 text-muted">
                    {t(`tower.flavors.${current.id}.spec`)}
                  </p>
                </m.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  )
}
