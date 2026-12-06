import { useRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLang } from '@/hooks/useLang'
import { clipReveal, parallax, revealText, velocitySkew } from '@/lib/animations'
import { collection, ingredients, menuCollections } from '@/content/data'
import { formatPrice } from '@/content/site'
import { Seo } from '@/components/Seo'
import { Img } from '@/components/Img'
import { PageHeader } from '@/components/PageHeader'
import { TLink } from '@/components/TLink'
import { Magnetic } from '@/components/Magnetic'

/** The menu, arranged around the moments of the day, plus the signature pieces and their prices. */
export default function CollectionPage() {
  const { t, lang } = useLang()
  const ref = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref)
      q('[data-arch]').forEach((el) => clipReveal(el))
      q('[data-par]').forEach((el) => parallax(el, 8))
      q('[data-h]').forEach((el) => revealText(el))
      return velocitySkew(q('[data-par]'))
    },
    { scope: ref, dependencies: [lang] },
  )

  return (
    <main id="main" ref={ref}>
      <Seo titleKey="meta.collection" />
      <PageHeader id="page-title" kicker={t('pages.collection.kicker')} title={t('pages.collection.title')}>
        <p>{t('pages.collection.intro')}</p>
      </PageHeader>

      <section aria-labelledby="page-title" className="wrap space-y-[16vh] pb-[16vh]">
        {menuCollections.map((m, i) => (
          <article key={m.id} className="grid items-center gap-10 md:grid-cols-12">
            <div className={`md:col-span-5 ${i % 2 ? 'md:order-2 md:col-start-8' : ''}`}>
              <div data-arch className="arch aspect-[4/5] w-full bg-espresso">
                <div data-par className="h-[116%] w-full -translate-y-[8%]">
                  <Img
                    slot={m.slot}
                    alt={t(`pages.collection.items.${m.id}.name`)}
                    sizes="(max-width: 768px) 90vw, 40vw"
                    className="block h-full w-full"
                    imgClassName="h-full w-full object-cover"
                  />
                </div>
              </div>
            </div>
            <div className={`md:col-span-5 ${i % 2 ? 'md:order-1 md:col-start-2' : 'md:col-start-8'}`}>
              <h2 data-h className="display text-[clamp(38px,4.4vw,76px)] text-ivory">
                {t(`pages.collection.items.${m.id}.name`)}
              </h2>
              <p className="mt-6 max-w-[40ch] text-paper/70">{t(`pages.collection.items.${m.id}.body`)}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="border-t border-white/10 bg-espresso/40 py-[14vh]" aria-labelledby="sig-title">
        <div className="wrap">
          <h2 id="sig-title" className="lab text-champagne">
            {t('pages.collection.signature')}
          </h2>
          <ul className="mt-12 divide-y divide-white/10 border-y border-white/10">
            {collection.map((c) => (
              <li
                key={c.id}
                className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 py-6 md:grid-cols-[2fr_1.2fr_3fr_auto]"
              >
                <h3 className="serif text-[clamp(24px,2.2vw,34px)] leading-tight text-ivory">
                  {t(`collection.items.${c.id}.name`)}
                </h3>
                <p className="lab tabular-nums text-champagne md:order-last">{formatPrice(c.price, lang)}</p>
                <p className="lab lab-sm text-muted">{t(`collection.items.${c.id}.category`)}</p>
                <p className="col-span-2 text-[15px] text-paper/65 md:col-span-1">
                  {t(`collection.items.${c.id}.notes`)}
                </p>
              </li>
            ))}
          </ul>
          <p className="lab lab-sm mt-8 max-w-[70ch] text-muted">{t('pages.collection.availability')}</p>
        </div>
      </section>

      <section className="wrap py-[14vh]" aria-labelledby="ing-title">
        <h2 id="ing-title" className="lab text-champagne">
          {t('ingredients.title')}
        </h2>
        <ul className="mt-12 grid grid-cols-2 gap-6 md:grid-cols-4">
          {ingredients.map((g) => (
            <li key={g.id}>
              <div data-arch className="arch aspect-[3/4] bg-espresso">
                <Img
                  slot={g.slot}
                  alt={t(`ingredients.${g.id}`)}
                  sizes="(max-width: 768px) 45vw, 22vw"
                  className="block h-full w-full"
                  imgClassName="h-full w-full object-cover"
                />
              </div>
              <p className="lab lab-sm mt-4 text-paper/80">{t(`ingredients.${g.id}`)}</p>
            </li>
          ))}
        </ul>
        <div className="mt-[12vh]">
          <Magnetic>
            <TLink to="/composer" className="btn-gold px-10 py-5" data-cursor="order">
              <span data-magnetic-text>{t('compose.cta')}</span>
            </TLink>
          </Magnetic>
        </div>
      </section>
    </main>
  )
}
