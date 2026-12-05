import { useRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLang, useT } from '@/hooks/useLang'
import { clipReveal, drawLine, parallax, revealText, velocitySkew } from '@/lib/animations'
import { Img } from '@/components/Img'
import { TLink } from '@/components/TLink'
import { Magnetic } from '@/components/Magnetic'

/**
 * Ivory editorial spread: the brand story, arch-masked photos that wipe open bottom → top and drift
 * at different speeds and lean with the scroll velocity, and one large quote.
 */
export function Atelier() {
  const { t, lang } = useLang()
  const tt = useT()
  const ref = useRef<HTMLElement>(null)
  const story = tt<string[]>('atelier.story')

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref)
      revealText(q('[data-title]')[0])
      revealText(q('[data-quote]')[0], { start: 'top 85%', end: 'top 40%' })
      q('[data-arch]').forEach((el) => clipReveal(el))
      q('[data-par]').forEach((el) => parallax(el, Number((el as HTMLElement).dataset.par)))
      q('[data-rule]').forEach((el) => drawLine(el))
      return velocitySkew(q('[data-par]'))
    },
    { scope: ref, dependencies: [lang] },
  )

  return (
    <section
      ref={ref}
      id="atelier"
      className="relative z-10 bg-ivory pb-[18vh] pt-[14vh] text-ink"
      aria-labelledby="atelier-title"
    >
      <div className="wrap grid grid-cols-12 gap-x-[2vw] gap-y-16">
        <header className="col-span-12 md:col-span-7">
          <p className="lab text-gold-deep">{t('atelier.kicker')}</p>
          <h2
            id="atelier-title"
            data-title
            className="display mt-5 max-w-[13ch] text-[clamp(46px,6.4vw,118px)]"
          >
            {t('atelier.title')}
          </h2>
        </header>

        <figure className="col-span-12 sm:col-span-8 md:col-span-5 md:row-span-2">
          <div data-arch className="arch aspect-[4/5] w-full bg-vanilla">
            <div data-par="8" className="h-[118%] w-full -translate-y-[9%]">
              <Img
                slot="atelier-03"
                alt={t('atelier.alts.atelier-03')}
                sizes="(max-width: 768px) 90vw, 40vw"
                className="block h-full w-full"
                imgClassName="h-full w-full object-cover"
              />
            </div>
          </div>
          <figcaption className="lab lab-sm mt-4 text-[#6e5e52]">
            FIG. A — {t('atelier.alts.atelier-03')}
          </figcaption>
        </figure>

        <div className="col-span-12 space-y-6 text-[17px] leading-[1.8] text-[#3b2d25] md:col-span-5 md:col-start-8 rtl:leading-[2]">
          {story.map((p, i) => (
            <p
              key={i}
              className={i === 0 ? 'serif text-[clamp(22px,1.8vw,28px)] leading-[1.45] text-ink' : undefined}
            >
              {p}
            </p>
          ))}
        </div>

        <blockquote className="col-span-12 my-10 md:col-span-10 md:col-start-2 md:my-20">
          <p
            data-quote
            className="display text-[clamp(38px,5.2vw,96px)] italic leading-[1] text-ink rtl:not-italic"
          >
            “{t('atelier.quote')}”
          </p>
          <footer className="lab mt-8 flex items-center gap-4 text-[#6e5e52]">
            <span data-rule className="block h-px w-16 bg-gold-deep" aria-hidden />
            {t('atelier.quoteBy')}
          </footer>
        </blockquote>

        <figure className="col-span-7 md:col-span-4 md:col-start-2">
          <div data-arch className="arch aspect-[3/4] w-full bg-vanilla">
            <div data-par="14" className="h-[124%] w-full -translate-y-[12%]">
              <Img
                slot="atelier-01"
                alt={t('atelier.alts.atelier-01')}
                sizes="(max-width: 768px) 60vw, 32vw"
                className="block h-full w-full"
                imgClassName="h-full w-full object-cover"
              />
            </div>
          </div>
        </figure>
        <figure className="col-span-5 mt-[18vh] md:col-span-3 md:col-start-7">
          <div data-arch className="arch aspect-[3/5] w-full bg-vanilla">
            <div data-par="6" className="h-[112%] w-full -translate-y-[6%]">
              <Img
                slot="atelier-02"
                alt={t('atelier.alts.atelier-02')}
                sizes="(max-width: 768px) 40vw, 24vw"
                className="block h-full w-full"
                imgClassName="h-full w-full object-cover"
              />
            </div>
          </div>
        </figure>

        <div className="col-span-12 grid gap-12 border-t border-vanilla pt-12 md:grid-cols-2 md:gap-[6vw]">
          {(['vision', 'mission'] as const).map((k) => (
            <div key={k}>
              <h3 className="lab text-gold-deep">{t(`atelier.${k}Title`)}</h3>
              <p className="serif mt-4 text-[clamp(22px,1.9vw,30px)] leading-[1.35]">{t(`atelier.${k}`)}</p>
            </div>
          ))}
        </div>

        <div className="col-span-12">
          <Magnetic>
            <TLink to="/atelier" className="btn-ghost px-8 py-4 text-ink" data-cursor="view">
              <span data-magnetic-text>{t('atelier.cta')}</span>
            </TLink>
          </Magnetic>
        </div>
      </div>
    </section>
  )
}
