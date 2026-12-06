import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { LazyMotion, MotionConfig } from 'framer-motion'
import { ScrollTrigger } from '@/lib/gsap'
import { startScroll, stopScroll, scrollToTarget, scrollMemory } from '@/lib/scroll'
import { loader } from '@/lib/loader'
import { isDebug, prefersReducedMotion } from '@/lib/device'
import { loadMotionFeatures } from '@/lib/motion'
import { useMouse } from '@/hooks/useMouse'
import { useLang } from '@/hooks/useLang'
import { arabicSample, criticalFonts, criticalFontsAr } from '@/styles/fonts'
import { site } from '@/content/site'
import en from '@/content/locales/en.json'
import { Nav } from '@/components/Nav'
import { Footer } from '@/components/Footer'
import { Preloader } from '@/components/Preloader'
import { Curtain } from '@/components/Curtain'
import { Cursor } from '@/components/Cursor'
import { Grain, ScrollProgress } from '@/components/Chrome'
import Home from '@/pages/Home'

const CollectionPage = lazy(() => import('@/pages/CollectionPage'))
const AtelierPage = lazy(() => import('@/pages/AtelierPage'))
const ComposerPage = lazy(() => import('@/pages/ComposerPage'))
const ContactPage = lazy(() => import('@/pages/ContactPage'))
const NotFound = lazy(() => import('@/pages/NotFound'))
const DebugPanel = import.meta.env.DEV ? lazy(() => import('@/dev/DebugPanel')) : null

function useJsonLd() {
  useEffect(() => {
    const c = site.contact
    const data: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Bakery',
      name: site.brand.display,
      alternateName: site.brand.nameAr,
      url: site.url,
      image: `${site.url}/images/og-image.jpg`,
      logo: `${site.url}/logo/bakeology-seal-gold.svg`,
      description: en.meta.description,
      servesCuisine: ['Croissants', 'Viennoiserie', 'French bakery'],
      currenciesAccepted: site.currency.code,
      // the menu is the collection page; prices stay out of the markup until the real ones are set
      hasMenu: `${site.url}/collection`,
      // ordering happens on the composer page (pickup, made to order)
      potentialAction: {
        '@type': 'OrderAction',
        target: { '@type': 'EntryPoint', urlTemplate: `${site.url}/composer`, inLanguage: site.languages },
        deliveryMethod: 'http://purl.org/goodrelations/v1#DeliveryModePickUp',
      },
    }
    if (c.phone) data.telephone = c.phone
    if (c.email) data.email = c.email
    if (c.address)
      data.address = {
        '@type': 'PostalAddress',
        streetAddress: c.address,
        addressLocality: c.city ?? undefined,
        addressCountry: 'SA',
      }
    if (c.map.lat !== null && c.map.lng !== null)
      data.geo = { '@type': 'GeoCoordinates', latitude: c.map.lat, longitude: c.map.lng }
    if (c.hours) data.openingHours = c.hours.map((h) => `${h.days} ${h.opens}-${h.closes}`)
    const profiles = Object.values(site.social).filter((u): u is string => !!u)
    if (profiles.length) data.sameAs = profiles
    const el = document.createElement('script')
    el.type = 'application/ld+json'
    el.textContent = JSON.stringify(data)
    document.head.appendChild(el)
    return () => el.remove()
  }, [])
}

export default function App() {
  const location = useLocation()
  const { t, lang } = useLang()
  const firstLang = useRef(true)
  useMouse()
  useJsonLd()

  useEffect(() => {
    startScroll()
    return () => stopScroll()
  }, [])

  // Preloader task: fonts for the first screen.
  useEffect(() => {
    loader.add('fonts')
    const fonts = criticalFonts.map((f) => document.fonts.load(f))
    if (lang === 'ar') fonts.push(...criticalFontsAr.map((f) => document.fonts.load(f, arabicSample)))
    void Promise.all(fonts)
      .catch(() => undefined)
      .finally(() => {
        loader.done('fonts')
        ScrollTrigger.refresh()
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Route change: jump to top (or to the hash) and recompute triggers.
  useLayoutEffect(() => {
    if (!location.hash) scrollToTarget(0, { immediate: true })
    const id = window.setTimeout(() => {
      ScrollTrigger.refresh()
      if (location.hash) scrollToTarget(location.hash, { offset: -40 })
    }, 120)
    return () => clearTimeout(id)
  }, [location.pathname, location.hash])

  // Language change: the page remounts under the curtain — restore the scroll position afterwards.
  useLayoutEffect(() => {
    if (firstLang.current) {
      firstLang.current = false
      return
    }
    const y = scrollMemory.y
    const id = window.setTimeout(() => {
      ScrollTrigger.refresh()
      scrollToTarget(y, { immediate: true })
    }, 60)
    return () => clearTimeout(id)
  }, [lang])

  return (
    <LazyMotion features={loadMotionFeatures} strict>
      <MotionConfig reducedMotion={prefersReducedMotion() ? 'always' : 'user'}>
        <a
          href="#main"
          className="lab fixed start-4 top-4 z-[110] -translate-y-24 bg-champagne px-4 py-3 text-noir focus:translate-y-0"
        >
          {t('nav.skip')}
        </a>
        <Nav />
        <ScrollProgress />
        <Suspense fallback={<div className="h-[100svh]" />}>
          <Routes location={location} key={`${location.pathname}|${lang}`}>
            <Route path="/" element={<Home />} />
            <Route path="/collection" element={<CollectionPage />} />
            <Route path="/atelier" element={<AtelierPage />} />
            <Route path="/composer" element={<ComposerPage />} />
            <Route path="/order" element={<Navigate to="/composer" replace />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
        <Footer />
        <Curtain />
        <Cursor />
        <Grain />
        <Preloader />
        {DebugPanel && isDebug() && (
          <Suspense fallback={null}>
            <DebugPanel />
          </Suspense>
        )}
      </MotionConfig>
    </LazyMotion>
  )
}
