import { useRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLang } from '@/hooks/useLang'
import { clipReveal } from '@/lib/animations'
import { Seo } from '@/components/Seo'
import { Img } from '@/components/Img'
import { PageHeader } from '@/components/PageHeader'
import { OrderForm } from '@/components/OrderForm'
import { ContactInfo } from '@/components/ContactInfo'
import { MapEmbed } from '@/components/MapEmbed'

/** Occasions, gifting and the request form, with contact details and the map. */
export default function OrderPage() {
  const { t, lang } = useLang()
  const ref = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref)
      q('[data-arch]').forEach((el) => clipReveal(el))
    },
    { scope: ref, dependencies: [lang] },
  )

  return (
    <main id="main" ref={ref}>
      <Seo titleKey="meta.order" />
      <PageHeader id="page-title" kicker={t('pages.order.kicker')} title={t('pages.order.title')}>
        <p>{t('pages.order.intro')}</p>
      </PageHeader>

      <section className="wrap grid gap-12 pb-[12vh] md:grid-cols-12" aria-labelledby="gift-title">
        <div className="md:col-span-5">
          <div data-arch className="arch aspect-[4/5] bg-espresso">
            <Img
              slot="brunch-table"
              alt={t('pages.order.giftingTitle')}
              sizes="(max-width: 768px) 90vw, 40vw"
              className="block h-full w-full"
              imgClassName="h-full w-full object-cover"
            />
          </div>
        </div>
        <div className="md:col-span-5 md:col-start-8 md:self-end">
          <h2 id="gift-title" className="display text-[clamp(36px,4vw,68px)] text-ivory">
            {t('pages.order.giftingTitle')}
          </h2>
          <p className="mt-6 text-paper/70">{t('pages.order.gifting')}</p>
        </div>
      </section>

      <section className="border-t border-white/10 py-[14vh]" aria-labelledby="form-title">
        <div className="wrap grid gap-16 lg:grid-cols-12">
          <div id="order-form" className="lg:col-span-7">
            <h2 id="form-title" className="display mb-12 text-[clamp(40px,4.6vw,80px)] text-ivory">
              {t('order.title')}
            </h2>
            <OrderForm idPrefix="page" />
          </div>
          <div className="space-y-10 lg:col-span-4 lg:col-start-9">
            <ContactInfo />
            <MapEmbed className="aspect-[4/5] w-full max-w-[420px]" />
          </div>
        </div>
      </section>
    </main>
  )
}
