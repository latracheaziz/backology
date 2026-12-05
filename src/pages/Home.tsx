import { lazy, Suspense, useEffect, useState } from 'react'
import { hasWebGL, qualityTier } from '@/lib/device'
import { loader } from '@/lib/loader'
import { useLang } from '@/hooks/useLang'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { useIsMobile } from '@/hooks/useMediaQuery'
import { Seo } from '@/components/Seo'
import { Img } from '@/components/Img'
import { AnatomyDiagram } from '@/components/AnatomyDiagram'
import { Hero } from '@/sections/Hero'
import { Anatomy } from '@/sections/Anatomy'
import { Manifesto } from '@/sections/Manifesto'
import { Collection } from '@/sections/Collection'
import { Laboratory } from '@/sections/Laboratory'
import { Glaze } from '@/sections/Glaze'
import { Atelier } from '@/sections/Atelier'
import { MacaronTower } from '@/sections/MacaronTower'
import { Testimonials } from '@/sections/Testimonials'
import { OrderCta } from '@/sections/OrderCta'

const StageCanvas = lazy(() => {
  loader.progress('stage', 0.15)
  return import('@/three/StageCanvas')
})

/**
 * Home: the stage canvas (hero specimen + anatomy explosion) is sticky behind the first two sections;
 * every later 3D moment has its own lazily-mounted canvas.
 */
export default function Home() {
  const { t, rtl } = useLang()
  const reduced = useReducedMotion()
  const mobile = useIsMobile()
  const [gl] = useState(() => hasWebGL())
  const [quality] = useState(() => qualityTier())

  // The preloader waits for the stage (chunk → renderer → compiled shaders → first frames).
  useEffect(() => {
    if (gl) loader.add('stage')
  }, [gl])

  return (
    <main id="main">
      <Seo />
      <div className="relative">
        <div
          className="sticky top-0 z-0 -mb-[100svh] h-[100svh] overflow-hidden"
          aria-hidden={!gl || undefined}
        >
          {gl ? (
            <Suspense fallback={null}>
              <StageCanvas quality={quality} rtl={rtl} reduced={reduced} label={t('hero.specimen')} />
            </Suspense>
          ) : (
            <>
              <Img
                slot={mobile ? 'hero-poster-portrait' : 'hero-poster'}
                alt=""
                priority
                className="absolute inset-0"
                imgClassName="h-full w-full object-cover opacity-70"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-noir via-noir/40 to-transparent" />
            </>
          )}
        </div>
        <Hero />
        {gl && !reduced && <Anatomy />}
      </div>
      {(!gl || reduced) && <AnatomyDiagram />}
      <Manifesto />
      <Collection />
      <Laboratory />
      <Glaze />
      <Atelier />
      <MacaronTower />
      <Testimonials />
      <OrderCta />
    </main>
  )
}
