import { useEffect, useRef, useState } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { stage } from '@/lib/store'
import { useLang } from '@/hooks/useLang'
import { useScrollProgress } from '@/hooks/useScrollProgress'
import { layers } from '@/content/data'
import { anatomyState } from '@/three/choreo'
import { revealText } from '@/lib/animations'

const N = layers.length

/**
 * Pinned anatomy: the stage canvas (behind) opens the croissant sheet by sheet; this layer draws the projected
 * leader lines, lab labels, the per-layer side text and the gap ruler.
 */
export function Anatomy() {
  const { t, lang, rtl } = useLang()
  const ref = useRef<HTMLElement>(null)
  const [active, setActive] = useState(-1)

  useScrollProgress(ref, (p) => {
    stage.anatomy = p
  })

  useGSAP(
    () => {
      const root = ref.current!
      const q = gsap.utils.selector(root)
      const labels = q('[data-label]') as HTMLElement[]
      const leaders = q('[data-leader]') as unknown as SVGPolylineElement[]
      const dots = q('[data-dot]') as unknown as SVGCircleElement[]
      const gap = q('[data-gap]')[0]
      const panel = q('[data-panel]')[0] as HTMLElement
      let last = -2
      let sig = ''
      const ys = new Array<number>(N).fill(0)
      const update = () => {
        const w = window.innerWidth
        const h = window.innerHeight
        // skip the DOM writes when nothing moved since the last frame (most frames once the scroll settles)
        let next = `${w},${h},${stage.gapMm},${stage.anatomy.toFixed(4)}`
        for (let i = 0; i < N; i++) {
          const a = stage.anchors[i]
          next += `|${a.x.toFixed(1)},${a.y.toFixed(1)},${a.vis.toFixed(3)}`
        }
        if (next === sig) return
        sig = next
        const mobile = w < 768
        const dir = rtl ? -1 : 1
        // phones: short "FIG. 0n" tags in a column just beside the cake; desktop: full labels in a fixed column
        let colX = rtl ? w * 0.34 : w * 0.66
        if (mobile) {
          let edge = rtl ? Infinity : 0
          for (let i = 0; i < N; i++)
            edge = rtl ? Math.min(edge, stage.anchors[i].x) : Math.max(edge, stage.anchors[i].x)
          colX = rtl ? Math.max(64, edge - 30) : Math.min(w - 64, edge + 30)
        }
        const spacing = mobile ? 30 : 60
        let prev = -Infinity
        for (let i = 0; i < N; i++) {
          ys[i] = Math.max(stage.anchors[i].y, prev + spacing)
          prev = ys[i]
        }
        const maxY = h - (mobile ? 250 : 70)
        const over = ys[N - 1] - maxY
        if (over > 0) for (let i = 0; i < N; i++) ys[i] -= over
        for (let i = 0; i < N; i++) {
          const a = stage.anchors[i]
          const vis = a.vis
          const lx = colX
          labels[i].style.transform =
            `translate3d(${lx}px, ${ys[i]}px, 0) translate(${rtl ? '-100%' : '0'}, -50%)`
          labels[i].style.opacity = String(vis)
          const kx = a.x + 26 * dir
          leaders[i].setAttribute(
            'points',
            `${a.x},${a.y} ${kx},${a.y} ${lx - 18 * dir},${ys[i]} ${lx - 8 * dir},${ys[i]}`,
          )
          leaders[i].style.strokeDashoffset = String(1 - vis)
          dots[i].setAttribute('cx', String(a.x))
          dots[i].setAttribute('cy', String(a.y))
          dots[i].style.opacity = String(vis)
        }
        if (gap) gap.textContent = String(stage.gapMm).padStart(3, '0')
        const act = anatomyState(stage.anatomy).active
        if (act !== last) {
          last = act
          setActive(act)
        }
        if (panel) panel.style.opacity = String(Math.min(1, stage.anatomy * 14))
      }
      // run per frame only while the section is on screen
      let running = false
      const io = new IntersectionObserver(
        ([e]) => {
          if (e.isIntersecting && !running) gsap.ticker.add(update)
          else if (!e.isIntersecting && running) gsap.ticker.remove(update)
          running = e.isIntersecting
        },
        { rootMargin: '25% 0px' },
      )
      io.observe(root)
      revealText(q('[data-title]')[0], { trigger: root, start: 'top 70%', end: 'top 5%' })
      return () => {
        io.disconnect()
        gsap.ticker.remove(update)
      }
    },
    { scope: ref, dependencies: [lang, rtl] },
  )

  // crossfade the side text when the active layer changes
  const sideRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!sideRef.current) return
    gsap.fromTo(
      sideRef.current.children,
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out' },
    )
  }, [active])

  const current = active >= 0 ? layers[active] : null

  return (
    <section ref={ref} id="anatomy" className="relative z-10 h-[420vh]" aria-labelledby="anatomy-title">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <header className="wrap absolute inset-x-0 top-[calc(var(--nav-h)+3vh)] md:top-[calc(var(--nav-h)+5vh)]">
          <p className="lab text-champagne">{t('anatomy.kicker')}</p>
          <h2
            id="anatomy-title"
            data-title
            className="display mt-4 max-w-[11ch] text-[clamp(40px,5.6vw,100px)] text-ivory"
          >
            {t('anatomy.title')}
          </h2>
        </header>

        {/* leader lines */}
        <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
          {layers.map((l) => (
            <g key={l.id}>
              <polyline
                data-leader
                fill="none"
                stroke="#C9A46A"
                strokeWidth="1"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset="1"
              />
              <circle data-dot r="3" fill="#0d0806" stroke="#E8CF9B" strokeWidth="1" style={{ opacity: 0 }} />
            </g>
          ))}
        </svg>

        {/* lab labels */}
        <ol aria-label={t('anatomy.kicker')} className="pointer-events-none absolute left-0 top-0">
          {layers.map((l, i) => (
            <li
              key={l.id}
              data-label
              className="absolute left-0 top-0 w-max max-w-[42vw] opacity-0 md:max-w-[30vw]"
            >
              <p className="lab text-[9px] text-gold-light md:text-[11px]">
                FIG. {String(i + 1).padStart(2, '0')}
                <span className="hidden md:inline"> — {t(`anatomy.layers.${l.id}.label`)}</span>
              </p>
              <p dir="ltr" className="lab lab-sm mt-0.5 hidden text-muted md:block rtl:text-right">
                {l.spec}
              </p>
            </li>
          ))}
        </ol>

        {/* side text */}
        <div
          data-panel
          className="wrap absolute inset-x-0 bottom-[5vh] opacity-0 md:bottom-[9vh] md:end-auto md:w-[38vw] md:pe-0"
          aria-live="polite"
        >
          <div
            ref={sideRef}
            className="max-w-[440px] rounded-sm bg-noir/70 p-5 backdrop-blur-md md:bg-transparent md:p-0 md:backdrop-blur-0"
          >
            {current ? (
              <>
                <p className="lab text-champagne">
                  {t('anatomy.layer')} {String(active + 1).padStart(2, '0')} / {String(N).padStart(2, '0')}
                </p>
                <h3 className="serif mt-3 text-[clamp(28px,2.6vw,44px)] leading-[1.05] text-ivory">
                  {t(`anatomy.layers.${current.id}.name`)}
                </h3>
                <p className="mt-3 text-[15px] italic text-creme/90 rtl:not-italic">
                  <span className="lab lab-sm me-2 not-italic text-muted">{t('anatomy.texture')}</span>
                  {t(`anatomy.layers.${current.id}.texture`)}
                </p>
                <p className="mt-2 hidden text-[15px] leading-relaxed text-paper/70 sm:block">
                  {t(`anatomy.layers.${current.id}.why`)}
                </p>
              </>
            ) : (
              <p className="text-[16px] leading-relaxed text-paper/70">{t('anatomy.intro')}</p>
            )}
          </div>
        </div>

        {/* gap ruler */}
        <div
          aria-hidden
          className="absolute bottom-[9vh] end-[var(--gutter)] top-[30vh] hidden w-14 flex-col items-end justify-between md:flex"
        >
          <div className="relative h-full w-full">
            <span className="absolute end-0 top-0 h-full w-px bg-champagne/40" />
            {Array.from({ length: 31 }, (_, k) => (
              <span
                key={k}
                className={`absolute end-0 h-px ${k % 5 === 0 ? 'w-4 bg-champagne/70' : 'w-2 bg-champagne/30'}`}
                style={{ top: `${(k / 30) * 100}%` }}
              />
            ))}
          </div>
          <p className="lab lab-sm mt-4 whitespace-nowrap text-muted">
            {t('anatomy.gap')}{' '}
            <span data-gap className="text-gold-light tabular-nums">
              000
            </span>{' '}
            MM
          </p>
        </div>
      </div>
    </section>
  )
}
