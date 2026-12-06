import { smoothstep } from './math'

/**
 * Anatomy choreography, shared by the 3D scene and the DOM labels so both stay in lockstep.
 * The top half of the croissant comes apart from the outside in: crust, then the laminated sheet, then the
 * butter, which uncovers the honeycomb crumb of the bottom half; the dough label closes the sequence.
 *
 * Lifting parts, top first. Each one carries the parts above it, so the stack opens like a book.
 */
export const LIFTING = ['crust', 'lamination', 'butter'] as const
/** Lift of each sheet above the one below it (local croissant units). */
export const LAYER_GAP = 0.46
const START = { crust: 0.06, lamination: 0.24, butter: 0.42 }
const DUR = 0.16
/** Labels, top → bottom: the three sheets, then the crumb and the dough of the bottom half. */
const LABEL_START = [START.crust, START.lamination, START.butter, 0.58, 0.74]
export const LABEL_COUNT = LABEL_START.length

export function anatomyState(a: number) {
  const lift = {
    crust: smoothstep(START.crust, START.crust + DUR, a),
    lamination: smoothstep(START.lamination, START.lamination + DUR, a),
    butter: smoothstep(START.butter, START.butter + DUR, a),
  }
  // bottom-up: a sheet rises by its own lift plus everything below it
  const offset = { butter: 0, lamination: 0, crust: 0 }
  offset.butter = lift.butter * LAYER_GAP
  offset.lamination = offset.butter + lift.lamination * LAYER_GAP
  offset.crust = offset.lamination + lift.crust * LAYER_GAP
  const vis = LABEL_START.map((s) => smoothstep(s + 0.04, s + DUR, a))
  let active = -1
  LABEL_START.forEach((s, i) => {
    if (a >= s) active = i
  })
  return { offset, total: offset.crust, vis, active }
}
