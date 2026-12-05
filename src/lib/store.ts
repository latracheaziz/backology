import { useSyncExternalStore } from 'react'

type Listener = () => void

export function createStore<T extends object>(initial: T) {
  let state = initial
  const listeners = new Set<Listener>()
  return {
    get: () => state,
    set(partial: Partial<T> | ((s: T) => Partial<T>)) {
      const next = typeof partial === 'function' ? partial(state) : partial
      state = { ...state, ...next }
      listeners.forEach((l) => l())
    },
    subscribe(l: Listener) {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
  }
}

export type Store<T extends object> = ReturnType<typeof createStore<T>>

export function useStore<T extends object, S>(store: Store<T>, selector: (s: T) => S): S {
  return useSyncExternalStore(store.subscribe, () => selector(store.get()))
}

/** UI state that React renders. */
export const ui = createStore({
  /** Preloader finished and the page is revealed. */
  loaded: false,
  cursorLabel: null as string | null,
  cursorHover: false,
  menuOpen: false,
  sound: false,
  /** Macaron pinned by a click / tap (its tasting card stays open). */
  selectedMacaron: null as string | null,
  /** Macaron under the pointer, in the tower or the flavor list (previews its tasting card). */
  hoveredMacaron: null as string | null,
  /** Contact page: bonbon (social network) under the pointer or focused in the list, and one picked by a tap. */
  hoveredSocial: null as string | null,
  selectedSocial: null as string | null,
})

/**
 * Mutable scroll / 3D state. Written by ScrollTrigger, read inside useFrame — never triggers React renders.
 * All progress values are 0..1.
 */
export const stage = {
  hero: 0,
  anatomy: 0,
  glaze: 0,
  tower: 0,
  collection: 0,
  /** Contact page: the bonbon box opening. */
  contact: 0,
  /** Lenis velocity (px/frame-ish), signed. */
  velocity: 0,
  /** Screen-space anchors of the anatomy layers (px, relative to the sticky viewport). */
  anchors: Array.from({ length: 6 }, () => ({ x: 0, y: 0, vis: 0 })),
  /** Explosion gap readout in "mm". */
  gapMm: 0,
}

/** Pointer in px and normalized (-1..1, y up). */
export const pointer = { x: 0, y: 0, nx: 0, ny: 0, active: false }
