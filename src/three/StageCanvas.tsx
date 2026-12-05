import { LazyCanvas } from './LazyCanvas'
import StageScene from './scenes/StageScene'
import { loader } from '@/lib/loader'

/** The shared hero + anatomy canvas (lazy chunk). */
export default function StageCanvas({
  quality,
  rtl,
  reduced,
  label,
}: {
  quality: 'high' | 'low'
  rtl: boolean
  reduced: boolean
  label: string
}) {
  return (
    <LazyCanvas
      className="absolute inset-0"
      mountMargin="200% 0px"
      mode={reduced ? 'demand' : 'always'}
      maxDpr={quality === 'high' ? 1.75 : 1.5}
      offscreen={quality === 'high'}
      camera={{ fov: 30, near: 0.1, far: 60, position: [0, 2, 6] }}
      label={label}
      onCreated={() => loader.progress('stage', 0.5)}
    >
      <StageScene quality={quality} rtl={rtl} reduced={reduced} />
    </LazyCanvas>
  )
}
