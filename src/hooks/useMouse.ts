import { useEffect } from 'react'
import { pointer } from '@/lib/store'

/** Tracks the pointer globally into the mutable `pointer` store (no React renders). */
export function useMouse() {
  useEffect(() => {
    const move = (e: PointerEvent) => {
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.nx = (e.clientX / window.innerWidth) * 2 - 1
      pointer.ny = -((e.clientY / window.innerHeight) * 2 - 1)
      pointer.active = true
    }
    const leave = () => {
      pointer.active = false
    }
    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [])
}
