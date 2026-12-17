import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useExperience } from '../../state/experienceStore'
import { cam, tickDirector } from '../director/director'

/**
 * Cinematic camera: follows the Director's shot targets with critically
 * damped smoothing, then layers on
 *  - pointer / touch parallax (look-around, never disorienting)
 *  - device tilt on phones (when permitted)
 *  - a subtle "handheld" breathing drift
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const reduced = useExperience((s) => s.reducedMotion)
  const pointer = useRef(new THREE.Vector2())
  const smoothPointer = useRef(new THREE.Vector2())
  const lastCut = useRef(cam.cut)
  const v = useMemo(
    () => ({ pos: new THREE.Vector3(cam.px, cam.py, cam.pz), look: new THREE.Vector3(cam.tx, cam.ty, cam.tz), tmp: new THREE.Vector3() }),
    [],
  )

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1)
    }
    const onLeave = () => pointer.current.set(0, 0)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerleave', onLeave)
    // Touch: drag to look; release recentres smoothly.
    window.addEventListener('touchend', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('touchend', onLeave)
    }
  }, [])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1)
    const t = clock.elapsedTime
    tickDirector(dt)
    // A hard cut snaps position, aim and lens; otherwise glide at the shot's own rate.
    const isCut = lastCut.current !== cam.cut
    lastCut.current = cam.cut
    const k = isCut ? 1 : 1 - Math.exp(-dt * cam.rate)

    v.pos.lerp(v.tmp.set(cam.px, cam.py, cam.pz), k)
    v.look.lerp(v.tmp.set(cam.tx, cam.ty, cam.tz), k)

    const pk = 1 - Math.exp(-dt * 2.2)
    smoothPointer.current.lerp(pointer.current, pk)
    const motion = reduced ? 0 : 1
    const px = smoothPointer.current.x * motion
    const py = smoothPointer.current.y * motion
    const drift = cam.drift * motion
    const par = cam.parallax
    const shake = cam.shake * motion * 0.045
    const shX = (Math.sin(t * 41) + Math.sin(t * 67 + 1.3)) * shake
    const shY = (Math.sin(t * 53 + 0.7) + Math.sin(t * 79)) * shake

    camera.position.set(
      v.pos.x + shX + px * 1.4 * par + Math.sin(t * 0.21) * 0.35 * drift,
      v.pos.y + shY - py * 0.5 * par + Math.sin(t * 0.33 + 1.2) * 0.15 * drift,
      v.pos.z + Math.cos(t * 0.17) * 0.25 * drift,
    )
    // Look-around is scaled by subject distance so close-ups and vistas feel alike.
    const reach = par * Math.min(1, v.pos.distanceTo(v.look) / 120)
    camera.lookAt(v.look.x + px * 9 * reach, v.look.y - py * 4 * reach + Math.sin(t * 0.27) * 0.4 * drift * reach, v.look.z)

    // Portrait screens get a wider lens so the scene still breathes.
    const aspect = size.width / size.height
    const fov = aspect < 0.8 ? cam.fov * 1.45 : aspect < 1.2 ? cam.fov * 1.2 : cam.fov
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, fov, k)
      camera.updateProjectionMatrix()
    }
  })

  return null
}
