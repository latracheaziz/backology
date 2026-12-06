import { lazy, useRef, useState } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { hasWebGL, qualityTier } from '@/lib/device'
import { useLang, useT } from '@/hooks/useLang'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { revealText } from '@/lib/animations'
import { LazyCanvas } from '@/three/LazyCanvas'
import { Img } from '@/components/Img'
import { Magnetic } from '@/components/Magnetic'
import { TLink } from '@/components/TLink'

const ComposerScene = lazy(() => import('@/three/scenes/ComposerScene'))

/**
 * The invitation to the composer, and the page's one light chapter, in the colours of butter and crumb: an
 * opened croissant fills itself on a loop beside the three steps of an order.
 */
export function ComposeCta() {
  const { t, lang } = useLang()
  const tt = useT()
  const reduced = useReducedMotion()
  const ref = useRef<HTMLElement>(null)
  const [gl] = useState(() => hasWebGL())
  const [quality] = useState(() => qualityTier())
  const steps = tt<string[]>('compose.steps')

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref)
      revealText(q('[data-title]')[0], { start: 'top 88%', end: 'top 40%' })
    },
    { scope: ref, dependencies: [lang] },
  )

  return (
    <section
      ref={ref}
      id="compose"
      className="relative z-10 overflow-hidden bg-mie py-[14vh] text-fournil"
      aria-labelledby="compose-title"
    >
      <div className="wrap grid items-center gap-12 md:grid-cols-12">
        <div className="md:col-span-5">
          <p className="text-[15px] text-croute">{t('compose.kicker')}</p>
          <h2
            id="compose-title"
            data-title
            className="display mt-5 text-[clamp(48px,6.4vw,118px)] text-fournil"
          >
            {t('compose.title')}
          </h2>
          <p className="mt-7 max-w-[40ch] text-fournil/75">{t('compose.body')}</p>
          <ol className="mt-9 space-y-3 border-t border-fournil/15 pt-6">
            {steps.map((s, i) => (
              <li key={s} className="flex items-baseline gap-4 text-[16px]">
                <span className="serif w-6 shrink-0 text-[20px] text-croute tabular-nums">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <Magnetic strength={0.3}>
            <TLink
              to="/composer"
              className="mt-10 inline-flex h-14 items-center rounded-full bg-fournil px-8 text-[15px] text-mie transition-colors hover:bg-croute focus-visible:bg-croute"
              data-cursor="order"
            >
              <span data-magnetic-text>{t('compose.cta')}</span>
            </TLink>
          </Magnetic>
        </div>

        <div className="md:col-span-7">
          <div className="relative mx-auto aspect-[5/4] w-full max-w-[760px] overflow-hidden rounded-t-[50vw] bg-beurre">
            {gl ? (
              <LazyCanvas
                className="absolute inset-0"
                camera={{ position: [0, 1.2, 3], fov: 30 }}
                shadows={quality === 'high'}
                mode={reduced ? 'demand' : 'always'}
                maxDpr={quality === 'high' ? 1.75 : 1.4}
                label={t('compose.preview')}
              >
                <ComposerScene
                  quality={quality}
                  reduced={reduced}
                  demo={!reduced}
                  margin={1.3}
                  onLight
                  fillings={['turkey', 'cheddar', 'tomato']}
                />
              </LazyCanvas>
            ) : (
              <Img
                slot="collection-05"
                alt={t('compose.preview')}
                sizes="(max-width: 768px) 90vw, 50vw"
                className="absolute inset-0"
                imgClassName="h-full w-full object-contain p-[8%]"
              />
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
