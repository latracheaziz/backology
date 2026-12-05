import type { CSSProperties } from 'react'
import { images } from '@/lib/images'

type Props = {
  slot: string
  alt: string
  sizes?: string
  className?: string
  imgClassName?: string
  priority?: boolean
  style?: CSSProperties
  imgStyle?: CSSProperties
}

/** Responsive <picture> (AVIF → WebP → JPG) for a named image slot. See README → "Images". */
export function Img({
  slot,
  alt,
  sizes = '100vw',
  className,
  imgClassName,
  priority,
  style,
  imgStyle,
}: Props) {
  const e = images[slot]
  if (!e) return <div className={className} style={style} role="img" aria-label={alt} />
  const set = (ext: string) => e.widths.map((w) => `/images/${slot}-${w}.${ext} ${w}w`).join(', ')
  return (
    <picture className={className} style={style}>
      <source type="image/avif" srcSet={set('avif')} sizes={sizes} />
      <source type="image/webp" srcSet={set('webp')} sizes={sizes} />
      <img
        src={`/images/${slot}.jpg`}
        alt={alt}
        width={e.w}
        height={e.h}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        className={imgClassName}
        style={imgStyle}
        draggable={false}
      />
    </picture>
  )
}
