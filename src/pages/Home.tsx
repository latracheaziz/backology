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
import { Manifesto } from '@/sections/Manifesto'
import { Collection } from '@/sections/Collection'
import { Laboratory } from '@/sections/Laboratory'
import { Atelier } from '@/sections/Atelier'
import { Counter } from '@/sections/Counter'
import { Testimonials } from '@/sections/Testimonials'
import { ComposeCta } from '@/sections/ComposeCta'
import { Visit } from '@/sections/Visit'

const StageCanvas = lazy(() => {
  loader.progress('stage', 0.15)
  return import('@/three/StageCanvas')
})

/**
 * Home: the stage canvas (the entrance world the hero flies through) is sticky behind the hero; every later 3D
 * moment (the viennoiserie counter, the composer teaser) has its own lazily-mounted canvas.
 */
export default function Home() {
  const { t } = useLang()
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
              <StageCanvas quality={quality} reduced={reduced} label={t('hero.scene')} />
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
      </div>
      <AnatomyDiagram />
      <Manifesto />
      <Collection />
      <Laboratory />
      <Atelier />
      <Counter />
      <Testimonials />
      <ComposeCta />
      <Visit />
    </main>
  )
}
