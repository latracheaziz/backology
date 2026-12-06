import { useLang } from '@/hooks/useLang'
import { layers, type LayerId } from '@/content/data'

const W = 120 // half width of the drawn croissant
const CX = 160

/** Top contour of a croissant seen from the front: a low arch with rolled lobes. */
function arch(h: number, k = 1, steps = 60) {
  const pts: [number, number][] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const x = (t * 2 - 1) * W * k
    const lobe = 0.82 + 0.18 * Math.pow(Math.abs(Math.sin(t * Math.PI * 5)), 0.6)
    pts.push([CX + x, -h * k * Math.pow(Math.sin(Math.PI * t), 0.8) * lobe])
  }
  return pts
}
const line = (pts: [number, number][]) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

/** A sheet of the top half: the band between an outer and an inner arch. */
function sheet(h: number, inner: number) {
  const outer = arch(h)
  const inside = arch(h * inner, 1).reverse()
  return `M${line(outer)} L${line(inside)} Z`
}

const PARTS: Record<LayerId, { h: number; draw: (y: number) => JSX.Element }> = {
  crust: {
    h: 52,
    draw: (y) => (
      <g transform={`translate(0 ${y + 52})`}>
        <path d={sheet(52, 0.84)} fill="url(#dg-crust)" />
      </g>
    ),
  },
  lamination: {
    h: 44,
    draw: (y) => (
      <g transform={`translate(0 ${y + 44})`}>
        <path d={sheet(44, 0.66)} fill="#f2d9a6" />
        {[0.7, 0.75, 0.8, 0.85, 0.9, 0.95].map((k) => (
          <polyline key={k} points={line(arch(44 * k))} fill="none" stroke="#c88540" strokeWidth="1" />
        ))}
      </g>
    ),
  },
  butter: {
    h: 30,
    draw: (y) => (
      <g transform={`translate(0 ${y + 30})`}>
        <path d={sheet(30, 0.88)} fill="#f2cf6c" />
      </g>
    ),
  },
  crumb: {
    h: 34,
    draw: (y) => (
      <g transform={`translate(0 ${y + 17})`}>
        <ellipse cx={CX} cy="0" rx={W} ry="17" fill="#a36a32" />
        <clipPath id="dg-face">
          <ellipse cx={CX} cy="0" rx={W - 5} ry="13" />
        </clipPath>
        <g clipPath="url(#dg-face)" stroke="#f4ddae" strokeLinecap="round" fill="none">
          {[-10, -5, 0, 5, 10].map((o, i) => (
            <path
              key={o}
              d={`M${CX - W} ${o} Q ${CX - 60} ${o - 3 + i} ${CX} ${o} T ${CX + W} ${o}`}
              strokeWidth={2.6 - Math.abs(o) * 0.08}
            />
          ))}
          {[-80, -46, -12, 22, 58, 90].map((x, i) => (
            <path key={x} d={`M${CX + x} ${-9 + (i % 2) * 4} l${4 - (i % 3) * 3} 8`} strokeWidth="1.6" />
          ))}
        </g>
        <ellipse cx={CX} cy="0" rx={W} ry="17" fill="none" stroke="#8a451a" strokeWidth="4" />
      </g>
    ),
  },
  dough: {
    h: 26,
    draw: (y) => (
      <g transform={`translate(0 ${y})`}>
        <path
          d={`M${CX - W} 2 Q ${CX - W + 10} 24 ${CX} 26 Q ${CX + W - 10} 24 ${CX + W} 2 Z`}
          fill="url(#dg-crust)"
        />
      </g>
    ),
  },
}

/**
 * Static anatomy plate, used instead of the 3D croissant when motion is reduced or WebGL is missing:
 * the same parts, drawn apart, with the same lab labels.
 */
export function AnatomyDiagram() {
  const { t } = useLang()
  let y = 24
  const rows = layers.map((l, i) => {
    const h = PARTS[l.id].h
    const row = { ...l, y, h, i }
    y += h + 34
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
          <svg viewBox={`0 0 640 ${y}`} className="w-full" role="img" aria-label={t('anatomy.title')}>
            <defs>
              <linearGradient id="dg-crust" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#8a451a" />
                <stop offset="0.6" stopColor="#c27631" />
                <stop offset="1" stopColor="#e2a85e" />
              </linearGradient>
            </defs>
            {rows.map((r) => {
              const cy = r.y + r.h / 2
              return (
                <g key={r.id}>
                  {PARTS[r.id].draw(r.y)}
                  <polyline
                    points={`${CX + W + 4},${cy} 320,${cy} 340,${cy}`}
                    fill="none"
                    stroke="#c9a46a"
                    strokeWidth="1"
                  />
                  <circle cx={CX + W + 4} cy={cy} r="3" fill="#0d0806" stroke="#e8cf9b" />
                  <text
                    x="350"
                    y={cy - 2}
                    fill="#e8cf9b"
                    fontFamily="var(--font-label)"
                    fontSize="11"
                    letterSpacing="1.5"
                  >
                    FIG. {String(r.i + 1).padStart(2, '0')} — {t(`anatomy.layers.${r.id}.label`)}
                  </text>
                  <text
                    x="350"
                    y={cy + 14}
                    fill="#8c7b6e"
                    fontFamily="var(--font-label)"
                    fontSize="10"
                    letterSpacing="1.5"
                  >
                    {r.spec}
                  </text>
                </g>
              )
            })}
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
