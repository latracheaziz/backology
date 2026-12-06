import { Suspense, useCallback, useEffect, useState, type ReactNode } from 'react'
import { Canvas, useThree, type CanvasProps } from '@react-three/fiber'
import * as THREE from 'three'

export type CanvasHostProps = Omit<CanvasProps, 'children'> & {
  children: ReactNode
  maxDpr: number
  /**
   * The scene is drawn into a render target (post-processing). three.js builds different shader variants for
   * offscreen targets (no tone mapping, linear output), so the warm-up must compile those.
   */
  offscreen?: boolean
}

/** Longest the canvas waits for parallel shader compilation before drawing anyway. */
const MAX_WAIT_MS = 12000

/**
 * Compiles every shader of the scene without blocking (KHR_parallel_shader_compile through compileAsync), then
 * lets the canvas start drawing. Rendered after the scene inside the same Suspense boundary, so its effect runs
 * once lazily loaded scenes and their textures are in place.
 */
function WarmUp({
  compiled,
  onCompiled,
  offscreen,
}: {
  compiled: boolean
  onCompiled: () => void
  offscreen: boolean
}) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    let alive = true
    let timer = 0
    const started = performance.now()
    const done = () => {
      if (!alive) return
      alive = false
      onCompiled()
    }
    // Same idea as renderer.compileAsync(), which in three r169 throws from its polling timer (and never
    // settles) when a material is disposed before its program is ready. Any failure here only means the
    // first frame compiles synchronously, as it would have anyway; the cap guarantees the canvas starts.
    try {
      const previous = gl.getRenderTarget()
      const target = offscreen ? new THREE.WebGLRenderTarget(1, 1) : null
      if (target) gl.setRenderTarget(target)
      const pending = gl.compile(scene, camera)
      gl.setRenderTarget(previous)
      target?.dispose()
      const check = () => {
        if (!alive) return
        pending.forEach((m) => {
          const props = gl.properties.get(m) as { currentProgram?: { isReady(): boolean } } | undefined
          const program = props?.currentProgram
          if (!program || program.isReady()) pending.delete(m)
        })
        if (!pending.size || performance.now() - started > MAX_WAIT_MS) done()
        else timer = window.setTimeout(check, 16)
      }
      check()
    } catch {
      done()
    }
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [gl, scene, camera, onCompiled, offscreen])
  // "demand" canvases (reduced motion) need one explicit frame once they are allowed to draw
  useEffect(() => {
    if (compiled) invalidate()
  }, [compiled, invalidate])
  return null
}

/**
 * The actual R3F canvas. It lives in its own module so `three` and `@react-three/fiber` load only when a
 * LazyCanvas first approaches the viewport, never on the critical path of the first paint.
 *
 * The frame loop stays off until the shaders are compiled: on the first draw three.js waits for each program to
 * link, which on Windows (ANGLE → Direct3D) can freeze the page for seconds; compiling in parallel first keeps
 * the preloader and the scroll smooth.
 */
export default function CanvasHost({
  children,
  maxDpr,
  frameloop,
  offscreen = false,
  ...canvas
}: CanvasHostProps) {
  const [compiled, setCompiled] = useState(false)
  const onCompiled = useCallback(() => setCompiled(true), [])
  return (
    <Canvas
      dpr={[1, Math.min(maxDpr, window.devicePixelRatio || 1)]}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
      }}
      {...canvas}
      frameloop={compiled ? frameloop : 'never'}
      // fades in with its first frame rather than popping in (a stage that arrives after the preloader, a
      // section scene mounting mid-scroll)
      style={{ ...canvas.style, opacity: compiled ? 1 : 0, transition: 'opacity 0.9s ease' }}
    >
      <Suspense fallback={null}>
        {children}
        <WarmUp compiled={compiled} onCompiled={onCompiled} offscreen={offscreen} />
      </Suspense>
    </Canvas>
  )
}
