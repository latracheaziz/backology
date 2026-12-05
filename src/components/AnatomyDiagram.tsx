import { useLang } from '@/hooks/useLang'
import { layers } from '@/content/data'

const COLORS: Record<string, string> = {
  decor: '#e9c46a',
  glaze: '#7a3418',
  mousse: '#f1e4cc',
  sponge: '#d4a862',
  cremeux: '#9fae66',
  base: '#c98b45',
}
const HEIGHTS: Record<string, number> = { decor: 10, glaze: 8, mousse: 54, sponge: 24, cremeux: 28, base: 20 }

/**
 * Static anatomy plate, used instead of the 3D explosion when motion is reduced or WebGL is missing.
 * A drawn, exploded cross-section with the same lab labels.
 */
export function AnatomyDiagram() {
  const { t } = useLang()
  let y = 30
  const rows = layers.map((l, i) => {
    const h = HEIGHTS[l.id]
    const row = { ...l, y, h, i }
    y += h + 26
    return row
  })

  return (
    <section id="anatomy" className="relative z-10 bg-noir py-[16vh]" aria-labelledby="anatomy-title">
      <div className="wrap grid gap-14 md:grid-cols-12">
        <header className="md:col-span-4">
          <p className="lab text-champagne">{t('anatomy.kicker')}</p>
          <h2 id="anatomy-title" className="display mt-4 text-[clamp(40px,5vw,92px)] text-ivory">
            {t('anatomy.title')}
          </h2>
          <p className="mt-6 max-w-[36ch] text-paper/70">{t('anatomy.intro')}</p>
        </header>
        <figure className="md:col-span-8">
          <svg viewBox={`0 0 640 ${y + 10}`} className="w-full" role="img" aria-label={t('anatomy.title')}>
            {rows.map((r) => (
              <g key={r.id}>
                {r.id === 'decor' ? (
                  <>
                    <ellipse cx="150" cy={r.y + 6} rx="34" ry="8" fill={COLORS.decor} opacity=".9" />
                    <path
                      d={`M120 ${r.y + 4} l12 -6 l9 5 l14 -7 l8 6`}
                      stroke="#fff3cf"
                      strokeWidth="1"
                      fill="none"
                    />
                  </>
                ) : (
                  <rect
                    x="40"
                    y={r.y}
                    width="240"
                    height={r.h}
                    rx={r.id === 'glaze' ? 4 : 2}
                    fill={COLORS[r.id]}
                  />
                )}
                <polyline
                  points={`${r.id === 'decor' ? 186 : 284},${r.y + r.h / 2} 320,${r.y + r.h / 2} 340,${r.y + r.h / 2}`}
                  fill="none"
                  stroke="#c9a46a"
                  strokeWidth="1"
                />
                <circle
                  cx={r.id === 'decor' ? 186 : 284}
                  cy={r.y + r.h / 2}
                  r="3"
                  fill="#0d0806"
                  stroke="#e8cf9b"
                />
                <text
                  x="350"
                  y={r.y + r.h / 2 - 2}
                  fill="#e8cf9b"
                  fontFamily="var(--font-mono)"
                  fontSize="11"
                  letterSpacing="1.5"
                >
                  FIG. {String(r.i + 1).padStart(2, '0')} — {t(`anatomy.layers.${r.id}.label`)}
                </text>
                <text
                  x="350"
                  y={r.y + r.h / 2 + 14}
                  fill="#8c7b6e"
                  fontFamily="var(--font-mono)"
                  fontSize="10"
                  letterSpacing="1.5"
                >
                  {r.spec}
                </text>
              </g>
            ))}
          </svg>
          <ol className="mt-12 grid gap-8 sm:grid-cols-2">
            {layers.map((l, i) => (
              <li key={l.id}>
                <p className="lab lab-sm text-muted">
                  {t('anatomy.layer')} {String(i + 1).padStart(2, '0')}
                </p>
                <h3 className="serif mt-2 text-[26px] leading-tight text-ivory">
                  {t(`anatomy.layers.${l.id}.name`)}
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-paper/65">
                  {t(`anatomy.layers.${l.id}.why`)}
                </p>
              </li>
            ))}
          </ol>
        </figure>
      </div>
    </section>
  )
}
