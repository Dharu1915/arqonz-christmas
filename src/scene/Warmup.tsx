import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import * as THREE from 'three'

/** A driver that never reports "ready" must not hold the visitor at the loader. */
const PATIENCE = 12000
const pause = () => new Promise<void>((r) => setTimeout(r))

type Drawable = THREE.Mesh | THREE.Points | THREE.Line | THREE.Sprite
const drawable = (o: THREE.Object3D): o is Drawable => 'material' in o && !!o.material

/**
 * Compiles every material before the first frame is drawn, a few at a time,
 * so the loading screen keeps moving instead of the whole page freezing for
 * seconds on the first render.
 */
async function compileScene(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, live: () => boolean) {
  // Post-processing draws the scene into an HDR buffer, and three builds its
  // shaders for the buffer that is bound: compile against the same kind.
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
  const queue: Drawable[] = []
  scene.traverse((o) => {
    if (drawable(o)) queue.push(o)
  })
  const end = performance.now() + PATIENCE
  let slice = performance.now()
  for (const object of queue) {
    if (!live() || performance.now() > end) break
    const before = gl.info.programs?.length ?? 0
    const previous = gl.getRenderTarget()
    gl.setRenderTarget(target)
    // just this object, without walking its children again
    const single = { traverse: (f: (o: THREE.Object3D) => void) => f(object), traverseVisible: () => {} }
    gl.compile(single as unknown as THREE.Object3D, camera, scene)
    gl.setRenderTarget(previous)
    if ((gl.info.programs?.length ?? 0) > before || performance.now() - slice > 12) {
      await pause()
      slice = performance.now()
    }
  }
  if (live()) await Promise.race([settled(gl, live), new Promise((r) => setTimeout(r, Math.max(0, end - performance.now())))])
  target.dispose()
}

/** Resolves when the driver has finished linking; asking earlier would block. */
async function settled(gl: THREE.WebGLRenderer, live: () => boolean) {
  const programs = (gl.info.programs ?? []) as unknown as { isReady: () => boolean }[]
  while (live() && !programs.every((p) => p.isReady())) await new Promise((r) => setTimeout(r, 20))
}

export function Warmup({ onWarm }: { onWarm: () => void }) {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    let live = true
    const id = setTimeout(() => {
      compileScene(gl, scene, camera, () => live)
        .catch((e) => console.warn('[scene] warm-up skipped', e))
        .then(() => {
          if (live) onWarm()
        })
    })
    return () => {
      live = false
      clearTimeout(id)
    }
  }, [gl, scene, camera, onWarm])
  return null
}
