/**
 * Framer Motion setup. Framer handles route transitions and small UI states (tasting card, form messages);
 * GSAP handles everything tied to the scroll.
 */
type Bezier = [number, number, number, number]

/** The GSAP eases used across the site, as cubic-béziers, so both libraries move alike. */
export const EASE = {
  /** power4.inOut */
  inOut: [0.76, 0, 0.24, 1] as Bezier,
  /** power3.out */
  out: [0.215, 0.61, 0.355, 1] as Bezier,
  /** power2.in */
  in: [0.55, 0.085, 0.68, 0.53] as Bezier,
  /** expo.out */
  expo: [0.16, 1, 0.3, 1] as Bezier,
}

/** Animation features load in their own chunk; <m.*> components render immediately and animate once loaded. */
export const loadMotionFeatures = () => import('./motionFeatures').then((r) => r.default)
