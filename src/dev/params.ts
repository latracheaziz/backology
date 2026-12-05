import { createStore } from '@/lib/store'

/** Tunables exposed in the dev-only leva panel (`?debug`). Defaults are the production values. */
export const debugParams = createStore({
  glazeColor: '#5b2613',
  bloom: 0.55,
  envIntensity: 1,
})
