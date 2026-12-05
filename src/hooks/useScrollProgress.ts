import { type RefObject } from 'react'
import { ScrollTrigger, useGSAP } from '@/lib/gsap'

/**
 * Writes the scroll progress (0..1) of a tall section into a callback — typically a mutable 3D store.
 * Defaults to the section spanning "top top" → "bottom bottom" (i.e. its sticky lifetime).
 */
export function useScrollProgress(
  ref: RefObject<HTMLElement>,
  onProgress: (p: number, velocity: number) => void,
  { start = 'top top', end = 'bottom bottom', deps = [] as unknown[] } = {},
) {
  useGSAP(
    () => {
      if (!ref.current) return
      const st = ScrollTrigger.create({
        trigger: ref.current,
        start,
        end,
        onUpdate: (self) => onProgress(self.progress, self.getVelocity()),
        onRefresh: (self) => onProgress(self.progress, 0),
      })
      onProgress(st.progress, 0)
    },
    { dependencies: deps, scope: ref },
  )
}
