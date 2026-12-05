/**
 * The social networks on the contact page, in the order of the box (back row, then front row). Account URLs
 * live in `site.social` (src/content/site.ts); the logos are in socialMarks.ts, loaded with the contact page.
 */
export const socialIds = [
  'instagram',
  'facebook',
  'tiktok',
  'snapchat',
  'pinterest',
  'x',
  'threads',
  'youtube',
] as const
export type SocialId = (typeof socialIds)[number]

export const socialNames: Record<SocialId, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  snapchat: 'Snapchat',
  pinterest: 'Pinterest',
  x: 'X',
  threads: 'Threads',
  youtube: 'YouTube',
}

/** Display handle from a profile URL: https://instagram.com/bakeology → @bakeology. */
export function socialHandle(url: string) {
  try {
    const parts = new URL(url).pathname.split('/').filter(Boolean)
    const last = parts[parts.length - 1]
    if (!last) return new URL(url).hostname.replace(/^www\./, '')
    return last.startsWith('@') ? last : '@' + last
  } catch {
    return url
  }
}
