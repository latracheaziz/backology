import i18n, { type BackendModule } from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import en from '@/content/locales/en.json'
import { site, type Lang } from '@/content/site'

/**
 * English (the default) ships in the main bundle; Arabic is a separate chunk, fetched when a visitor arrives in
 * Arabic or hovers its button in the switcher.
 */
const lazyLocales: BackendModule = {
  type: 'backend',
  init() {},
  read(lng, _ns, done) {
    if (lng !== 'ar') return done(null, {})
    import('@/content/locales/ar.json').then((m) => done(null, m.default)).catch((e: Error) => done(e, null))
  },
}

export const applyDocumentLanguage = (lng: string) => {
  const code = lng.slice(0, 2)
  const lang = (site.languages as string[]).includes(code) ? code : site.defaultLanguage
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
}

/** Resolves once the starting language is loaded: main.tsx renders the app after it. */
export const i18nReady = i18n
  .use(LanguageDetector)
  .use(lazyLocales)
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en } },
    partialBundledLanguages: true,
    // the app renders only after i18nReady and switches language behind the curtain, so nothing needs Suspense
    react: { useSuspense: false },
    fallbackLng: site.defaultLanguage,
    supportedLngs: site.languages,
    load: 'languageOnly',
    // an explicit choice (?lang=ar or a previous visit) wins; otherwise a browser set to Arabic gets Arabic
    detection: {
      order: ['querystring', 'localStorage', 'navigator'],
      lookupQuerystring: 'lang',
      // a browser reports 'ar-SA' or 'en-GB': keep the language only, so it is also what gets remembered
      convertDetectedLanguage: (l: string) => l.slice(0, 2),
      caches: ['localStorage'],
    },
    interpolation: { escapeValue: false },
  })

applyDocumentLanguage(i18n.resolvedLanguage ?? site.defaultLanguage)
i18n.on('languageChanged', applyDocumentLanguage)

/** Fetches a language's strings ahead of a switch (hover / focus on its button). */
export const preloadLanguage = (lng: Lang) => void i18n.loadLanguages(lng)

export const currentLang = (): Lang => (i18n.resolvedLanguage as Lang) ?? site.defaultLanguage
export default i18n
