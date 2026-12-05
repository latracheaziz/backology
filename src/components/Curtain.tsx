import { useEffect } from 'react'
import { useAnimate } from 'framer-motion/mini'
import { registerCurtain } from '@/lib/transition'
import { prefersReducedMotion } from '@/lib/device'
import { EASE } from '@/lib/motion'
import { Seal } from './Logo'

type Style = Partial<
  Record<
    | 'transform'
    | 'opacity'
    | 'borderTopLeftRadius'
    | 'borderTopRightRadius'
    | 'borderBottomLeftRadius'
    | 'borderBottomRightRadius',
    string
  >
>

/** Writes the end state of an animation to inline style, so the element stays put once it finishes. */
const commit = (el: HTMLElement | SVGElement, style: Style) => Object.assign(el.style, style)

/**
 * Cream curtain with the seal, animated with Framer Motion (the WAAPI-based mini build keeps it light).
 * It rises with an arched top edge to cover the page while the seal turns into place, then lifts away with an
 * arched bottom edge to reveal the next page.
 */
export function Curtain() {
  const [scope, animate] = useAnimate<HTMLDivElement>()

  useEffect(() => {
    const panel = scope.current
    const seal = panel?.querySelector<SVGSVGElement>('[data-seal]')
    if (!panel || !seal) return
    const reduced = prefersReducedMotion()

    registerCurtain({
      cover: async () => {
        panel.style.display = 'block'
        if (reduced) {
          commit(panel, { transform: 'none' })
          await animate(panel, { opacity: [0, 1] }, { duration: 0.3 })
          commit(panel, { opacity: '1' })
          commit(seal, { opacity: '1', transform: 'none' })
          return
        }
        commit(panel, { opacity: '1', borderBottomLeftRadius: '0px', borderBottomRightRadius: '0px' })
        const arch = { from: '50% 14vh', to: '50% 0vh' }
        await Promise.all([
          animate(
            panel,
            {
              transform: ['translateY(100%)', 'translateY(0%)'],
              borderTopLeftRadius: [arch.from, arch.to],
              borderTopRightRadius: [arch.from, arch.to],
            },
            { duration: 0.8, ease: EASE.inOut },
          ),
          animate(
            seal,
            { opacity: [0, 1], transform: ['rotate(-25deg) scale(0.85)', 'rotate(0deg) scale(1)'] },
            { duration: 0.55, ease: EASE.out, delay: 0.5 },
          ),
        ])
        commit(panel, {
          transform: 'translateY(0%)',
          borderTopLeftRadius: arch.to,
          borderTopRightRadius: arch.to,
        })
        commit(seal, { opacity: '1', transform: 'none' })
      },
      reveal: async () => {
        if (reduced) {
          await animate(panel, { opacity: [1, 0] }, { duration: 0.3 })
        } else {
          const arch = { from: '50% 0vh', to: '50% 14vh' }
          await Promise.all([
            animate(
              seal,
              { opacity: [1, 0], transform: ['scale(1)', 'scale(1.08)'] },
              { duration: 0.35, ease: EASE.in },
            ),
            animate(
              panel,
              {
                transform: ['translateY(0%)', 'translateY(-100%)'],
                borderBottomLeftRadius: [arch.from, arch.to],
                borderBottomRightRadius: [arch.from, arch.to],
              },
              { duration: 0.85, ease: EASE.inOut, delay: 0.25 },
            ),
          ])
        }
        commit(seal, { opacity: '0' })
        commit(panel, { transform: 'translateY(-100%)' })
        panel.style.display = 'none'
      },
    })
    return () => registerCurtain(null)
  }, [scope, animate])

  return (
    <div ref={scope} aria-hidden className="fixed inset-0 z-[85] hidden bg-creme">
      <div className="grid h-full place-items-center">
        <Seal data-seal variant="dark" decorative className="h-28 w-28 opacity-0" />
      </div>
    </div>
  )
}
