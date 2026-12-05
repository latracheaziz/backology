import { forwardRef, useId, type SVGProps } from 'react'
import { SEAL, WORDMARK } from './logo/logoPaths'

type Variant = 'gold' | 'cream' | 'dark' | 'current'

const useGold = () => `bk-gold-${useId().replace(/:/g, '')}`

function GoldDefs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#E8CF9B" />
        <stop offset=".45" stopColor="#C9A46A" />
        <stop offset="1" stopColor="#9C7A43" />
      </linearGradient>
    </defs>
  )
}

const paint = (variant: Variant, id: string) =>
  variant === 'gold'
    ? `url(#${id})`
    : variant === 'cream'
      ? 'var(--creme)'
      : variant === 'dark'
        ? 'var(--text-dark)'
        : 'currentColor'

type Base = Omit<SVGProps<SVGSVGElement>, 'ref'> & { variant?: Variant; title?: string }

/** Serif wordmark, converted to paths (no font dependency). */
export const Wordmark = forwardRef<SVGSVGElement, Base>(function Wordmark(
  { variant = 'gold', title = 'Bakeology', ...rest },
  ref,
) {
  const id = useGold()
  return (
    <svg ref={ref} viewBox={WORDMARK.viewBox} role="img" aria-label={title} {...rest}>
      {variant === 'gold' && <GoldDefs id={id} />}
      <path d={WORDMARK.d} fill={paint(variant, id)} />
    </svg>
  )
})

/** Lab seal: measurement ring + brand shield-B. Parts are tagged with data-part for animation. */
export const Seal = forwardRef<SVGSVGElement, Base & { decorative?: boolean }>(function Seal(
  { variant = 'gold', title = 'Bakeology', decorative, ...rest },
  ref,
) {
  const id = useGold()
  const c = paint(variant, id)
  return (
    <svg
      ref={ref}
      viewBox="0 0 200 200"
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : title}
      {...rest}
    >
      {variant === 'gold' && <GoldDefs id={id} />}
      <g fill="none" stroke={c}>
        <circle data-part="outer" cx="100" cy="100" r="97" strokeWidth="1.1" pathLength={1} />
        <circle data-part="inner" cx="100" cy="100" r="66" strokeWidth=".7" pathLength={1} />
        <path data-part="ticks" d={SEAL.ticks} strokeWidth=".6" />
        <path data-part="shield" d={SEAL.shieldD} strokeWidth="1.3" pathLength={1} />
      </g>
      <g fill={c}>
        <path data-part="text" d={SEAL.ringD} />
        <path data-part="b" d={SEAL.bD} />
        <circle data-part="drop" cx={SEAL.drop.cx} cy={SEAL.drop.cy} r={SEAL.drop.r} />
      </g>
    </svg>
  )
})

/** Compact shield-B mark for the navbar and favicons. */
export function Mark({ variant = 'gold', title = 'Bakeology', ...rest }: Base) {
  const id = useGold()
  const c = paint(variant, id)
  return (
    <svg viewBox="71 67 58 66" role="img" aria-label={title} {...rest}>
      {variant === 'gold' && <GoldDefs id={id} />}
      <path d={SEAL.shieldD} fill="none" stroke={c} strokeWidth="2" />
      <path d={SEAL.bD} fill={c} />
      <circle cx={SEAL.drop.cx} cy={SEAL.drop.cy} r={SEAL.drop.r + 0.4} fill={c} />
    </svg>
  )
}
