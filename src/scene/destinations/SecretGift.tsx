import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mulberry32 } from '../../lib/noise'
import type { DestinationId } from '../../data/destinations'
import { useExperience } from '../../state/experienceStore'
import { openGift } from '../director/director'
import { GIFT_PAPERS } from '../train/materials'
import { DYNAMIC } from '../train/parts'
import { B, DM, MAT } from './kit'
import { show } from './showcase'

const burstVertex = /* glsl */ `
  attribute vec3 aDir;
  uniform float uT;
  uniform float uPixel;
  varying float vA;
  void main() {
    float t = max(uT, 0.0);
    vec3 p = aDir * (1.0 - exp(-t * 2.2)) * 2.3;
    p.y += t * 1.1 * aDir.y - t * t * 0.55;
    vA = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(1.2, 2.4, t + length(aDir) * 0.3));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = max((0.1 + fract(aDir.x * 37.0) * 0.12) * uPixel / max(-mv.z, 1.0), 1.5);
  }
`
const burstFragment = /* glsl */ `
  varying float vA;
  void main() {
    float d = min(length(gl_PointCoord - 0.5) * 2.0, 1.0);
    gl_FragColor = vec4(vec3(1.0, 0.78, 0.4) * exp(-d * d * 4.0) * (1.0 - d) * vA * 1.8, 1.0);
  }
`

/** Santa's extra gift at every stop: hops to be noticed, opens on click, keeps its ornament. */
export function SecretGift({ id, number, city }: { id: DestinationId; number: number; city: boolean }) {
  const opened = useExperience((s) => s.gifts.includes(id))
  const box = useRef<THREE.Group>(null)
  const lid = useRef<THREE.Group>(null)
  const ornament = useRef<THREE.Group>(null)
  const burst = useRef<THREE.Points>(null)
  // Already-open gifts start in their final state instead of replaying.
  const t = useRef(opened ? 99 : 0)
  const geo = useMemo(() => {
    const r = mulberry32(number + 60)
    const d = new Float32Array(220 * 3)
    for (let i = 0; i < 220; i++) {
      const a = r() * 6.283
      const up = 0.35 + r() * 1.1
      const out = 0.25 + r() * 0.75
      d.set([Math.cos(a) * out, up, Math.sin(a) * out], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(220 * 3), 3))
    g.setAttribute('aDir', new THREE.BufferAttribute(d, 3))
    return g
  }, [])
  const mat = useMemo(
    () => new THREE.ShaderMaterial({ vertexShader: burstVertex, fragmentShader: burstFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 99 }, uPixel: { value: 1 } } }),
    [],
  )
  useFrame(({ clock, camera, gl, size }, delta) => {
    const still = useExperience.getState().reducedMotion
    if (opened) t.current += still ? 99 : Math.min(delta, 0.05)
    const k = THREE.MathUtils.smoothstep(t.current, 0, 0.7)
    if (box.current) {
      // a little hop every few seconds until it is opened
      const c = (clock.elapsedTime + number) % 3.2
      const hop = opened || still || show.t < 1 || c > 0.9 ? 0 : Math.abs(Math.sin((c / 0.9) * Math.PI * 2)) * (1 - c) * 0.4
      box.current.position.y = hop
      box.current.rotation.z = hop * 0.25 * Math.sin(clock.elapsedTime * 9)
    }
    if (lid.current) {
      lid.current.position.set(-k * 0.62, 0.78 + Math.sin(k * Math.PI) * 0.8 - k * 0.5, 0)
      lid.current.rotation.z = k * 1.2
    }
    if (ornament.current) {
      ornament.current.visible = k > 0.02
      ornament.current.position.y = 0.6 + k * 1.15 + Math.sin(clock.elapsedTime * 1.4) * 0.06
      ornament.current.rotation.y = clock.elapsedTime * 0.9
      ornament.current.scale.setScalar(Math.max(0.01, k))
    }
    mat.uniforms.uT.value = opened ? t.current : -1
    mat.uniforms.uPixel.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov) / 2))
    if (burst.current) burst.current.visible = opened && t.current < 3
  })
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    openGift()
  }
  return (
    <group position={city ? [0.4, 0.36, 8.6] : [-1.85, 0, 8]} rotation={[0, 0.35, 0]} scale={city ? 1.9 : 1.05} userData={DYNAMIC}>
      <group ref={box}>
        <B m={GIFT_PAPERS[(number + 1) % GIFT_PAPERS.length]} s={[0.9, 0.72, 0.9]} p={[0, 0.36, 0]} cast />
        <B m={MAT.ribbonGold} s={[0.15, 0.73, 0.92]} p={[0, 0.36, 0]} />
        <B m={MAT.ribbonGold} s={[0.92, 0.73, 0.15]} p={[0, 0.36, 0]} />
        <B m={DM.gold} s={[0.76, 0.02, 0.76]} p={[0, 0.725, 0]} />
        <group ref={lid}>
          <B m={GIFT_PAPERS[(number + 1) % GIFT_PAPERS.length]} s={[1, 0.16, 1]} />
          <B m={MAT.ribbonGold} s={[0.17, 0.18, 1.02]} />
          <B m={MAT.ribbonGold} s={[1.02, 0.18, 0.17]} />
          {[1, -1].map((sd) => (
            <mesh key={sd} material={MAT.ribbonGold} position={[sd * 0.16, 0.2, 0]} rotation={[0, 0, sd * 0.6]} scale={[1, 0.6, 0.6]}>
              <torusGeometry args={[0.15, 0.045, 8, 18]} />
            </mesh>
          ))}
        </group>
        <group ref={ornament} visible={false}>
          <mesh material={DM.gold}>
            <octahedronGeometry args={[0.3, 0]} />
          </mesh>
          <mesh material={MAT.brass} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.42, 0.025, 8, 32]} />
          </mesh>
        </group>
        <points ref={burst} geometry={geo} material={mat} position={[0, 0.75, 0]} frustumCulled={false} visible={false} />
      </group>
      {!opened && (
        <mesh position={[0, 0.6, 0]} onClick={click} onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
          <boxGeometry args={[1.6, 1.8, 1.6]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}
