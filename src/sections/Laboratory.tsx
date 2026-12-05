import { useCallback, useEffect, useRef, useState } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLang, useT } from '@/hooks/useLang'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { useScrollProgress } from '@/hooks/useScrollProgress'
import { labSteps, type LabStep } from '@/content/data'
import { revealText } from '@/lib/animations'
import { scrollToTarget } from '@/lib/scroll'
import { clamp, damp, smoothstep } from '@/three/math'
import { Dial } from './lab/Dial'
import { BakeLens, CrumbLens, IngredientsLens, LaminationLens } from './lab/Specimens'

const GLYPHS = '0123456789'
/** Re-types a mono line: digits roll through random values before settling (letters stay put). */
function scramble(el: HTMLElement, text: string) {
  const state = { p: 0 }
  return gsap.to(state, {
    p: 1,
    duration: 0.9,
    ease: 'power2.out',
    onUpdate: () => {
      const n = Math.floor(state.p * text.length)
      el.textContent = text
        .split('')
        .map((ch, i) => (i < n || !/\d/.test(ch) ? ch : GLYPHS[Math.floor(Math.random() * 10)]))
        .join('')
    },
  })
}

/**
 * Where scrolling puts the dial within a step (lp: 0..1 of the step): a sweep to the house setting, then a hold
 * so the result can be read. Notched dials (ingredients, folds) pause on every notch.
 */
function scrollFrac(s: LabStep, lp: number) {
  const target = s.house ?? s.max
  const x = clamp((lp - 0.06) / 0.64)
  let v: number
  if (s.max - s.min <= 3) {
    const y = x * (target - s.min)
    const k = Math.floor(y)
    v = s.min + k + smoothstep(0.25, 0.85, y - k)
  } else v = s.min + (target - s.min) * (1 - (1 - x) * (1 - x))
  return (v - s.min) / (s.max - s.min)
}

/** The dial position (0..1), eased toward its target every frame so scroll and drag both feel weighted. */
function useEasedFrac() {
  const [frac, setFrac] = useState(0)
  const cur = useRef(0)
  const target = useRef(0)
  const raf = useRef(0)
  const to = useCallback((v: number, instant = false) => {
    target.current = v
    if (instant) {
      cancelAnimationFrame(raf.current)
      raf.current = 0
      cur.current = v
      setFrac(v)
      return
    }
    if (raf.current) return
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const next = damp(cur.current, target.current, 11, dt)
      cur.current = Math.abs(next - target.current) < 0.0004 ? target.current : next
      setFrac(cur.current)
      raf.current = cur.current === target.current ? 0 : requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }, [])
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  return { frac, to, target }
}

/**
 * The laboratory: four gestures (select → measure → craft → finish) on one instrument. Each step puts a specimen
 * under the lens and gives the dial a scale: the ingredient, the dough's hydration (the crumb opens), the
 * single folds (butter layers triple) and the minutes in the oven (the croissant rises and colours). Scrolling
 * sweeps each dial to the house setting; the visitor can take it over at any moment.
 */
export function Laboratory() {
  const { t, lang } = useLang()
  const tt = useT()
  const reduced = useReducedMotion()
  const ref = useRef<HTMLElement>(null)
  const [step, setStep] = useState(0)
  const [touched, setTouched] = useState(false)
  const { frac, to, target } = useEasedFrac()
  const live = useRef({ step: 0, manual: false })
  const reducedRef = useRef(reduced)
  reducedRef.current = reduced

  useScrollProgress(ref, (p) => {
    if (reducedRef.current) return
    const s = Math.min(3, Math.floor(p * 4))
    const f = scrollFrac(labSteps[s], clamp(p * 4 - s))
    if (s !== live.current.step) {
      // a new instrument scale: start from the scroll position rather than sweeping back across the old one
      live.current = { step: s, manual: false }
      setStep(s)
      to(f, true)
    } else if (!live.current.manual) to(f)
  })

  // without scroll choreography, each step opens on its house setting
  useEffect(() => {
    if (reduced) to(scrollFrac(labSteps[step], 1), true)
  }, [reduced, step, to])

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref)
      revealText(q('[data-title]')[0], { trigger: ref.current!, start: 'top 75%', end: 'top 10%' })
      if (reduced) return
      gsap.from(q('[data-instrument]'), {
        opacity: 0,
        scale: 0.94,
        rotate: -8,
        duration: 1.6,
        ease: 'expo.out',
        scrollTrigger: { trigger: ref.current!, start: 'top 65%' },
      })
    },
    { scope: ref, dependencies: [lang, reduced] },
  )

  const measures = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const list = measures.current
    if (!list) return
    const tweens = Array.from(list.querySelectorAll<HTMLElement>('[data-m]')).map((el, i) => {
      const text = el.dataset.m ?? ''
      if (reduced) {
        el.textContent = text
        return null
      }
      return scramble(el, text).delay(i * 0.12)
    })
    gsap.fromTo(
      list.parentElement!.querySelectorAll('[data-fade]'),
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.7, stagger: 0.06 },
    )
    return () => tweens.forEach((tw) => tw?.kill())
  }, [step, lang, reduced])

  const goTo = (i: number) => {
    if (reduced) {
      live.current = { step: i, manual: false }
      setStep(i)
      return
    }
    const el = ref.current
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY
    // land after the sweep, while the step holds its result
    scrollToTarget(top + (el.offsetHeight - window.innerHeight) * ((i + 0.74) / 4))
  }

  const s = labSteps[step]
  const value = s.min + frac * (s.max - s.min)
  const v = Math.round(value)
  const atHouse = s.house !== null && v === s.house
  const ms = tt<string[]>(`lab.steps.${s.id}.measures`)
  const options = tt<string[]>('lab.dial.select.options')

  const onInput = (f: number) => {
    live.current.manual = true
    setTouched(true)
    to(f)
  }
  // let go between two notches: settle on the nearest whole step
  const onRelease = () => {
    const raw = s.min + target.current * (s.max - s.min)
    to((Math.round(raw) - s.min) / (s.max - s.min))
  }

  const view = {
    select: {
      lens: <IngredientsLens value={value} />,
      label: (m: number) => options[m],
      reading: options[v],
      caption: ms[v],
      lensText: t('lab.lens.select', { name: options[v] }),
    },
    measure: {
      lens: <CrumbLens value={value} />,
      label: String,
      reading: t('lab.dial.measure.value', { value: v }),
      caption: t('lab.dial.measure.label'),
      lensText: t('lab.lens.measure', { value: v }),
    },
    craft: {
      lens: <LaminationLens value={value} />,
      label: (m: number) => String(3 ** m),
      reading: String(3 ** v),
      caption: t('lab.dial.craft.label'),
      lensText: t('lab.lens.craft', { value: 3 ** v }),
    },
    finish: {
      lens: <BakeLens value={value} />,
      label: String,
      reading: t('lab.dial.finish.value', { value: v }),
      caption: t('lab.dial.finish.label'),
      lensText: t('lab.lens.finish', { value: v }),
    },
  }[s.id]

  return (
    <section
      ref={ref}
      id="laboratory"
      className={`relative z-10 bg-noir ${reduced ? '' : 'h-[400vh]'}`}
      aria-labelledby="lab-title"
    >
      <div className={`${reduced ? 'relative py-[14vh]' : 'sticky top-0 h-[100svh]'} overflow-hidden`}>
        {/* soft copper pool behind the instrument */}
        <div
          aria-hidden
          className="absolute inset-y-0 end-0 w-full md:w-[58%]"
          style={{ background: 'radial-gradient(46% 44% at 50% 50%, rgba(199,123,67,.13), transparent 70%)' }}
        />

        <div className="wrap relative flex h-full flex-col md:flex-row md:items-center">
          {/* the instrument */}
          <div
            className={`relative mt-[calc(var(--nav-h)+1svh)] h-[min(92vw,46svh)] shrink-0 [container-type:size] max-md:[@media(max-height:740px)]:h-[min(80vw,36svh)] md:order-2 md:my-0 md:flex-1 ${reduced ? 'mb-24 md:h-[78svh]' : 'mb-4 md:h-full'}`}
          >
            <div
              data-instrument
              className="absolute left-1/2 top-1/2 w-[min(100cqw,100cqh)] -translate-x-1/2 -translate-y-1/2 md:w-[min(84cqw,72cqh)]"
            >
              <Dial
                key={s.id}
                min={s.min}
                max={s.max}
                house={s.house}
                majors={s.majors}
                frac={frac}
                targetFrac={() => target.current}
                labelFor={view.label}
                onInput={onInput}
                onRelease={onRelease}
                ariaLabel={`${t(`lab.steps.${s.id}.title`)} — ${view.caption}`}
                valueText={`${view.reading} — ${view.caption}`}
                describedBy="lab-lens-text"
                value={v}
                lens={view.lens}
                readout={
                  <>
                    <p className="serif text-[clamp(22px,2.4vw,40px)] leading-none text-ivory">
                      {view.reading}
                    </p>
                    <p className="lab lab-sm mt-2 leading-snug text-paper/60">{view.caption}</p>
                    <p
                      className={`lab lab-sm mt-1 text-champagne transition-opacity duration-500 ${
                        atHouse ? 'opacity-100' : 'opacity-0'
                      }`}
                    >
                      {t('lab.house')}
                    </p>
                    {/* until the visitor has turned it once */}
                    <p
                      className={`lab lab-sm mt-3 flex items-center justify-center gap-2 whitespace-nowrap text-paper/45 transition-opacity duration-700 ${
                        touched ? 'opacity-0' : 'opacity-100'
                      }`}
                    >
                      <svg viewBox="0 0 12 12" className="h-3 w-3 shrink-0" aria-hidden>
                        <path
                          d="M10 6a4 4 0 1 1-1.2-2.85M10 1.6v2.2H7.8"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1"
                        />
                      </svg>
                      {t('lab.hint')}
                    </p>
                  </>
                }
              />
              <p id="lab-lens-text" className="sr-only">
                {view.lensText}
              </p>
            </div>
          </div>

          {/* the method */}
          <div className="mt-auto pb-[6svh] max-md:[@media(max-height:740px)]:pb-[3svh] md:order-1 md:mt-0 md:w-[44%] md:shrink-0 md:pb-0">
            {/* short phones: the instrument and the steps carry the section, the small kicker gives way */}
            <p className="lab text-champagne max-md:[@media(max-height:740px)]:hidden">{t('lab.kicker')}</p>
            <h2
              id="lab-title"
              data-title
              className="display mt-3 max-w-[12ch] text-[clamp(34px,5vw,92px)] text-ivory max-md:[@media(max-height:740px)]:mt-0 max-md:[@media(max-height:740px)]:text-[30px] md:mt-4"
            >
              {t('lab.title')}
            </h2>

            <ol
              className="mt-6 flex gap-4 max-md:[@media(max-height:740px)]:mt-4 md:mt-12 md:gap-5"
              aria-label={t('lab.kicker')}
            >
              {labSteps.map((st, i) => (
                <li key={st.id} className="flex-1">
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    aria-current={i === step ? 'step' : undefined}
                    className="group block w-full pb-1 text-start"
                  >
                    <span className="relative block h-px w-full bg-white/10">
                      <span
                        className="absolute inset-0 origin-left bg-champagne transition-transform duration-700 ease-out-expo rtl:origin-right"
                        style={{ transform: `scaleX(${i <= step ? 1 : 0})` }}
                      />
                    </span>
                    <span
                      className={`lab lab-sm mt-3 block transition-colors duration-500 group-hover:text-paper ${
                        i === step ? 'text-paper' : 'text-muted'
                      }`}
                    >
                      {String(i + 1).padStart(2, '0')} {t(`lab.steps.${st.id}.title`)}
                    </span>
                  </button>
                </li>
              ))}
            </ol>

            <div
              className="mt-6 max-md:[@media(max-height:740px)]:mt-4 md:mt-12 md:min-h-[190px]"
              aria-live="polite"
            >
              <h3 data-fade className="serif text-[clamp(26px,2.6vw,44px)] leading-none text-creme">
                {t(`lab.steps.${s.id}.title`)}
              </h3>
              <p data-fade className="mt-3 max-w-[42ch] text-[15px] leading-relaxed text-paper/70 md:mt-4">
                {t(`lab.steps.${s.id}.body`)}
              </p>
              <ul ref={measures} className="mt-6 hidden space-y-1.5 md:block">
                {ms.map((m, i) => (
                  <li
                    key={m}
                    className={`lab lab-sm flex items-center gap-3 transition-colors duration-500 ${
                      s.id === 'select' && i !== v ? 'text-gold-light/45' : 'text-gold-light/90'
                    }`}
                  >
                    <span className="block h-px w-5 bg-champagne/50" aria-hidden />
                    <span data-m={m} className="tabular-nums">
                      {m}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <p
          aria-hidden
          className="lab lab-sm absolute end-[var(--gutter)] top-[calc(var(--nav-h)+2vh)] hidden text-muted md:block"
        >
          FIG. {String(step + 1).padStart(2, '0')} — {t(`lab.figs.${s.id}`)}
        </p>
      </div>
    </section>
  )
}
