import { useRef, type ReactNode } from 'react'
import { gsap, SplitText, useGSAP } from '@/lib/gsap'
import { ui, useStore } from '@/lib/store'
import { useLang } from '@/hooks/useLang'
import { prefersReducedMotion } from '@/lib/device'

/** Inner-page opener: kicker, a large title whose lines rise on arrival, and an optional intro. */
export function PageHeader({
  kicker,
  title,
  children,
  id,
}: {
  kicker: string
  title: string
  children?: ReactNode
  id: string
}) {
  const { lang } = useLang()
  const ref = useRef<HTMLElement>(null)
  const loaded = useStore(ui, (s) => s.loaded)

  useGSAP(
    () => {
      if (!loaded || prefersReducedMotion()) return
      const q = gsap.utils.selector(ref)
      SplitText.create(q('h1')[0], {
        type: 'lines',
        mask: 'lines',
        autoSplit: true,
        onSplit: (s) =>
          gsap.from(s.lines, { yPercent: 110, duration: 1.4, ease: 'expo.out', stagger: 0.1, delay: 0.15 }),
      })
      gsap.from(q('[data-in]'), {
        opacity: 0,
        y: 20,
        duration: 1.1,
        ease: 'power3.out',
        stagger: 0.08,
        delay: 0.5,
      })
    },
    { scope: ref, dependencies: [loaded, lang] },
  )

  return (
    <header ref={ref} className="wrap relative pb-[10vh] pt-[calc(var(--nav-h)+16vh)]">
      <p data-in className="lab text-champagne">
        {kicker}
      </p>
      <h1 id={id} className="display mt-6 max-w-[14ch] text-[clamp(54px,9vw,170px)] text-ivory">
        {title}
      </h1>
      {children && (
        <div data-in className="mt-10 max-w-[52ch] text-paper/70">
          {children}
        </div>
      )}
    </header>
  )
}
