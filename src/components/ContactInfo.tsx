import type { ReactNode } from 'react'
import { useLang } from '@/hooks/useLang'
import { site } from '@/content/site'

/**
 * Address / hours / phone / socials. Only the details that are set are listed; with none set yet, the block
 * shows the "opening soon" note alone rather than a column of "to be confirmed" rows.
 */
export function ContactInfo({ className = '' }: { className?: string }) {
  const { t } = useLang()
  const c = site.contact
  const nothing = !c.address && !c.phone && !c.hours && !c.email && !c.whatsapp

  const rows: { label: string; value: ReactNode }[] = [
    {
      label: t('contact.address'),
      value: c.address ? (
        <address className="not-italic">{[c.address, c.city].filter(Boolean).join(', ')}</address>
      ) : null,
    },
    {
      label: t('contact.hours'),
      value: c.hours ? (
        <ul>
          {c.hours.map((h) => (
            <li key={h.days} dir="auto">
              {t(`contact.days.${h.days}`, { defaultValue: h.days })} ·{' '}
              <span dir="ltr">
                {h.opens}–{h.closes}
              </span>
            </li>
          ))}
        </ul>
      ) : null,
    },
    {
      label: t('contact.phone'),
      value: c.phone ? (
        <a href={`tel:${c.phone.replace(/\s/g, '')}`} dir="ltr" className="u-link">
          {c.phone}
        </a>
      ) : null,
    },
    {
      label: t('contact.email'),
      value: c.email ? (
        <a href={`mailto:${c.email}`} dir="ltr" className="u-link">
          {c.email}
        </a>
      ) : null,
    },
    {
      label: t('contact.whatsappLabel'),
      value: c.whatsapp ? (
        <a href={`https://wa.me/${c.whatsapp}`} target="_blank" rel="noreferrer" className="u-link" dir="ltr">
          +{c.whatsapp}
        </a>
      ) : null,
    },
  ].filter((r) => r.value !== null)

  return (
    <div className={className}>
      <h3 className="lab text-champagne">{t('contact.title')}</h3>
      {nothing && (
        <div className="mt-6 border-s border-champagne/50 ps-5">
          <p className="serif text-[28px] leading-tight text-ivory">{t('contact.opening')}</p>
          <p className="mt-2 max-w-[36ch] text-[15px] text-paper/65">{t('contact.openingBody')}</p>
        </div>
      )}
      {rows.length > 0 && (
        <dl className="mt-8 divide-y divide-white/10 border-y border-white/10">
          {rows.map((r) => (
            <div key={r.label} className="grid grid-cols-[110px_1fr] gap-4 py-4">
              <dt className="lab lab-sm pt-1 text-muted">{r.label}</dt>
              <dd className="text-paper/85">{r.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {c.whatsapp && (
        <a
          href={`https://wa.me/${c.whatsapp}`}
          target="_blank"
          rel="noreferrer"
          className="btn-ghost mt-8 px-6 py-4 text-champagne"
        >
          {t('contact.whatsapp')}
        </a>
      )}
    </div>
  )
}
