import { useEffect } from 'react'
import { pointer } from '@/lib/store'

/** Tracks the pointer (or, on phones, the device tilt) into the mutable `pointer` store (no React renders). */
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
    // phones: tilting the device steers the same values (Android sends orientation without asking; iOS only
    // after a permission prompt, which a bakery site should not raise, so the pieces simply keep their idle motion)
    const coarse = window.matchMedia('(pointer: coarse)').matches
    let rest: number | null = null
    const tilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return
      // the angle the phone is held at when the page opens counts as "level"
      rest ??= e.beta
      pointer.nx = Math.max(-1, Math.min(1, e.gamma / 25))
      pointer.ny = Math.max(-1, Math.min(1, (rest - e.beta) / 25))
      pointer.active = true
    }
    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    if (coarse) window.addEventListener('deviceorientation', tilt, { passive: true })
    return () => {
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
      window.removeEventListener('deviceorientation', tilt)
    }
  }, [])
}
