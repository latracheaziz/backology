import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useLang } from '@/hooks/useLang'
import { site } from '@/content/site'

const OG_LOCALE = { en: 'en_US', ar: 'ar_SA' } as const

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = content
}

/** Per-page title, description, Open Graph and canonical — kept in sync with the language. */
export function Seo({ titleKey = 'meta.title' }: { titleKey?: string }) {
  const { t, lang } = useLang()
  const { pathname } = useLocation()
  useEffect(() => {
    const title = t(titleKey)
    const description = t('meta.description')
    document.title = title
    setMeta('name', 'description', description)
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', description)
    setMeta('property', 'og:locale', OG_LOCALE[lang])
    setMeta('property', 'og:url', site.url + pathname)
    setMeta('name', 'twitter:title', title)
    setMeta('name', 'twitter:description', description)
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.appendChild(canonical)
    }
    canonical.href = site.url + pathname
  }, [t, lang, titleKey, pathname])
  return null
}
