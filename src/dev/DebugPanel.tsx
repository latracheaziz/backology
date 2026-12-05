import { useEffect } from 'react'
import { useControls } from 'leva'
import { debugParams } from './params'

/** Dev-only tuning panel. Loaded lazily behind `import.meta.env.DEV && ?debug` — never in production. */
export default function DebugPanel() {
  const values = useControls('Stage', {
    glazeColor: debugParams.get().glazeColor,
    bloom: { value: debugParams.get().bloom, min: 0, max: 2, step: 0.01 },
    envIntensity: { value: debugParams.get().envIntensity, min: 0, max: 3, step: 0.01 },
  })
  useEffect(() => {
    debugParams.set(values)
  }, [values])
  return null
}
