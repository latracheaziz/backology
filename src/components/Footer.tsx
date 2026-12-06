import { useRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLang } from '@/hooks/useLang'
import { scrollToTarget } from '@/lib/scroll'
import { prefersReducedMotion } from '@/lib/device'
import { site } from '@/content/site'
import { socialIds, socialNames } from '@/content/social'
import { TLink } from './TLink'
import { Wordmark } from './Logo'
import { LangSwitcher } from './Chrome'

/** Footer: links, socials, language, and a giant wordmark that rises as you reach the end. */
export function Footer() {
  const { t, lang } = useLang()
  const ref = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      if (prefersReducedMotion()) return
      const giant = ref.current?.querySelector('[data-giant]')
      if (!giant) return
      gsap.fromTo(
        giant,
        { yPercent: 70, scaleY: 1.25, transformOrigin: '50% 100%' },
        {
          yPercent: 0,
          scaleY: 1,
          ease: 'none',
          scrollTrigger: { trigger: ref.current, start: 'top bottom', end: 'bottom bottom', scrub: 1 },
        },
      )
    },
    { scope: ref, dependencies: [lang] },
  )

  const year = new Date().getFullYear()
  const wa = site.contact.whatsapp
  const profiles = socialIds.filter((id) => site.social[id])

  return (
    <footer ref={ref} className="relative overflow-hidden bg-noir pt-24 text-paper md:pt-32">
      <div className="wrap grid gap-12 md:grid-cols-12">
        <div className="md:col-span-5">
          <p className="serif text-[clamp(30px,3.2vw,48px)] leading-[1.1] text-creme">
            {t('footer.tagline')}
          </p>
          <p className="lab mt-6 text-muted">{t('footer.baked')}</p>
        </div>
        <nav aria-label={t('footer.explore')} className="md:col-span-2 md:col-start-7">
          <h2 className="lab mb-5 text-champagne">{t('footer.explore')}</h2>
          <ul className="space-y-2.5">
            {[
              ['/', 'nav.home'],
              ['/collection', 'nav.collection'],
              ['/atelier', 'nav.atelier'],
              ['/contact', 'nav.contact'],
              ['/composer', 'nav.order'],
            ].map(([to, key]) => (
              <li key={to}>
                <TLink to={to} className="u-link text-paper/80 hover:text-paper">
                  {t(key)}
                </TLink>
              </li>
            ))}
          </ul>
        </nav>
        {/* only the channels that exist; the column waits until there is at least one */}
        {(profiles.length > 0 || wa) && (
          <div className="md:col-span-2">
            <h2 className="lab mb-5 text-champagne">{t('footer.follow')}</h2>
            <ul className="space-y-2.5 text-paper/80">
              {profiles.map((id) => (
                <li key={id}>
                  <a
                    className="u-link hover:text-paper"
                    href={site.social[id]!}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {socialNames[id]}
                  </a>
                </li>
              ))}
              {wa && (
                <li>
                  <a
                    className="u-link hover:text-paper"
                    href={`https://wa.me/${wa}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    WhatsApp
                  </a>
                </li>
              )}
            </ul>
          </div>
        )}
        <div className="md:col-span-2 md:col-start-11">
          <h2 className="lab mb-4 text-champagne">{t('footer.language')}</h2>
          <LangSwitcher className="-ms-2" />
        </div>
      </div>

      <div className="wrap mt-20 overflow-hidden pb-4 md:mt-28" aria-hidden>
        <Wordmark data-giant variant="gold" className="block h-auto w-full" />
      </div>

      <div className="wrap flex flex-col gap-3 border-t border-white/[0.08] py-6 text-muted sm:flex-row sm:items-center sm:justify-between">
        <p className="lab">{t('footer.rights', { year })}</p>
        <button
          type="button"
          className="lab u-link self-start text-paper/70 hover:text-paper sm:self-auto"
          onClick={() => scrollToTarget(0)}
        >
          {t('footer.top')} ↑
        </button>
      </div>
    </footer>
  )
}
