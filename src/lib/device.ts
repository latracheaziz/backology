const query =
  typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams()

export const mq = (q: string) => typeof window !== 'undefined' && window.matchMedia(q).matches

export const isTouch = () => mq('(hover: none), (pointer: coarse)')

export const prefersReducedMotion = () => query.has('reduced') || mq('(prefers-reduced-motion: reduce)')

let webglCache: boolean | null = null
export function hasWebGL() {
  if (query.has('nogl')) return false
  if (webglCache !== null) return webglCache
  try {
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2') || c.getContext('webgl')
    webglCache = !!gl
    // free the probe context right away: browsers cap how many WebGL contexts a page may hold
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    webglCache = false
  }
  return webglCache
}

/** Quality tier, decided once at startup. 'low' = phones / weak devices: fewer particles, no post-processing. */
export const qualityTier = (): 'high' | 'low' => {
  if (query.has('low')) return 'low'
  const nav = navigator as Navigator & { deviceMemory?: number }
  const weak =
    (nav.deviceMemory !== undefined && nav.deviceMemory < 4) || (navigator.hardwareConcurrency ?? 8) <= 4
  return isTouch() || window.innerWidth < 768 || weak ? 'low' : 'high'
}

export const isDebug = () => import.meta.env.DEV && query.has('debug')
