import { useRef } from 'react'
import { gsap, SplitText, useGSAP } from '@/lib/gsap'
import { stage, ui, useStore } from '@/lib/store'
import { useLang, useT } from '@/hooks/useLang'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { useScrollProgress } from '@/hooks/useScrollProgress'

/**
 * Hero: the specimen floats on the shared stage canvas behind this section.
 * Intro: characters rise from blur after the preloader. Scroll: words drift apart, the camera dives.
 */
export function Hero() {
  const { t, lang, rtl } = useLang()
  const tt = useT()
  const ref = useRef<HTMLElement>(null)
  const loaded = useStore(ui, (s) => s.loaded)
  const reduced = useReducedMotion()
  const lines = tt<string[]>('hero.title')
  const data = tt<string[]>('hero.data')

  useScrollProgress(ref, (p) => {
    stage.hero = p
  })

  useGSAP(
    () => {
      const root = ref.current!
      const h1 = root.querySelector('[data-hero-title]')!
      const split = SplitText.create(h1, {
        type: rtl ? 'words' : 'words,chars',
        wordsClass: 'hero-word',
        charsClass: 'hero-char',
      })
      const units = rtl ? split.words : split.chars
      const meta = root.querySelectorAll('[data-hero-meta]')
      if (!ui.get().loaded) {
        gsap.set(units, { opacity: 0, yPercent: 70, filter: 'blur(14px)' })
        gsap.set(meta, { opacity: 0, y: 18 })
      }
      if (reduced) return
      const dir = rtl ? -1 : 1
      const tl = gsap.timeline({
        scrollTrigger: { trigger: root, start: 'top top', end: 'bottom bottom', scrub: 1 },
      })
      root.querySelectorAll('[data-line]').forEach((line, li) => {
        const words = line.querySelectorAll('.hero-word')
        tl.to(
          words,
          {
            xPercent: (i: number) => (li === 0 ? -1 : 1) * dir * (45 + i * 35),
            opacity: 0,
            filter: 'blur(10px)',
            ease: 'none',
            stagger: 0.04,
          },
          0,
        )
      })
      tl.to(meta, { opacity: 0, y: -24, ease: 'none', stagger: 0.02 }, 0)
      tl.to(root.querySelector('[data-cue]'), { opacity: 0, ease: 'none' }, 0)
    },
    { scope: ref, dependencies: [lang, reduced] },
  )

  useGSAP(
    () => {
      if (!loaded) return
      const root = ref.current!
      const units = root.querySelectorAll(rtl ? '.hero-word' : '.hero-char')
      gsap.to(units, {
        opacity: 1,
        yPercent: 0,
        filter: 'blur(0px)',
        duration: reduced ? 0.6 : 1.7,
        ease: 'expo.out',
        stagger: reduced ? 0 : 0.035,
        delay: 0.1,
      })
      gsap.to(root.querySelectorAll('[data-hero-meta]'), {
        opacity: 1,
        y: 0,
        duration: 1.2,
        ease: 'power3.out',
        stagger: 0.08,
        delay: 0.7,
      })
    },
    { scope: ref, dependencies: [loaded] },
  )

  return (
    <section
      ref={ref}
      className={`relative z-10 ${reduced ? 'h-[100svh]' : 'h-[180vh]'}`}
      aria-labelledby="hero-title"
    >
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div className="wrap relative flex h-full flex-col justify-end pb-[13vh] md:pb-[12vh]">
          <p data-hero-meta className="lab text-champagne">
            {t('hero.eyebrow')}
          </p>
          <h1
            id="hero-title"
            data-hero-title
            className="display mt-5 text-[clamp(60px,12.2vw,220px)] text-ivory md:mt-7"
          >
            {lines.map((l, i) => (
              <span
                key={i}
                data-line
                className={`block ${i === 1 ? 'ps-[0.55em] italic text-creme rtl:not-italic' : ''}`}
              >
                {l}
              </span>
            ))}
          </h1>
          <p data-hero-meta className="mt-6 max-w-[34ch] text-[15px] text-paper/70 md:mt-9 md:text-[17px]">
            {t('hero.sub')}
          </p>
        </div>

        {/* specimen annotations around the cake (desktop) */}
        <div
          aria-hidden
          className="pointer-events-none absolute end-[6vw] top-[19vh] hidden w-[300px] md:block"
        >
          <p data-hero-meta className="lab text-gold-light">
            {t('hero.specimen')}
          </p>
          <span data-hero-meta className="mt-3 block h-px w-24 bg-champagne/60" />
          <dl data-hero-meta className="mt-4 space-y-1">
            {data.map((d) => (
              <dd key={d} className="lab lab-sm text-muted">
                {d}
              </dd>
            ))}
          </dl>
        </div>

        <div
          data-cue
          aria-hidden
          className="absolute bottom-8 end-[var(--gutter)] flex items-center gap-4 md:bottom-12"
        >
          <span data-hero-meta className="lab lab-sm text-muted">
            {t('hero.scroll')}
          </span>
          <span data-hero-meta className="relative block h-12 w-px overflow-hidden bg-white/10">
            <span className="absolute inset-x-0 top-0 h-1/2 animate-[cue_2.2s_ease-in-out_infinite] bg-champagne motion-reduce:animate-none" />
          </span>
        </div>
      </div>
    </section>
  )
}
