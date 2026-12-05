/** Entremet dimensions shared by the model and the stage director (cake radius 1, local units). */

/** Bottom / top Y of each cylindrical layer. */
export const LAYER_Y = {
  base: [0, 0.12],
  cremeux: [0.12, 0.28],
  sponge: [0.28, 0.4],
  mousse: [0.4, 0.8],
} as const
export const GLAZE_TOP = 0.8
/** Local Y (before explosion) of each layer's label anchor, bottom index order. */
export const ANCHOR_Y = [0.06, 0.2, 0.34, 0.6, 0.78, 0.98]
export const CAKE_CENTER_Y = 0.46
