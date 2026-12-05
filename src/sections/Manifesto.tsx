import { useEffect, useRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLang } from '@/hooks/useLang'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { mulberry32 } from '@/three/math'
import { onScroll } from '@/lib/scroll'

/** Splits "a *key* word" into words; starred parts (even mid-token, as in l'*émotion*) are flagged. */
function words(text: string) {
  return text.split(/\s+/).map((w) => {
    const m = /^(.*?)\*(.+?)\*(.*)$/.exec(w)
    return m ? { pre: m[1], key: m[2], post: m[3] } : { pre: w, key: '', post: '' }
  })
}

/** Slow flour motes on a 2D canvas, drifting with a little scroll parallax. */
function FlourCanvas({ reduced }: { reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const r = mulberry32(5)
    const motes = Array.from({ length: 90 }, () => ({
      x: r(),
      y: r(),
      z: 0.2 + r() * 0.8,
      s: 0.4 + r() * 1.6,
      p: r() * Math.PI * 2,
    }))
    let w = 0
    let h = 0
    let scrollY = 0
    const dpr = Math.min(window.devicePixelRatio, 2)
    const resize = () => {
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    const off = onScroll((s) => (scrollY = s.y))
    let visible = false
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(canvas)
    const draw = (time: number) => {
      if (!visible && !reduced) return
      const t = time / 1000
      ctx.clearRect(0, 0, w, h)
      for (const m of motes) {
        const drift = reduced ? 0 : t * 0.012 * m.z
        const x = ((m.x + Math.sin(t * 0.2 + m.p) * 0.01 + drift * 0.3) % 1) * w
        const y = (((m.y - drift - scrollY * 0.00012 * m.z) % 1) + 1) % 1
        const a = 0.12 + 0.3 * m.z * (0.6 + 0.4 * Math.sin(t * 0.8 + m.p))
        ctx.beginPath()
        ctx.fillStyle = `rgba(242,232,217,${a.toFixed(3)})`
        ctx.arc(x, y * h, m.s * m.z, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    if (reduced) draw(0)
    const tick: gsap.TickerCallback = (time) => draw(time * 1000)
    if (!reduced) gsap.ticker.add(tick)
    return () => {
      ro.disconnect()
      io.disconnect()
      off()
      gsap.ticker.remove(tick)
    }
  }, [reduced])
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
}

/**
 * Manifesto: one long sentence that lights up word by word as you read it (scrubbed both ways).
 * Key words switch to the italic display serif in champagne.
 */
export function Manifesto() {
  const { t, lang } = useLang()
  const ref = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()
  const list = words(t('manifesto.text'))

  useGSAP(
    () => {
      if (reduced) return
      const q = gsap.utils.selector(ref)
      gsap.fromTo(
        q('[data-w]'),
        { opacity: 0.14 },
        {
          opacity: 1,
          ease: 'none',
          stagger: 0.05,
          scrollTrigger: { trigger: q('[data-text]')[0], start: 'top 78%', end: 'bottom 45%', scrub: true },
        },
      )
      gsap.from(q('[data-sign]'), {
        opacity: 0,
        y: 20,
        scrollTrigger: { trigger: q('[data-sign]')[0], start: 'top 95%', end: 'top 75%', scrub: 1 },
      })
    },
    { scope: ref, dependencies: [lang, reduced] },
  )

  return (
    <section
      ref={ref}
      id="manifesto"
      className="relative z-10 overflow-hidden bg-noir py-[22vh]"
      aria-labelledby="manifesto-kicker"
    >
      <FlourCanvas reduced={reduced} />
      <div className="wrap relative grid gap-10 md:grid-cols-12">
        <p id="manifesto-kicker" className="lab text-champagne md:col-span-2 md:pt-4">
          {t('manifesto.kicker')}
        </p>
        <div className="md:col-span-9">
          <p
            data-text
            className="serif text-[clamp(30px,3.9vw,66px)] font-light leading-[1.16] text-ivory rtl:leading-[1.6]"
          >
            {list.map((w, i) => (
              <span key={i}>
                <span data-w>
                  {w.pre}
                  {w.key && <span className="key">{w.key}</span>}
                  {w.post}
                </span>{' '}
              </span>
            ))}
          </p>
          <p data-sign className="mt-12 flex items-center gap-4 text-muted">
            <span className="block h-px w-12 bg-champagne/60" aria-hidden />
            <span className="lab">{t('manifesto.signature')}</span>
          </p>
        </div>
      </div>
    </section>
  )
}
