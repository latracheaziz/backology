import { lazy, Suspense, useRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { stage } from '@/lib/store'
import { hasWebGL } from '@/lib/device'
import { useLang } from '@/hooks/useLang'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { useScrollProgress } from '@/hooks/useScrollProgress'
import { LazyCanvas } from '@/three/LazyCanvas'

const GlazeScene = lazy(() => import('@/three/scenes/GlazeScene'))

/**
 * Transition moment: an ivory mirror glaze pours over the dark page (full-screen shader) and hands off
 * to the ivory Atelier section. Text uses difference blending so it stays legible on both sides of the pour.
 */
export function Glaze() {
  const { t, lang } = useLang()
  const reduced = useReducedMotion()
  const ref = useRef<HTMLElement>(null)
  const gl = hasWebGL() && !reduced

  useScrollProgress(ref, (p) => {
    stage.glaze = p
  })

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref)
      if (!gl) {
        // CSS fallback: a gradient "pour" scrubbed with the scroll
        gsap.fromTo(
          q('[data-fallback]'),
          { backgroundPosition: '50% 0%' },
          {
            backgroundPosition: '50% 100%',
            ease: 'none',
            scrollTrigger: { trigger: ref.current, start: 'top top', end: 'bottom bottom', scrub: true },
          },
        )
      }
      if (reduced) return
      const tl = gsap.timeline({
        scrollTrigger: { trigger: ref.current, start: 'top 60%', end: 'bottom bottom', scrub: 1 },
      })
      tl.fromTo(q('[data-label]'), { opacity: 0, y: 30 }, { opacity: 1, y: 0, ease: 'none', duration: 0.25 })
        .fromTo(
          q('[data-line]'),
          { opacity: 0, y: 40, letterSpacing: '0.04em' },
          { opacity: 1, y: 0, letterSpacing: '-0.01em', ease: 'none', duration: 0.35 },
          0.1,
        )
        .to(q('[data-temp]'), { textContent: 35, snap: { textContent: 1 }, ease: 'none', duration: 0.5 }, 0.1)
        .to(q('[data-label], [data-line]'), { opacity: 0, y: -30, ease: 'none', duration: 0.2 }, 0.8)
    },
    { scope: ref, dependencies: [lang, gl, reduced] },
  )

  return (
    <section
      ref={ref}
      id="glaze"
      className={`relative z-10 ${reduced ? 'h-[100svh]' : 'h-[220vh]'}`}
      aria-label={t('glaze.label')}
    >
      <div className="sticky top-0 h-[100svh] overflow-hidden bg-noir">
        {gl ? (
          <LazyCanvas
            className="absolute inset-0"
            mountMargin="120% 0px"
            maxDpr={1.25}
            gl={{ antialias: false, alpha: false }}
          >
            <Suspense fallback={null}>
              <GlazeScene />
            </Suspense>
          </LazyCanvas>
        ) : (
          <div
            data-fallback
            aria-hidden
            className="absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(180deg, #140e0b 0%, #140e0b 34%, #2a1c16 42%, #e8d9c0 49%, #fbf7f0 54%, #fbf7f0 100%)',
              backgroundSize: '100% 300%',
            }}
          />
        )}
        <div className="pointer-events-none absolute inset-0 grid place-items-center mix-blend-difference">
          <div className="wrap text-center text-ivory">
            <p data-label className="lab">
              <span data-temp className="tabular-nums">
                {reduced ? 35 : 18}
              </span>{' '}
              °C — {t('glaze.label').split('—')[0].trim()}
            </p>
            <p
              data-line
              className="display mx-auto mt-6 max-w-[16ch] text-[clamp(40px,6.4vw,118px)] italic rtl:not-italic"
            >
              {t('glaze.line')}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
