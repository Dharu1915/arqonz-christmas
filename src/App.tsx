import { lazy, Suspense, useEffect, useMemo } from 'react'
import { hasWebGL } from './lib/quality'
import { startIntro } from './scene/director/director'
import { useExperience } from './state/experienceStore'
import { SceneErrorBoundary, WebGLFallback } from './ui/Fallback'
import { IntroOverlay } from './ui/IntroOverlay'
import { LoadingScreen } from './ui/LoadingScreen'
import { SceneLost } from './ui/SceneLost'

// The 3D bundle (three, R3F, postprocessing) loads after the branded loader has painted.
const Experience = lazy(() => import('./scene/Experience').then((m) => ({ default: m.Experience })))

export default function App() {
  const webgl = useMemo(() => hasWebGL(), [])
  const sceneReady = useExperience((s) => s.sceneReady)
  const phase = useExperience((s) => s.phase)

  // Roll the opening titles once the world has rendered its first frames.
  useEffect(() => {
    if (sceneReady && useExperience.getState().phase === 'boot') {
      const id = window.setTimeout(startIntro, 600)
      return () => window.clearTimeout(id)
    }
  }, [sceneReady])

  if (!webgl) return <WebGLFallback />

  return (
    <SceneErrorBoundary>
      <Suspense fallback={null}>
        <Experience />
      </Suspense>
      <div className={`cinema-shade is-${phase}`} aria-hidden />
      <IntroOverlay />
      <LoadingScreen />
      <SceneLost />
    </SceneErrorBoundary>
  )
}
