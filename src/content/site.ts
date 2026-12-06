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
  url: ((import.meta.env.VITE_SITE_URL as string | undefined) ?? 'https://www.example.com').replace(
    /\/+$/,
    '',
  ),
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
  /**
   * Optional POST endpoint (Formspree, Make, your own API…): each order from the composer is sent there as JSON.
   * Orders also open WhatsApp when `contact.whatsapp` is set. With neither, the composer still works and tells
   * the visitor that online ordering is not connected yet.
   */
  orderEndpoint: (import.meta.env.VITE_ORDER_ENDPOINT as string | undefined) ?? null,
  /** Pickup orders from the composer page. */
  ordering: {
    /** The bakery's clock: pickup times are computed and shown in this time zone, wherever the visitor is. */
    timeZone: 'Asia/Riyadh',
    /** Minutes the kitchen needs. The earliest pickup is now + this, rounded up to the next slot. */
    minPrepMinutes: 20,
    /** Spacing of the pickup times offered. */
    slotMinutes: 15,
    /** Pickup times are offered for today and the next N days. */
    daysAhead: 1,
    /** Hours used for pickup times until `contact.hours` is set (never displayed). Same format as `hours`. */
    fallbackHours: [{ days: 'Mo-Su', opens: '07:00', closes: '23:00' }] as {
      days: string
      opens: string
      closes: string
    }[],
    maxQuantity: 12,
    maxFillings: 4,
    noteMaxLength: 200,
  },
  /**
   * The composer's menu. Prices in the currency above (placeholders: set the real ones). Names and descriptions
   * live in locales → composer.fillings.<id>; `color` tints the swatch and the 3D filling.
   */
  composer: {
    /** The sliced butter croissant everything goes into. */
    basePrice: 9,
    fillings: {
      savoury: [
        { id: 'turkey', price: 6, color: '#e3aa98' },
        { id: 'emmental', price: 4, color: '#f2dc8c' },
        { id: 'cheddar', price: 4, color: '#ee9b35' },
        { id: 'mozzarella', price: 5, color: '#f6f1e4' },
        { id: 'tomato', price: 2, color: '#d6402c' },
        { id: 'salmon', price: 12, color: '#f08a5e' },
        { id: 'caviar', price: 35, color: '#1d1a19' },
        { id: 'corn', price: 2, color: '#f3c33c' },
      ],
      sweet: [
        { id: 'chocolate', price: 4, color: '#4a2414' },
        { id: 'pistachio', price: 7, color: '#9db35a' },
        { id: 'praline', price: 6, color: '#a8683a' },
        { id: 'strawberry', price: 5, color: '#d63a45' },
        { id: 'caramel', price: 4, color: '#c47a2a' },
        { id: 'qishta', price: 6, color: '#fbf3e2' },
      ],
    },
  },
} as const

export type FillingStyle = keyof typeof site.composer.fillings
export type FillingId = (typeof site.composer.fillings)[FillingStyle][number]['id']
export const allFillings = [...site.composer.fillings.savoury, ...site.composer.fillings.sweet]

export const formatPrice = (value: number, lang: Lang) =>
  new Intl.NumberFormat(site.currency.locale[lang], {
    style: 'currency',
    currency: site.currency.code,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value)
