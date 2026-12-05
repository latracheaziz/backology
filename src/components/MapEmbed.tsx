import { useLang } from '@/hooks/useLang'
import { site } from '@/content/site'
import { Seal } from './Logo'

/**
 * OpenStreetMap embed, darkened with CSS filters to sit in the palette. Until coordinates exist
 * (site.contact.map), a drawn "plan" with the seal as the pin stands in.
 */
export function MapEmbed({ className = '' }: { className?: string }) {
  const { t } = useLang()
  const { lat, lng, zoom } = site.contact.map
  if (lat !== null && lng !== null) {
    const d = 0.01 * Math.pow(2, 16 - zoom)
    const bbox = [lng - d, lat - d * 0.6, lng + d, lat + d * 0.6].join(',')
    return (
      <div className={`arch relative overflow-hidden bg-espresso ${className}`}>
        <iframe
          title={t('contact.mapTitle')}
          src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`}
          loading="lazy"
          className="absolute inset-0 h-full w-full border-0"
          style={{
            filter: 'invert(.92) hue-rotate(185deg) sepia(.35) saturate(.7) brightness(.85) contrast(.95)',
          }}
        />
      </div>
    )
  }
  return (
    <div
      className={`arch relative overflow-hidden bg-espresso ${className}`}
      role="img"
      aria-label={t('contact.mapPending')}
    >
      <svg
        aria-hidden
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 400 500"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern id="map-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M40 0H0V40" fill="none" stroke="#4a3228" strokeWidth=".6" />
          </pattern>
        </defs>
        <rect width="400" height="500" fill="url(#map-grid)" />
        <path
          d="M-20 330 C 80 300 140 360 230 320 S 360 250 430 270"
          fill="none"
          stroke="#6e5e52"
          strokeWidth="10"
          opacity=".35"
        />
        <path d="M120 -10 L 170 520" stroke="#6e5e52" strokeWidth="6" opacity=".3" />
        <path d="M-10 150 L 410 200" stroke="#6e5e52" strokeWidth="4" opacity=".25" />
        <circle cx="200" cy="260" r="70" fill="none" stroke="#c9a46a" strokeDasharray="2 6" opacity=".6" />
        <circle cx="200" cy="260" r="120" fill="none" stroke="#c9a46a" strokeDasharray="2 8" opacity=".3" />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="flex flex-col items-center gap-4">
          <Seal decorative className="h-20 w-20" />
          <p className="lab lab-sm text-muted">{t('contact.mapPending')}</p>
        </div>
      </div>
    </div>
  )
}
