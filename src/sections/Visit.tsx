import { useRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLang } from '@/hooks/useLang'
import { revealText, drawLine } from '@/lib/animations'
import { ContactInfo } from '@/components/ContactInfo'
import { MapEmbed } from '@/components/MapEmbed'

/** Location and hours. Until they are set in site.ts, ContactInfo shows the "opening soon" state. */
export function Visit() {
  const { t, lang } = useLang()
  const ref = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref)
      revealText(q('[data-title]')[0], { start: 'top 92%', end: 'top 50%' })
      drawLine(q('[data-rule]')[0])
    },
    { scope: ref, dependencies: [lang] },
  )

  return (
    <section
      ref={ref}
      id="visit"
      className="relative z-10 bg-noir pb-[14vh] pt-[14vh]"
      aria-labelledby="visit-title"
    >
      <div className="wrap">
        <h2
          id="visit-title"
          data-title
          className="display max-w-[14ch] text-[clamp(48px,7vw,132px)] text-ivory"
        >
          {t('visit.title')}
        </h2>
        <p className="mt-6 max-w-[44ch] text-paper/70">{t('visit.body')}</p>
        <span
          data-rule
          className="mt-[8vh] block h-px w-full bg-gradient-to-r from-gold-light via-champagne/40 to-transparent rtl:bg-gradient-to-l"
          aria-hidden
        />
        <div className="mt-[8vh] grid gap-14 md:grid-cols-12">
          <div className="md:col-span-5">
            <ContactInfo />
          </div>
          <div className="md:col-span-6 md:col-start-7">
            <MapEmbed className="aspect-[4/3] w-full" />
          </div>
        </div>
      </div>
    </section>
  )
}
