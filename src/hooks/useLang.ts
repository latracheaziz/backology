import { useTranslation } from 'react-i18next'
import type { Lang } from '@/content/site'

/** Current language + helpers. */
export function useLang() {
  const { t, i18n } = useTranslation()
  const lang = (i18n.resolvedLanguage ?? 'en') as Lang
  return { t, i18n, lang, rtl: lang === 'ar' }
}

/** Typed helper for arrays/objects stored in locale files. */
export function useT() {
  const { t } = useTranslation()
  return <T>(key: string) => t(key, { returnObjects: true }) as unknown as T
}
