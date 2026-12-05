import { useEffect, useRef, type ReactNode } from 'react'
import { gsap } from '@/lib/gsap'
import { isTouch, prefersReducedMotion } from '@/lib/device'

/**
 * Wraps one interactive element and pulls it toward the pointer. The inner `[data-magnetic-text]`
 * (if any) travels a little further for depth.
 */
export function Magnetic({
  children,
  strength = 0.32,
  className = '',
}: {
  children: ReactNode
  strength?: number
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || isTouch() || prefersReducedMotion()) return
    const target = el.firstElementChild as HTMLElement | null
    if (!target) return
    const text = target.querySelector<HTMLElement>('[data-magnetic-text]')
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const dx = e.clientX - (r.left + r.width / 2)
      const dy = e.clientY - (r.top + r.height / 2)
      gsap.to(target, { x: dx * strength, y: dy * strength, duration: 0.6, ease: 'power3.out' })
      if (text)
        gsap.to(text, { x: dx * strength * 0.5, y: dy * strength * 0.5, duration: 0.6, ease: 'power3.out' })
    }
    const leave = () => {
      gsap.to(target, { x: 0, y: 0, duration: 1.1, ease: 'elastic.out(1, 0.35)' })
      if (text) gsap.to(text, { x: 0, y: 0, duration: 1.1, ease: 'elastic.out(1, 0.35)' })
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
    }
  }, [strength])

  return (
    <span ref={ref} className={`inline-block ${className}`}>
      {children}
    </span>
  )
}
