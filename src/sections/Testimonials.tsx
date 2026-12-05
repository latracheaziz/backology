import { useEffect, useRef, type ReactNode } from 'react'
import { gsap } from '@/lib/gsap'
import { stage } from '@/lib/store'
import { useLang, useT } from '@/hooks/useLang'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { press, TESTIMONIALS_ARE_SAMPLES } from '@/content/data'
import { Seal } from '@/components/Logo'

type Quote = { text: string; by: string }

/**
 * A marquee whose speed, direction and skew follow the scroll. Content is rendered twice and wrapped,
 * so it loops seamlessly in both directions (and in RTL).
 */
function Marquee({
  children,
  speed = 40,
  reverse = false,
  label,
}: {
  children: ReactNode
  speed?: number
  reverse?: boolean
  label: string
}) {
  const row = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  useEffect(() => {
    const el = row.current
    if (!el || reduced) return
    let x = 0
    let dir = 1
    let skew = 0
    let visible = false
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { rootMargin: '20% 0px' })
    io.observe(el)
    const tick = (_: number, dtMs: number) => {
      if (!visible) return
      const dt = Math.min(dtMs, 50) / 1000
      const v = stage.velocity
      if (Math.abs(v) > 0.5) dir = v > 0 ? 1 : -1
      const half = el.scrollWidth / 2
      x -= (speed + Math.min(Math.abs(v), 60) * 9) * dt * dir * (reverse ? -1 : 1)
      if (half > 0) x = ((x % half) - half) % half
      skew += (Math.max(-7, Math.min(7, v * 0.25)) - skew) * 0.1
      el.style.transform = `translate3d(${x}px,0,0) skewX(${-skew}deg)`
    }
    gsap.ticker.add(tick)
    return () => {
      gsap.ticker.remove(tick)
      io.disconnect()
    }
  }, [speed, reverse, reduced])

  if (reduced) {
    return (
      <div className="wrap" role="list" aria-label={label}>
        {children}
      </div>
    )
  }
  return (
    <div className="overflow-hidden" dir="ltr">
      <div ref={row} className="flex w-max will-change-transform">
        <div className="flex shrink-0" role="list" aria-label={label}>
          {children}
        </div>
        {/* the loop copy is hidden from assistive tech and from keyboard focus (it may hold press links) */}
        <div
          className="flex shrink-0"
          aria-hidden
          ref={(el) => {
            if (el) el.inert = true
          }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}

/**
 * Kind words: the brand's four promises and guest quotes on counter-running marquees, plus a row of press
 * logos as soon as `press` in content/data.ts has entries.
 */
export function Testimonials() {
  const { t, lang } = useLang()
  const tt = useT()
  const reduced = useReducedMotion()
  const promises = tt<string[]>('testimonials.promises')
  const quotes = tt<Quote[]>('testimonials.quotes')

  return (
    <section
      id="kind-words"
      className="relative z-10 overflow-hidden bg-noir pb-[8vh] pt-[16vh]"
      aria-labelledby="kw-title"
      lang={lang}
    >
      <div className="wrap mb-14 flex flex-wrap items-end justify-between gap-4">
        <h2 id="kw-title" className="lab text-champagne">
          {t(press.length ? 'testimonials.kickerPress' : 'testimonials.kicker')}
        </h2>
        {TESTIMONIALS_ARE_SAMPLES && <p className="lab lab-sm text-muted">{t('testimonials.sample')}</p>}
      </div>

      <Marquee speed={36} label={t('testimonials.kicker')}>
        {promises.map((p) => (
          <div key={p} role="listitem" className="flex items-center" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            <span className="display whitespace-nowrap px-[3vw] text-[clamp(54px,9vw,170px)] text-transparent [-webkit-text-stroke:1px_var(--champagne)]">
              {p}
            </span>
            <Seal
              decorative
              className="h-[clamp(34px,4vw,64px)] w-[clamp(34px,4vw,64px)] shrink-0 opacity-80"
            />
          </div>
        ))}
      </Marquee>

      {press.length > 0 && (
        <div className={reduced ? 'mt-10' : 'mt-[6vh]'}>
          <Marquee speed={30} label={t('testimonials.press')}>
            {press.map((p) => {
              const mask = `url(${p.logo}) center / contain no-repeat`
              const logo = (
                <span
                  role="img"
                  aria-label={p.name}
                  className="block h-[clamp(26px,2.8vw,42px)] w-[clamp(110px,11vw,190px)] bg-champagne/80 transition-colors hover:bg-gold-light"
                  style={{ mask, WebkitMask: mask }}
                />
              )
              return (
                <div key={p.name} role="listitem" className="flex items-center px-[3.5vw]">
                  {p.url ? (
                    <a href={p.url} target="_blank" rel="noreferrer" aria-label={p.name}>
                      {logo}
                    </a>
                  ) : (
                    logo
                  )}
                </div>
              )
            })}
          </Marquee>
        </div>
      )}

      <div className={reduced ? 'mt-10' : 'mt-[6vh]'}>
        <Marquee speed={28} reverse label={t('testimonials.kicker')}>
          {quotes.map((q) => (
            <figure
              key={q.text}
              role="listitem"
              className="flex w-[min(520px,80vw)] shrink-0 flex-col justify-between border-s border-white/10 px-[2.4vw] py-2"
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
            >
              <blockquote className="serif text-[clamp(22px,2vw,32px)] italic leading-[1.25] text-creme rtl:not-italic">
                “{q.text}”
              </blockquote>
              <figcaption className="lab lab-sm mt-5 text-muted">{q.by}</figcaption>
            </figure>
          ))}
        </Marquee>
      </div>
    </section>
  )
}
