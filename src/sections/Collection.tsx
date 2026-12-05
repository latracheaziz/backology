import {
  lazy,
  Suspense,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from 'react'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'
import { useLang } from '@/hooks/useLang'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { useIsTouch } from '@/hooks/useMediaQuery'
import { hasWebGL } from '@/lib/device'
import { stage } from '@/lib/store'
import { collection } from '@/content/data'
import { formatPrice } from '@/content/site'
import { Img } from '@/components/Img'
import { imageUrl } from '@/lib/images'
import { TLink } from '@/components/TLink'
import { LazyCanvas } from '@/three/LazyCanvas'

const CollectionGL = lazy(() => import('@/three/scenes/CollectionGL'))

const NOIR = [20, 14, 11]
const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const tintOf = (hex: string, k = 0.11) => {
  const c = hexRgb(hex)
  return `rgb(${NOIR.map((n, i) => Math.round(n + (c[i] - n) * k)).join(',')})`
}

/**
 * Signature collection: vertical scroll drives a horizontal track of arch-framed specimens.
 * WebGL planes take over the images (hover ripple, RGB split, 3D tilt toward the pointer, velocity bend); the background
 * tints toward each piece's flavor; a gold line and counter track progress.
 */
export function Collection() {
  const { t, lang, rtl } = useLang()
  const reduced = useReducedMotion()
  const touch = useIsTouch()
  const ref = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLElement | null)[]>([])
  const [glReady, setGlReady] = useState(false)
  const useGL = useMemo(() => hasWebGL() && !reduced && !touch, [reduced, touch])
  const urls = useMemo(() => collection.map((c) => imageUrl(c.slot, 640)), [])
  const onReady = useCallback(() => setGlReady(true), [])

  // Section height = horizontal distance + one viewport (recomputed before every ScrollTrigger refresh).
  useLayoutEffect(() => {
    const set = () => {
      if (!ref.current || !track.current) return
      const dist = Math.max(0, track.current.scrollWidth - window.innerWidth)
      ref.current.style.height = reduced ? 'auto' : `${dist + window.innerHeight}px`
    }
    set()
    ScrollTrigger.addEventListener('refreshInit', set)
    return () => ScrollTrigger.removeEventListener('refreshInit', set)
  }, [reduced, lang])

  useGSAP(
    () => {
      if (reduced) return
      const root = ref.current!
      const q = gsap.utils.selector(root)
      const bar = q('[data-bar]')[0] as HTMLElement
      const counter = q('[data-count]')[0] as HTMLElement
      const bg = q('[data-bg]')[0] as HTMLElement
      let last = -1
      const dist = () => Math.max(0, track.current!.scrollWidth - window.innerWidth)
      const pick = () => {
        // the card closest to the viewport centre sets the tint and the counter
        const mid = window.innerWidth / 2
        let best = 0
        let bestD = Infinity
        cards.current.forEach((c, i) => {
          if (!c) return
          const r = c.getBoundingClientRect()
          const d = Math.abs(r.left + r.width / 2 - mid)
          if (d < bestD) {
            bestD = d
            best = i
          }
        })
        if (best !== last) {
          last = best
          counter.textContent = String(best + 1).padStart(2, '0')
          gsap.to(bg, {
            backgroundColor: tintOf(collection[best].tint),
            duration: 1.2,
            ease: 'power2.out',
            overwrite: true,
          })
        }
      }
      // onUpdate of the tween (not the trigger) runs while the scrub catches up, so positions are current
      gsap.to(track.current, {
        x: () => (rtl ? dist() : -dist()),
        ease: 'none',
        onUpdate() {
          const p = this.progress()
          stage.collection = p
          bar.style.transform = `scaleX(${p})`
          pick()
        },
        scrollTrigger: {
          trigger: root,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.8,
          invalidateOnRefresh: true,
        },
      })
    },
    { scope: ref, dependencies: [lang, rtl, reduced] },
  )

  // Without WebGL (desktop only) the arch itself tilts toward the pointer in CSS 3D.
  const cssTilt = !useGL && !touch && !reduced
  const tilt = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const u = (e.clientX - r.left) / r.width - 0.5
    const v = (e.clientY - r.top) / r.height - 0.5
    gsap.to(e.currentTarget, {
      rotateY: u * 16,
      rotateX: -v * 16,
      transformPerspective: 1100,
      duration: 0.6,
      ease: 'power3.out',
      overwrite: 'auto',
    })
  }
  const untilt = (e: PointerEvent<HTMLElement>) => {
    gsap.to(e.currentTarget, { rotateY: 0, rotateX: 0, duration: 0.8, ease: 'power3.out', overwrite: 'auto' })
  }

  return (
    <section ref={ref} id="collection" className="relative z-10" aria-labelledby="collection-title">
      <div
        data-bg
        className={`${reduced ? '' : 'sticky top-0 h-[100svh] overflow-hidden'} bg-noir`}
        style={{ backgroundColor: tintOf(collection[0].tint) }}
      >
        <div
          ref={track}
          className={`relative flex items-center gap-[7vw] ps-[var(--gutter)] pe-[14vw] ${
            reduced ? 'flex-wrap gap-y-20 py-[16vh]' : 'h-full w-max will-change-transform'
          }`}
        >
          <header className="w-[min(560px,82vw)] shrink-0">
            <p className="lab text-champagne">{t('collection.kicker')}</p>
            <h2 id="collection-title" className="display mt-5 text-[clamp(46px,6vw,108px)] text-ivory">
              {t('collection.title')}
            </h2>
            <p className="mt-7 max-w-[38ch] text-paper/70">{t('collection.intro')}</p>
            {!reduced && (
              <p className="lab mt-10 flex items-center gap-4 text-muted">
                <span className="block h-px w-14 bg-champagne/50" aria-hidden />
                {t('collection.hint')}
              </p>
            )}
          </header>

          {collection.map((c, i) => (
            <article
              key={c.id}
              data-card
              className="w-[min(360px,68vw)] shrink-0 md:w-[min(380px,30vw)]"
              aria-labelledby={`c-${c.id}`}
            >
              <p className="lab lab-sm flex justify-between text-muted">
                <span>
                  {t('collection.counter')} {String(i + 1).padStart(2, '0')}
                </span>
                <span className="text-gold-light/80">{t(`collection.items.${c.id}.spec`)}</span>
              </p>
              <div
                ref={(el) => {
                  cards.current[i] = el
                }}
                data-cursor="view"
                onPointerMove={cssTilt ? tilt : undefined}
                onPointerLeave={cssTilt ? untilt : undefined}
                className={`arch relative mt-4 aspect-[3/4] max-h-[52svh] w-full transition-colors duration-700 ${glReady ? 'bg-transparent' : 'bg-espresso'}`}
              >
                <Img
                  slot={c.slot}
                  alt={t(`collection.items.${c.id}.name`)}
                  sizes="(max-width: 768px) 68vw, 30vw"
                  className="absolute inset-0"
                  imgClassName={`h-full w-full object-cover transition-opacity duration-700 ${glReady ? 'opacity-0' : 'opacity-100'}`}
                />
              </div>
              <div className="mt-6 flex items-baseline justify-between gap-4">
                <h3 id={`c-${c.id}`} className="serif text-[clamp(24px,2vw,34px)] leading-[1.05] text-ivory">
                  {t(`collection.items.${c.id}.name`)}
                </h3>
                <p className="lab shrink-0 tabular-nums text-champagne">
                  <span className="sr-only">{t('collection.price')} </span>
                  {formatPrice(c.price, lang)}
                </p>
              </div>
              <p className="lab lab-sm mt-2 text-muted">{t(`collection.items.${c.id}.category`)}</p>
              <p className="mt-3 max-w-[34ch] text-[15px] leading-relaxed text-paper/65">
                {t(`collection.items.${c.id}.notes`)}
              </p>
            </article>
          ))}

          <div className="flex w-[min(320px,70vw)] shrink-0 flex-col items-start gap-6">
            <span className="block h-px w-16 bg-champagne/60" aria-hidden />
            <TLink to="/collection" className="btn-ghost px-7 py-4 text-champagne" data-cursor="view">
              {t('collection.cta')}
            </TLink>
          </div>
        </div>

        {!reduced && (
          <div
            aria-hidden
            className="wrap pointer-events-none absolute inset-x-0 bottom-7 flex items-center gap-6 md:bottom-10"
          >
            <p className="lab tabular-nums text-paper">
              <span data-count>01</span>
              <span className="text-muted"> / {String(collection.length).padStart(2, '0')}</span>
            </p>
            <span className="relative block h-px flex-1 bg-white/10">
              <span
                data-bar
                className="absolute inset-0 origin-left bg-gradient-to-r from-gold-light to-gold-deep rtl:origin-right"
                style={{ transform: 'scaleX(0)' }}
              />
            </span>
          </div>
        )}

        {useGL && (
          <LazyCanvas
            className="pointer-events-none absolute inset-0 z-[1]"
            orthographic
            camera={{ position: [0, 0, 100], zoom: 1, near: 0.1, far: 1000 }}
            maxDpr={1.5}
            mountMargin="100% 0px"
          >
            <Suspense fallback={null}>
              <CollectionGL urls={urls} cards={cards} onReady={onReady} />
            </Suspense>
          </LazyCanvas>
        )}
      </div>
    </section>
  )
}
