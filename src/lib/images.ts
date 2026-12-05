import manifest from '@/content/imageManifest.json'

/** Generated image variants per slot (written by `npm run images`). */
export type ImageEntry = { w: number; h: number; widths: number[] }
export const images = manifest as Record<string, ImageEntry>

/** URL of the closest generated variant ≥ `width` (for WebGL textures). */
export function imageUrl(slot: string, width = 960, ext: 'webp' | 'avif' | 'jpg' = 'webp') {
  const e = images[slot]
  if (!e || ext === 'jpg') return `/images/${slot}.jpg`
  const w = e.widths.find((x) => x >= width) ?? e.widths[e.widths.length - 1]
  return `/images/${slot}-${w}.${ext}`
}
