/**
 * Site-wide configuration. Edit here — components read everything from this file.
 * Values set to `null` render a designed "to be confirmed" state instead of invented data.
 */
import type { SocialId } from './social'

export type Lang = 'en' | 'ar'

export const site = {
  brand: {
    /** The brand profile spells it BAKEOLOGY (بيكولوجي). Change once here if needed. */
    name: 'BAKEOLOGY',
    display: 'Bakeology',
    nameAr: 'بيكولوجي',
  },
  /** Used for canonical URLs, Open Graph and JSON-LD. Set VITE_SITE_URL in .env for production. */
  url: (import.meta.env.VITE_SITE_URL as string | undefined) ?? 'https://www.example.com',
  /** English and Arabic, the two editions of the brand profile. English is the default. */
  languages: ['en', 'ar'] as Lang[],
  defaultLanguage: 'en' as Lang,
  currency: {
    /** Saudi riyal: the brand profile places Bakeology in Saudi Arabia. */
    code: 'SAR',
    /** Intl locale per UI language — `-u-nu-latn` keeps Latin digits in Arabic, matching the lab labels. */
    locale: { en: 'en-SA', ar: 'ar-SA-u-nu-latn' } as Record<Lang, string>,
  },
  contact: {
    /** e.g. 'Rue …, Quartier …' */
    address: null as string | null,
    city: null as string | null,
    /** International format, e.g. '+966 50 000 0000' */
    phone: null as string | null,
    /** Digits only with country code, e.g. '966500000000' — enables the WhatsApp button. */
    whatsapp: null as string | null,
    email: null as string | null,
    /** e.g. [{ days: 'Su-Th', opens: '06:30', closes: '23:00' }, { days: 'Fr-Sa', opens: '08:00', closes: '24:00' }]
     *  — schema.org format; Mo-Su, Su-Th, Fr-Sa, Mo-Fr and Sa-Su are translated */
    hours: null as { days: string; opens: string; closes: string }[] | null,
    /** Set both to embed the dark-styled OpenStreetMap. */
    map: { lat: null as number | null, lng: null as number | null, zoom: 16 },
  },
  /**
   * Social accounts: the full profile URL of each, e.g. 'https://www.instagram.com/yourhandle'. The contact
   * page shows all eight (a network left at null reads "coming soon"); the footer lists only those set.
   */
  social: {
    instagram: null,
    facebook: null,
    tiktok: null,
    snapchat: null,
    pinterest: null,
    x: null,
    threads: null,
    youtube: null,
  } as Record<SocialId, string | null>,
  /** POST endpoint for the order form (Formspree, Make, your API…). Without it, the form simulates success. */
  orderEndpoint: (import.meta.env.VITE_ORDER_ENDPOINT as string | undefined) ?? null,
} as const

export const formatPrice = (value: number, lang: Lang) =>
  new Intl.NumberFormat(site.currency.locale[lang], {
    style: 'currency',
    currency: site.currency.code,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value)
