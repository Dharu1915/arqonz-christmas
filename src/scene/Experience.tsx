import { AdaptiveDpr, PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { Suspense, useCallback, useRef, useState } from 'react'
import * as THREE from 'three'
import './look'
import { useExperience } from '../state/experienceStore'
import { CameraRig } from './camera/CameraRig'
import { ContextGuard } from './ContextGuard'
import { cam } from './director/director'
import { PostFX } from './effects/PostFX'
import { Warmup } from './Warmup'
import { WinterWorld } from './WinterWorld'

/** Flags the scene as ready once shaders are compiled and a few frames have rendered. */
function ReadySignal() {
  const frames = useRef(0)
  const setSceneReady = useExperience((s) => s.setSceneReady)
  useFrame((state) => {
    frames.current++
    if (import.meta.env.DEV && frames.current === 1) (window as unknown as Record<string, unknown>).__r3f = state
    if (frames.current === 4) setSceneReady()
  })
  return null
}

export function Experience() {
  const quality = useExperience((s) => s.quality)
  // The closing titles cover the world completely: let the GPU rest behind them.
  const covered = useExperience((s) => s.covered)
  const degrade = useExperience((s) => s.degradeQuality)
  // Nothing is drawn until the shaders are ready (see Warmup).
  const [warm, setWarm] = useState(false)
  const onWarm = useCallback(() => setWarm(true), [])
  const resting = covered || !warm

  return (
    <Canvas
      className="experience-canvas"
      dpr={quality.dpr}
      frameloop={resting ? 'never' : 'always'}
      flat
      shadows={quality.shadows ? 'percentage' : false}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false, alpha: false }}
      camera={{ fov: cam.fov, near: 0.3, far: 6000, position: [cam.px, cam.py, cam.pz] }}
      onCreated={({ gl, scene }) => {
        gl.outputColorSpace = THREE.SRGBColorSpace
        scene.background = new THREE.Color('#020708')
      }}
    >
      <PerformanceMonitor key={String(resting)} onDecline={degrade} flipflops={3} />
      <AdaptiveDpr pixelated={false} />
      <fogExp2 attach="fog" args={['#164a5e', 0.001]} />
      <Suspense fallback={null}>
        <WinterWorld quality={quality} />
        <CameraRig />
        <PostFX quality={quality} />
        <ReadySignal />
        <Warmup onWarm={onWarm} />
        <ContextGuard />
      </Suspense>
    </Canvas>
  )
}
