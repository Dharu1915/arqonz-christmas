import { Environment, Lightformer } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { QualityProfile } from '../../lib/quality'
import { stage } from '../director/director'
import { getLanterns } from './Railway'
import { MOON_DIR } from '../world'

/**
 * Moonlight key (cool, shadow-casting), teal sky fill, a procedurally built
 * environment map for metal reflections (no external HDR files), and a
 * small pool of real warm point lights that follow the camera to the
 * nearest lanterns.
 */
export function Lighting({ quality }: { quality: QualityProfile }) {
  const moon = useRef<THREE.DirectionalLight>(null)
  const fill = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const lanterns = useMemo(() => getLanterns(), [])
  const pointRefs = useRef<(THREE.PointLight | null)[]>([])
  const moonTarget = useMemo(() => new THREE.Object3D(), [])
  const tmp = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ camera, scene }) => {
    const e = stage.exposure
    // Reflections fade in with the scene (start from a true black screen).
    scene.environmentIntensity = 0.55 * e
    if (moon.current) {
      // Shadow frustum follows the camera's look area so near trees always shadow.
      camera.getWorldDirection(tmp)
      const focus = camera.position.clone().addScaledVector(tmp.setY(0).normalize(), 38)
      moonTarget.position.copy(focus)
      moon.current.position.copy(focus).addScaledVector(MOON_DIR, 160)
      moon.current.intensity = 2.1 * e
    }
    if (hemi.current) hemi.current.intensity = 0.85 * e
    // Soft cool fill from behind the camera so snow on the near side of trees reads.
    if (fill.current) fill.current.intensity = 0.55 * e

    // Assign real lights to the lanterns closest to the camera.
    const sorted = lanterns
      .map((l) => ({ l, d: l.position.distanceToSquared(camera.position) }))
      .sort((a, b) => a.d - b.d)
    pointRefs.current.forEach((pl, i) => {
      if (!pl) return
      const entry = sorted[i]
      if (!entry) return
      pl.position.copy(entry.l.position)
      const lit = THREE.MathUtils.smoothstep(stage.track, entry.l.u * 1.05, entry.l.u * 1.05 + 0.06)
      pl.intensity = 26 * lit
    })
  })

  return (
    <>
      <hemisphereLight ref={hemi} args={['#3d8f97', '#0a1a1c', 0]} />
      <primitive object={moonTarget} />
      <directionalLight ref={fill} color="#8fc4cf" position={[40, 60, 160]} intensity={0} />
      <directionalLight
        ref={moon}
        color="#b7dbe6"
        target={moonTarget}
        castShadow={quality.shadows}
        shadow-mapSize={[quality.shadowMapSize, quality.shadowMapSize]}
        shadow-camera-left={-70}
        shadow-camera-right={70}
        shadow-camera-top={70}
        shadow-camera-bottom={-70}
        shadow-camera-near={10}
        shadow-camera-far={400}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      {Array.from({ length: quality.pointLights }).map((_, i) => (
        <pointLight
          key={i}
          ref={(r) => {
            pointRefs.current[i] = r
          }}
          color="#ffb466"
          distance={22}
          decay={1.8}
          intensity={0}
        />
      ))}
      {/* Procedural env map: dark teal night dome with a moon panel and warm lantern strips. */}
      <Environment resolution={64} frames={1}>
        <color attach="background" args={['#04161a']} />
        <Lightformer form="circle" intensity={6} color="#d6f0f5" position={[-40, 40, -80]} scale={14} />
        <Lightformer form="rect" intensity={1.2} color="#0f6a6c" position={[0, 6, -100]} scale={[300, 20, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#ffb466" position={[6, 2, 0]} rotation-y={-Math.PI / 2} scale={[2, 6, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#ffb466" position={[-6, 2, 0]} rotation-y={Math.PI / 2} scale={[2, 6, 1]} />
      </Environment>
    </>
  )
}
