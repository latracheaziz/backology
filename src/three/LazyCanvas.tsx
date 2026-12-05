import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import type { CanvasProps } from '@react-three/fiber'

// Type-only import above: this module stays free of three.js, so sections can use it without pulling the 3D
// engine into the entry bundle. The canvas itself is fetched when it first nears the viewport.
const CanvasHost = lazy(() => import('./CanvasHost'))

type Props = Omit<CanvasProps, 'children' | 'frameloop'> & {
  children: ReactNode
  className?: string
  /** Mount distance ahead of the viewport. */
  mountMargin?: string
  /** Render continuously only while visible; 'demand' for static scenes (reduced motion). */
  mode?: 'always' | 'demand'
  maxDpr?: number
  label?: string
  /** The scene goes through post-processing (render targets): see CanvasHost. */
  offscreen?: boolean
}

/**
 * Canvas that mounts when it approaches the viewport and stops rendering when off-screen
 * (frameloop "never"), so several 3D moments can coexist without burning the GPU.
 */
export function LazyCanvas({
  children,
  className = '',
  mountMargin = '60% 0px',
  mode = 'always',
  maxDpr = 1.75,
  label,
  offscreen,
  ...canvas
}: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const near = new IntersectionObserver(([e]) => e.isIntersecting && setMounted(true), {
      rootMargin: mountMargin,
    })
    const vis = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '0px' })
    near.observe(el)
    vis.observe(el)
    return () => {
      near.disconnect()
      vis.disconnect()
    }
  }, [mountMargin])

  return (
    <div
      ref={ref}
      className={className}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      {mounted && (
        <Suspense fallback={null}>
          <CanvasHost frameloop={visible ? mode : 'never'} maxDpr={maxDpr} offscreen={offscreen} {...canvas}>
            {children}
          </CanvasHost>
        </Suspense>
      )}
    </div>
  )
}
