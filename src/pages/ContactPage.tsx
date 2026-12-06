import { useLang } from '@/hooks/useLang'
import { Seo } from '@/components/Seo'
import { PageHeader } from '@/components/PageHeader'
import { TLink } from '@/components/TLink'
import { ContactInfo } from '@/components/ContactInfo'
import { MapEmbed } from '@/components/MapEmbed'
import { SocialBox } from '@/sections/SocialBox'

/** Contact: the social networks (a box of bonbons that opens on scroll), then how to write, call or visit. */
export default function ContactPage() {
  const { t } = useLang()
  return (
    <main id="main">
      <Seo titleKey="meta.contact" />
      <PageHeader id="page-title" kicker={t('pages.contact.kicker')} title={t('pages.contact.title')}>
        <p>{t('pages.contact.intro')}</p>
      </PageHeader>

      <SocialBox />

      <section className="border-t border-white/10 py-[14vh]" aria-labelledby="write-title">
        <div className="wrap grid gap-16 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="lab text-champagne">{t('pages.contact.visit.kicker')}</p>
            <h2
              id="write-title"
              className="display mt-6 max-w-[13ch] text-[clamp(40px,4.6vw,80px)] text-ivory"
            >
              {t('pages.contact.visit.title')}
            </h2>
            <p className="mt-6 max-w-[46ch] text-paper/70">{t('pages.contact.visit.body')}</p>
            <TLink to="/composer" className="btn-gold mt-10 h-12 rounded-full px-7" data-cursor="order">
              {t('pages.contact.visit.cta')}
            </TLink>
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
