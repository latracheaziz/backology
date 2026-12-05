import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { gsap } from '@/lib/gsap'
import { ui, useStore } from '@/lib/store'
import { useIsTouch } from '@/hooks/useMediaQuery'

/** Gold dot + lagging ring. Elements with data-cursor="view|drag|taste|order" grow the ring and show a word. */
export function Cursor() {
  const { t } = useTranslation()
  const touch = useIsTouch()
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const label = useStore(ui, (s) => s.cursorLabel)
  const hover = useStore(ui, (s) => s.cursorHover)

  useEffect(() => {
    if (touch || !dot.current || !ring.current) return
    const html = document.documentElement
    html.classList.add('has-custom-cursor')
    const dx = gsap.quickTo(dot.current, 'x', { duration: 0.08, ease: 'power3' })
    const dy = gsap.quickTo(dot.current, 'y', { duration: 0.08, ease: 'power3' })
    const rx = gsap.quickTo(ring.current, 'x', { duration: 0.5, ease: 'power3' })
    const ry = gsap.quickTo(ring.current, 'y', { duration: 0.5, ease: 'power3' })
    let visible = false
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      if (!visible) {
        visible = true
        gsap.to([dot.current, ring.current], { opacity: 1, duration: 0.3 })
      }
      dx(e.clientX)
      dy(e.clientY)
      rx(e.clientX)
      ry(e.clientY)
    }
    const over = (e: PointerEvent) => {
      const target = e.target as Element | null
      if (!target?.closest) return
      const tagged = target.closest('[data-cursor]')
      const interactive = target.closest(
        'a, button, [role="button"], input, select, textarea, label, summary',
      )
      ui.set({
        cursorLabel: tagged?.getAttribute('data-cursor') ?? null,
        cursorHover: !!interactive && !tagged,
      })
    }
    const out = () => {
      visible = false
      gsap.to([dot.current, ring.current], { opacity: 0, duration: 0.3 })
    }
    window.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerover', over, { passive: true })
    html.addEventListener('pointerleave', out)
    return () => {
      html.classList.remove('has-custom-cursor')
      window.removeEventListener('pointermove', move)
      document.removeEventListener('pointerover', over)
      html.removeEventListener('pointerleave', out)
    }
  }, [touch])

  if (touch) return null
  const size = label ? 92 : hover ? 58 : 34
  return (
    <div aria-hidden className="pointer-events-none fixed left-0 top-0 z-[95]">
      <div
        ref={dot}
        className="absolute h-[6px] w-[6px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-light opacity-0"
      />
      <div ref={ring} className="absolute opacity-0">
        <div
          className="grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border transition-[width,height,background-color,border-color] duration-500 ease-out-expo"
          style={{
            width: size,
            height: size,
            borderColor: label ? 'transparent' : 'rgba(201,164,106,.7)',
            backgroundColor: label ? 'rgba(201,164,106,.92)' : 'transparent',
          }}
        >
          <span
            className={`lab lab-sm text-noir transition-opacity duration-300 ${label ? 'opacity-100' : 'opacity-0'}`}
          >
            {label ? t(`cursor.${label}`) : ''}
          </span>
        </div>
      </div>
    </div>
  )
}
