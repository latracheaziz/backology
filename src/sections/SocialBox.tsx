import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { gsap, useGSAP } from '@/lib/gsap'
import { stage, ui, useStore } from '@/lib/store'
import { hasWebGL, qualityTier } from '@/lib/device'
import { useLang } from '@/hooks/useLang'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { useIsTouch } from '@/hooks/useMediaQuery'
import { useScrollProgress } from '@/hooks/useScrollProgress'
import { socialHandle, socialIds, socialNames, type SocialId } from '@/content/social'
import { bonbonPaint, socialMarks } from '@/content/socialMarks'
import { site } from '@/content/site'
import { LazyCanvas } from '@/three/LazyCanvas'
import { EASE } from '@/lib/motion'

const BonbonBoxScene = lazy(() => import('@/three/scenes/BonbonBoxScene'))

function Mark({ id, className = '' }: { id: SocialId; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d={socialMarks[id].path} fill="currentColor" />
    </svg>
  )
}

/**
 * The social networks as a box of eight bonbons. The section is pinned while the box opens (lid off, bonbons
 * rising); hovering a bonbon or a name in the list brings that bonbon up and shows its card, a click opens the
 * network. The list is the same eight links for keyboards, screen readers and phones (where it becomes a row
 * of marks under the box).
 */
export function SocialBox() {
  const { t, lang } = useLang()
  const reduced = useReducedMotion()
  const touch = useIsTouch()
  const ref = useRef<HTMLElement>(null)
  const hovered = useStore(ui, (s) => s.hoveredSocial) as SocialId | null
  const selected = useStore(ui, (s) => s.selectedSocial) as SocialId | null
  const gl = hasWebGL()
  const [quality] = useState(() => qualityTier())

  useScrollProgress(ref, (p) => {
    stage.contact = p
  })
  useEffect(() => () => ui.set({ hoveredSocial: null, selectedSocial: null }), [])

  // the list arrives with the bonbons
  useGSAP(
    () => {
      if (reduced) return
      const q = gsap.utils.selector(ref)
      gsap
        .timeline({
          scrollTrigger: { trigger: ref.current, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
        })
        .from(q('[data-entry]'), { opacity: 0.2, y: 10, duration: 0.18, stagger: 0.045, ease: 'none' }, 0.42)
        .to({}, { duration: 0.1 }, 0.9)
    },
    { scope: ref, dependencies: [lang, reduced] },
  )

  const preview = (id: SocialId | null) => (e: PointerEvent) => {
    if (e.pointerType === 'mouse') ui.set({ hoveredSocial: id })
  }
  // a card picked by a tap wins over the hover preview
  const current = selected ?? hovered
  const url = current ? site.social[current] : null

  return (
    <section
      ref={ref}
      id="follow"
      className={`relative z-10 bg-noir ${reduced ? '' : 'h-[300vh]'}`}
      aria-labelledby="follow-title"
    >
      <div className={`${reduced ? 'relative py-[12vh]' : 'sticky top-0 h-[100svh]'} overflow-hidden`}>
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ background: 'radial-gradient(42% 48% at 66% 56%, rgba(199,123,67,.14), transparent 70%)' }}
        />

        <div className="wrap relative grid h-full grid-rows-[auto_minmax(0,1fr)_auto] md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:grid-rows-[1fr_auto_auto_1fr] md:gap-x-12">
          <header className="pt-[calc(var(--nav-h)+2vh)] md:col-start-1 md:row-start-2 md:pt-0">
            <p className="lab text-champagne">{t('pages.contact.box.kicker')}</p>
            <h2
              id="follow-title"
              className="display mt-4 max-w-[13ch] text-[clamp(34px,4.2vw,76px)] text-ivory max-md:text-[clamp(30px,8.6vw,40px)]"
            >
              {t('pages.contact.box.title')}
            </h2>
            <p className="lab lab-sm mt-4 text-muted">
              {touch ? t('pages.contact.box.hintTouch') : t('pages.contact.box.hint')}
            </p>
          </header>

          {/* the box */}
          <div
            className={`relative md:col-start-2 md:row-span-4 md:row-start-1 ${reduced ? 'h-[56svh] md:h-[80svh]' : 'min-h-[240px]'}`}
          >
            {gl ? (
              <LazyCanvas
                className="absolute inset-0"
                camera={{ position: [0, 3.3, 4.9], fov: 30 }}
                mode={reduced ? 'demand' : 'always'}
                maxDpr={quality === 'high' ? 1.75 : 1.4}
                label={t('pages.contact.box.title')}
              >
                <Suspense fallback={null}>
                  <BonbonBoxScene touch={touch} reduced={reduced} quality={quality} />
                </Suspense>
              </LazyCanvas>
            ) : (
              // drawn box when WebGL is unavailable: the same eight bonbons, as links
              <div className="absolute inset-0 flex items-center justify-center" aria-hidden>
                <div className="grid grid-cols-4 gap-[min(3vw,28px)] rounded-[10px] border border-champagne/40 bg-espresso p-[min(3vw,28px)] shadow-[0_30px_60px_rgba(0,0,0,.5)]">
                  {socialIds.map((id) => (
                    <span
                      key={id}
                      className="grid aspect-square w-[min(11vw,88px)] place-items-center rounded-full text-gold-light"
                      style={{
                        background: 'radial-gradient(circle at 42% 36%, #3b2214, #1c0e07 72%)',
                        boxShadow: `inset 0 0 0 4px ${bonbonPaint[id].colors[0]}aa, 0 8px 16px rgba(0,0,0,.45)`,
                      }}
                    >
                      <Mark id={id} className="w-[42%]" />
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* the network under the pointer (or picked by a tap) */}
            <div
              aria-live="polite"
              className="pointer-events-none absolute inset-x-0 bottom-[2svh] flex justify-center md:bottom-[9vh]"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                {current && (
                  <m.div
                    key={current}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8, transition: { duration: 0.2, ease: EASE.in } }}
                    transition={{ duration: 0.6, ease: EASE.expo }}
                    className="pointer-events-auto flex items-center gap-4 border border-champagne/30 bg-noir/80 py-3.5 pe-3.5 ps-5 backdrop-blur-md"
                  >
                    <Mark id={current} className="h-6 w-6 shrink-0 text-gold-light" />
                    <div className="min-w-0">
                      <p className="serif text-[24px] leading-none text-ivory">{socialNames[current]}</p>
                      <p className="lab lab-sm mt-1.5 truncate text-muted" dir={url ? 'ltr' : undefined}>
                        {url ? socialHandle(url) : t('pages.contact.box.soonLong')}
                      </p>
                    </div>
                    {url && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-gold lab lab-sm ms-2 h-10 shrink-0 rounded-full px-4"
                      >
                        {t('pages.contact.box.follow', { name: socialNames[current] })}
                      </a>
                    )}
                    {selected && (
                      <button
                        type="button"
                        onClick={() => ui.set({ selectedSocial: null })}
                        aria-label={t('pages.contact.box.close')}
                        className="grid h-10 w-10 shrink-0 place-items-center text-muted hover:text-paper"
                      >
                        <span aria-hidden>×</span>
                      </button>
                    )}
                  </m.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* the same eight, as links: rows on desktop, a row of marks on phones */}
          <nav
            aria-label={t('pages.contact.box.list')}
            className="pb-[4svh] pt-3 md:col-start-1 md:row-start-3 md:pb-0 md:pt-10"
          >
            <ul className="grid grid-cols-8 gap-1.5 md:block md:divide-y md:divide-white/10 md:border-y md:border-white/10">
              {socialIds.map((id) => {
                const href = site.social[id]
                const on = current === id
                const cls = `group flex w-full items-center gap-4 text-start transition-colors md:py-3 max-md:aspect-square max-md:justify-center max-md:rounded-full max-md:border ${
                  on
                    ? 'text-paper max-md:border-champagne/70'
                    : 'text-paper/70 hover:text-paper max-md:border-white/15'
                }`
                const body = (
                  <>
                    <Mark id={id} className={`h-[18px] w-[18px] shrink-0 ${on ? 'text-gold-light' : ''}`} />
                    <span className="serif text-[22px] leading-none max-md:sr-only">{socialNames[id]}</span>
                    <span
                      className="lab lab-sm ms-auto text-muted max-md:sr-only"
                      dir={href ? 'ltr' : undefined}
                    >
                      {href ? socialHandle(href) : t('pages.contact.box.soon')}
                    </span>
                  </>
                )
                return (
                  <li key={id} data-entry>
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className={cls}
                        onPointerEnter={preview(id)}
                        onPointerLeave={preview(null)}
                        onFocus={() => ui.set({ hoveredSocial: id })}
                        onBlur={() => ui.set({ hoveredSocial: null })}
                      >
                        {body}
                      </a>
                    ) : (
                      <button
                        type="button"
                        className={cls}
                        aria-pressed={selected === id}
                        onClick={() => ui.set({ selectedSocial: selected === id ? null : id })}
                        onPointerEnter={preview(id)}
                        onPointerLeave={preview(null)}
                      >
                        {body}
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </nav>
        </div>
      </div>
    </section>
  )
}
