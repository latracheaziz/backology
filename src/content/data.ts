/**
 * Language-neutral data: ids, prices, colors, image slots, 3D parameters.
 * All human-readable text lives in ./locales/{en,ar}.json under the same ids.
 */

/**
 * Anatomy of the croissant, top → bottom (the order the labels appear): the three sheets of the top half that
 * lift apart, then the crumb and the dough of the bottom half. 3D anchors for each live in StageScene.
 */
export const layers = [
  { id: 'crust', spec: '180 °C / 18 MIN' },
  { id: 'lamination', spec: '3 FOLDS / 27 LAYERS' },
  { id: 'butter', spec: '82% FAT / 4 °C' },
  { id: 'crumb', spec: '62% HYDRATION' },
  { id: 'dough', spec: '14 H / 4 °C' },
] as const
export type LayerId = (typeof layers)[number]['id']

/**
 * Signature collection: the bakery's croissants, from its own photographs (upscaled, cut out and set on the
 * site's plinth). Prices are placeholders — currency is set in site.ts.
 */
export const collection = [
  { id: 'croissant', slot: 'collection-01', price: 7.5, tint: '#D9A85B' },
  { id: 'painChocolat', slot: 'collection-02', price: 8.5, tint: '#7A4430' },
  { id: 'amande', slot: 'collection-03', price: 9.5, tint: '#C9A46A' },
  { id: 'mini', slot: 'collection-04', price: 12, tint: '#B8743A' },
  { id: 'pistache', slot: 'collection-05', price: 14, tint: '#9DAA7E' },
  { id: 'chocolat', slot: 'collection-06', price: 12, tint: '#5A3424' },
] as const
export type CollectionId = (typeof collection)[number]['id']

/**
 * Laboratory: the four gestures and the dial the visitor turns for each, in the dial's own unit (whole steps).
 * `house` is the bakery's own setting, marked on the dial; scrolling sweeps the dial to it (or to `max`).
 * select: which ingredient (index into `labIngredients`) · measure: dough hydration, % · craft: single folds
 * (3^n butter layers) · finish: minutes in the oven at 180 °C.
 */
export const labSteps = [
  { id: 'select', min: 0, max: 2, house: null, majors: [0, 1, 2] },
  { id: 'measure', min: 50, max: 80, house: 62, majors: [50, 55, 60, 65, 70, 75, 80] },
  { id: 'craft', min: 0, max: 3, house: 3, majors: [0, 1, 2, 3] },
  { id: 'finish', min: 0, max: 24, house: 18, majors: [0, 6, 12, 18, 24] },
] as const
export type LabStep = (typeof labSteps)[number]

/** Specimens under the laboratory lens: the "select" dial positions, then the croissant that bakes. */
export const labIngredients = ['ingredients-01', 'ingredients-04', 'ingredients-02'] as const
export const labBakeSlot = 'collection-01'

/**
 * The viennoiserie counter on the home page: the whole collection in 3D, on one turning plate, each piece a product
 * of the collection above (same id, so names, notes and prices come from there).
 */
export const counter = ['croissant', 'painChocolat', 'amande', 'mini', 'pistache', 'chocolat'] as const
export type CounterId = (typeof counter)[number]

/** Collections page (brand profile "Our Collections"). */
export const menuCollections = [
  { id: 'morning', slot: 'atelier-03' },
  { id: 'viennoiserie', slot: 'collection-01' },
  { id: 'brunch', slot: 'brunch-table' },
  { id: 'savory', slot: 'interior-wide' },
  { id: 'sweet', slot: 'collection-06' },
  { id: 'seasonal', slot: 'atelier-04' },
  /** "Drinks" in the brand profile: specialty coffee, Turkish coffee and Turkish tea. */
  { id: 'drinks', slot: 'atelier-02' },
] as const

export const ingredients = [
  { id: 'flour', slot: 'ingredients-01' },
  { id: 'vanilla', slot: 'ingredients-02' },
  { id: 'cocoa', slot: 'ingredients-03' },
  { id: 'butter', slot: 'ingredients-04' },
] as const

/**
 * Press logos for the marquee. Empty until real coverage exists: no logos are invented. Add one entry per
 * publication and the row appears automatically, and the section title becomes "Press & kind words".
 * `logo`: a single-colour SVG or PNG on a transparent background in /public/press/ (it is tinted champagne).
 *
 * Example: { name: 'Publication name', logo: '/press/publication.svg', url: 'https://…' }
 */
export const press: { name: string; logo: string; url?: string }[] = []
