import { LazyCanvas } from './LazyCanvas'
import PortalScene from './scenes/PortalScene'
import { loader } from '@/lib/loader'

/** The home entrance canvas (lazy chunk): the world the hero flies through. */
export default function StageCanvas({
  quality,
  reduced,
  label,
}: {
  quality: 'high' | 'low'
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
      shadows={quality === 'high'}
      camera={{ fov: 35, near: 0.1, far: 60, position: [0, 0.95, 10] }}
      label={label}
      onCreated={() => loader.progress('stage', 0.5)}
    >
      <PortalScene quality={quality} reduced={reduced} />
    </LazyCanvas>
  )
}
