/**
 * Language-neutral data: ids, prices, colors, image slots, 3D parameters.
 * All human-readable text lives in ./locales/{en,ar}.json under the same ids.
 */

/** Anatomy layers, top → bottom (the order they lift off). */
export const layers = [
  { id: 'decor', spec: 'Ø 32 MM / 18 °C' },
  { id: 'glaze', spec: '1.5 MM / 35 °C' },
  { id: 'mousse', spec: '30 MM / 4 °C' },
  { id: 'sponge', spec: '10 MM / 180 °C' },
  { id: 'cremeux', spec: '12 MM / 4 °C' },
  { id: 'base', spec: '8 MM / 165 °C' },
] as const
export type LayerId = (typeof layers)[number]['id']

/** Signature collection. Prices are placeholders — currency is set in site.ts. */
export const collection = [
  { id: 'croissant', slot: 'collection-01', price: 7.5, tint: '#D9A85B' },
  { id: 'painChocolat', slot: 'collection-02', price: 8.5, tint: '#7A4430' },
  { id: 'amande', slot: 'collection-03', price: 9.5, tint: '#C9A46A' },
  { id: 'simit', slot: 'collection-04', price: 4.5, tint: '#A8692F' },
  { id: 'borek', slot: 'collection-05', price: 14, tint: '#7F8F5A' },
  { id: 'baklava', slot: 'collection-06', price: 18, tint: '#9DAA7E' },
  { id: 'kunefe', slot: 'collection-07', price: 22, tint: '#C0602E' },
  { id: 'entremet', slot: 'collection-08', price: 120, tint: '#C77B43' },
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

/** Macaron tower flavors (bottom → top). */
export const macarons = [
  { id: 'pistache', shell: '#A9B97F', filling: '#DCE2B4' },
  { id: 'framboise', shell: '#C2566B', filling: '#F2CBD1' },
  { id: 'caramel', shell: '#C98A4B', filling: '#8A4E22' },
  { id: 'vanille', shell: '#F1E6CF', filling: '#FBF6EA' },
  { id: 'cafe', shell: '#8B5E3C', filling: '#E3CDB0' },
  { id: 'chocolat', shell: '#4A2A1E', filling: '#2A1510' },
  { id: 'orange', shell: '#E39A4A', filling: '#F6DDB7' },
  { id: 'sesame', shell: '#D9C49A', filling: '#B48A5A' },
] as const
export type MacaronId = (typeof macarons)[number]['id']

/** Collections page (brand profile "Our Collections"). */
export const menuCollections = [
  { id: 'morning', slot: 'atelier-03' },
  { id: 'viennoiserie', slot: 'collection-01' },
  { id: 'brunch', slot: 'brunch-table' },
  { id: 'savory', slot: 'collection-05' },
  { id: 'sweet', slot: 'collection-06' },
  { id: 'seasonal', slot: 'collection-08' },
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
 * Guest quotes are SAMPLE COPY written for the layout — replace them with real reviews before launch
 * (locales → testimonials.quotes), then set this to false to remove the "sample quotes" label.
 */
export const TESTIMONIALS_ARE_SAMPLES = true

/**
 * Press logos for the marquee. Empty until real coverage exists: no logos are invented. Add one entry per
 * publication and the row appears automatically, and the section title becomes "Press & kind words".
 * `logo`: a single-colour SVG or PNG on a transparent background in /public/press/ (it is tinted champagne).
 *
 * Example: { name: 'Publication name', logo: '/press/publication.svg', url: 'https://…' }
 */
export const press: { name: string; logo: string; url?: string }[] = []
