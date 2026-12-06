import { useRef } from 'react'
import { gsap, SplitText, useGSAP } from '@/lib/gsap'
import { stage, ui, useStore } from '@/lib/store'
import { useLang, useT } from '@/hooks/useLang'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { useScrollProgress } from '@/hooks/useScrollProgress'

/**
 * Hero: the entrance world is on the stage canvas behind this section, and scrolling through it flies the camera
 * in, over the croissant and down the arches. Intro: characters rise from blur after the preloader. Scroll: the
 * words drift apart and fade as you step inside.
 */
export function Hero() {
  const { t, lang, rtl } = useLang()
  const tt = useT()
  const ref = useRef<HTMLElement>(null)
  const loaded = useStore(ui, (s) => s.loaded)
  const reduced = useReducedMotion()
  const lines = tt<string[]>('hero.title')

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
      tl.to(root.querySelector('[data-scrim]'), { opacity: 0, ease: 'none' }, 0)
      // the rest of the scroll is the flight itself
      tl.to({}, { duration: tl.duration() * 1.9 })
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
      className={`relative z-10 ${reduced ? 'h-[100svh]' : 'h-[300vh]'}`}
      aria-labelledby="hero-title"
    >
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {/* keeps the words legible over the floor of the scene */}
        <div
          data-scrim
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[46vh] bg-gradient-to-t from-noir/85 via-noir/40 to-transparent"
        />
        <div className="wrap relative flex h-full flex-col justify-end pb-[11vh] md:pb-[9vh]">
          <p data-hero-meta className="lab text-champagne">
            {t('hero.eyebrow')}
          </p>
          <h1
            id="hero-title"
            data-hero-title
            className="display mt-4 text-[clamp(40px,4.5vw,84px)] text-ivory md:mt-5"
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
          <p data-hero-meta className="mt-5 max-w-[34ch] text-[15px] text-paper/75 md:mt-6 md:text-[17px]">
            {t('hero.sub')}
          </p>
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
