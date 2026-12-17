import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { useExperience } from '../state/experienceStore'

/**
 * Phones may take the GPU away from a tab (memory pressure, long time in the
 * background). Baked lighting cannot be restored reliably, so offer a fresh
 * start instead; visits, gifts and wishes are kept in the session.
 */
export function ContextGuard() {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    const canvas = gl.domElement
    const lost = () => useExperience.getState().setSceneLost()
    canvas.addEventListener('webglcontextlost', lost)
    return () => canvas.removeEventListener('webglcontextlost', lost)
  }, [gl])
  return null
}
