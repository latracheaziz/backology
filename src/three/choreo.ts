import { smoothstep } from './math'

/**
 * Anatomy choreography, shared by the 3D scene and the DOM labels so both stay in lockstep.
 * Layers lift from the top: décor → glaze → mousse → sponge → crémeux; the base label closes the sequence.
 * Index convention here: `b` = bottom index (0 base … 5 décor); label index `i` = 5 - b (top → bottom).
 */
export const LAYER_GAP = 0.44
const START = [0, 0.62, 0.48, 0.34, 0.2, 0.06] // by bottom index (base has no lift)
const DUR = 0.14
const BASE_LABEL = [0.76, 0.86]

export function anatomyState(a: number) {
  const lift = [0, 0, 0, 0, 0, 0]
  for (let b = 1; b <= 5; b++) lift[b] = smoothstep(START[b], START[b] + DUR, a)
  const offset = [0, 0, 0, 0, 0, 0]
  let acc = 0
  for (let b = 1; b <= 5; b++) {
    acc += lift[b] * LAYER_GAP
    offset[b] = acc
  }
  // label visibility, top → bottom
  const vis = [0, 0, 0, 0, 0, 0]
  for (let i = 0; i < 6; i++) {
    const b = 5 - i
    vis[i] =
      b === 0 ? smoothstep(BASE_LABEL[0], BASE_LABEL[1], a) : smoothstep(START[b] + 0.04, START[b] + DUR, a)
  }
  let active = -1
  for (let i = 0; i < 6; i++) {
    const b = 5 - i
    const s = b === 0 ? BASE_LABEL[0] : START[b]
    if (a >= s) active = i
  }
  return { offset, total: acc, vis, active }
}
