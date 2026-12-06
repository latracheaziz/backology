import { useRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLang, useT } from '@/hooks/useLang'
import { clipReveal, driftIn, parallax, revealText, velocitySkew } from '@/lib/animations'
import { Seo } from '@/components/Seo'
import { Img } from '@/components/Img'
import { PageHeader } from '@/components/PageHeader'
import { TLink } from '@/components/TLink'
import { Magnetic } from '@/components/Magnetic'

type Item = { title: string; body: string }

/** The atelier: story, baking promise, signature concepts, and what comes next. */
export default function AtelierPage() {
  const { t, lang } = useLang()
  const tt = useT()
  const ref = useRef<HTMLElement>(null)
  const story = tt<string[]>('atelier.story')
  const promises = tt<Item[]>('pages.atelier.promises')
  const concepts = tt<Item[]>('pages.atelier.concepts')

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref)
      q('[data-arch]').forEach((el) => clipReveal(el))
      q('[data-par]').forEach((el) => parallax(el, 10))
      q('[data-h]').forEach((el) => revealText(el))
      driftIn(q('[data-drift]'))
      return velocitySkew(q('[data-par]'))
    },
    { scope: ref, dependencies: [lang] },
  )

  return (
    <main id="main" ref={ref}>
      <Seo titleKey="meta.atelier" />
      <PageHeader id="page-title" kicker={t('pages.atelier.kicker')} title={t('pages.atelier.title')} />

      <section aria-labelledby="page-title" className="wrap pb-[14vh]">
        <div
          data-arch
          className="arch aspect-[16/10] w-full bg-espresso md:aspect-[21/9] md:rounded-t-[50vw]"
        >
          <div data-par className="h-[120%] w-full -translate-y-[10%]">
            <Img
              slot="interior-wide"
              alt={t('atelier.alts.atelier-03')}
              sizes="100vw"
              className="block h-full w-full"
              imgClassName="h-full w-full object-cover"
            />
          </div>
        </div>
        <div className="mt-[12vh] grid gap-12 md:grid-cols-12">
          <h2 data-h className="display text-[clamp(38px,4.4vw,76px)] text-ivory md:col-span-5">
            {t('atelier.title')}
          </h2>
          <div className="space-y-6 text-paper/75 md:col-span-6 md:col-start-7">
            {story.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-ivory py-[14vh] text-ink" aria-labelledby="promise-title">
        <div className="wrap">
          <h2 id="promise-title" className="lab text-gold-deep">
            {t('pages.atelier.promiseTitle')}
          </h2>
          <ul className="mt-12 grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
            {promises.map((p) => (
              <li key={p.title} data-drift className="border-t border-vanilla pt-6">
                <h3 className="serif text-[30px] leading-tight">{p.title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-[#4a3a30]">{p.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="wrap py-[16vh]" aria-labelledby="concepts-title">
        <h2 id="concepts-title" className="lab text-champagne">
          {t('pages.atelier.conceptsTitle')}
        </h2>
        <div className="mt-14 grid gap-14 md:grid-cols-12">
          <div className="md:col-span-5">
            <div data-arch className="arch aspect-[4/5] bg-espresso">
              <div data-par className="h-[116%] w-full -translate-y-[8%]">
                <Img
                  slot="brunch-table"
                  alt={concepts[0]?.title ?? ''}
                  sizes="(max-width: 768px) 90vw, 40vw"
                  className="block h-full w-full"
                  imgClassName="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
          <ul className="space-y-12 md:col-span-6 md:col-start-7 md:self-center">
            {concepts.map((c) => (
              <li key={c.title}>
                <h3 data-h className="display text-[clamp(34px,3.4vw,58px)] text-ivory">
                  {c.title}
                </h3>
                <p className="mt-4 max-w-[46ch] text-paper/70">{c.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-white/10 py-[14vh]" aria-labelledby="next-title">
        <div className="wrap grid gap-10 md:grid-cols-12">
          <h2 id="next-title" className="lab text-champagne md:col-span-3">
            {t('pages.atelier.nextTitle')}
          </h2>
          <div className="md:col-span-8">
            <p className="serif text-[clamp(24px,2.4vw,38px)] leading-[1.35] text-creme">
              {t('pages.atelier.next')}
            </p>
            <div className="mt-12 flex flex-wrap gap-5">
              <Magnetic>
                <TLink to="/composer" className="btn-gold px-9 py-5" data-cursor="order">
                  <span data-magnetic-text>{t('nav.order')}</span>
                </TLink>
              </Magnetic>
              <TLink to="/collection" className="btn-ghost px-8 py-5 text-champagne">
                {t('nav.collection')}
              </TLink>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
