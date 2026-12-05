import { useMediaQuery } from './useMediaQuery'

const forced = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('reduced')

/** True when the user prefers reduced motion (or ?reduced is in the URL, for testing). */
export function useReducedMotion() {
  const pref = useMediaQuery('(prefers-reduced-motion: reduce)')
  return forced || pref
}
