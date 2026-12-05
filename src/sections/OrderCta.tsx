import { useRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLang } from '@/hooks/useLang'
import { revealText, drawLine } from '@/lib/animations'
import { scrollToTarget } from '@/lib/scroll'
import { Magnetic } from '@/components/Magnetic'
import { OrderForm } from '@/components/OrderForm'
import { ContactInfo } from '@/components/ContactInfo'
import { MapEmbed } from '@/components/MapEmbed'

/** Orders & visit: one huge line, a magnetic gold button, the request form, contact and map. */
export function OrderCta() {
  const { t, lang } = useLang()
  const ref = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref)
      revealText(q('[data-title]')[0], { start: 'top 92%', end: 'top 45%' })
      drawLine(q('[data-rule]')[0])
    },
    { scope: ref, dependencies: [lang] },
  )

  return (
    <section
      ref={ref}
      id="order"
      className="relative z-10 bg-noir pb-[14vh] pt-[12vh]"
      aria-labelledby="order-title"
    >
      <div className="wrap">
        <p className="lab text-champagne">{t('order.kicker')}</p>
        <h2 id="order-title" data-title className="display mt-6 text-[clamp(60px,11vw,210px)] text-ivory">
          {t('order.title')}
        </h2>
        <div className="mt-10 flex flex-wrap items-end justify-between gap-10">
          <p className="max-w-[46ch] text-paper/70">{t('order.intro')}</p>
          <Magnetic strength={0.4}>
            <button
              type="button"
              onClick={() => scrollToTarget('#order-form', { offset: -120 })}
              className="btn-gold h-36 w-36 rounded-full md:h-44 md:w-44"
              data-cursor="order"
            >
              <span data-magnetic-text>{t('order.start')}</span>
            </button>
          </Magnetic>
        </div>
        <span
          data-rule
          className="mt-[10vh] block h-px w-full bg-gradient-to-r from-gold-light via-champagne/40 to-transparent rtl:bg-gradient-to-l"
          aria-hidden
        />

        <div className="mt-[10vh] grid gap-16 lg:grid-cols-12">
          <div id="order-form" className="lg:col-span-7">
            <h3 className="lab mb-8 text-champagne">{t('order.formTitle')}</h3>
            <OrderForm />
          </div>
          <div className="space-y-10 lg:col-span-4 lg:col-start-9">
            <ContactInfo />
            <MapEmbed className="aspect-[4/5] w-full max-w-[420px]" />
          </div>
        </div>
      </div>
    </section>
  )
}
