import { useEffect, useRef } from 'react'
import { getLenis, onScroll, type ScrollInfo } from '@/lib/scroll'

/**
 * Subscribes a component to the smooth scroll (Lenis, or native scroll under reduced motion) without React
 * re-renders: the callback gets position, velocity, direction and progress on every scroll frame.
 * Returns a getter for the Lenis instance (null under reduced motion), e.g. for `getLenis()?.scrollTo(…)`.
 */
export function useLenis(callback?: (s: ScrollInfo) => void) {
  const cb = useRef(callback)
  useEffect(() => {
    cb.current = callback
  })
  useEffect(() => onScroll((s) => cb.current?.(s)), [])
  return getLenis
}
