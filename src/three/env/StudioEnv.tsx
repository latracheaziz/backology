import { Environment, Lightformer } from '@react-three/drei'

/**
 * Warm studio environment built from light-formers — no HDRI download, and reflections that read as
 * a pastry kitchen: a big soft key above, copper strips from the oven side, a ring for the glaze highlight.
 */
export function StudioEnv({ intensity = 1 }: { intensity?: number }) {
  return (
    <Environment resolution={256} frames={1} environmentIntensity={intensity}>
      <color attach="background" args={['#0d0806']} />
      <Lightformer
        form="rect"
        intensity={3.2}
        color="#ffe2b8"
        position={[0, 5, 1]}
        rotation-x={Math.PI / 2}
        scale={[7, 2.6, 1]}
      />
      <Lightformer
        form="rect"
        intensity={2.4}
        color="#e58f4e"
        position={[-5, 1.2, -0.5]}
        rotation-y={Math.PI / 2}
        scale={[6, 0.9, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1.6}
        color="#fff1dc"
        position={[5, 1.8, 1]}
        rotation-y={-Math.PI / 2}
        scale={[5, 0.5, 1]}
      />
      <Lightformer
        form="ring"
        intensity={1.8}
        color="#e8cf9b"
        position={[1.5, 2.5, 5]}
        scale={1.6}
        target={[0, 0, 0]}
      />
      <Lightformer
        form="rect"
        intensity={0.8}
        color="#c77b43"
        position={[0, -3, -2]}
        rotation-x={-Math.PI / 2}
        scale={[8, 3, 1]}
      />
    </Environment>
  )
}
