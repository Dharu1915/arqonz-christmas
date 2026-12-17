import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mulberry32 } from '../../lib/noise'
import { useExperience } from '../../state/experienceStore'
import { groundHeight } from '../world'
import { fin, LINKS, nodeAt } from './finaleState'

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } as const

const pathVertex = /* glsl */ `
  attribute vec3 aRoad; // along 0..1, across -1..1, start delay
  attribute float aLen;
  varying vec3 vRoad;
  varying float vLen;
  void main() { vRoad = aRoad; vLen = aLen; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
const pathFragment = /* glsl */ `
  uniform float uNet;
  uniform float uTime;
  uniform float uLevel;
  varying vec3 vRoad;
  varying float vLen;
  void main() {
    float head = (uNet * 1.5 - vRoad.z) * 2.0; // each path takes its turn to grow
    float drawn = smoothstep(0.0, 0.03, head - vRoad.x);
    float tip = exp(-abs(head - vRoad.x) * 26.0) * step(head, 1.05);
    float x = clamp(abs(vRoad.y), 0.0, 1.0);
    float core = exp(-x * x * 26.0);
    float halo = exp(-x * 3.2) * (1.0 - x);
    float pulse = pow(0.5 + 0.5 * sin(vRoad.x * vLen * 0.22 - uTime * 3.2), 10.0);
    vec3 c = vec3(0.0, 0.78, 0.73) * (core * 0.95 + halo * 0.34) + vec3(0.55, 1.0, 0.95) * core * (pulse * 1.1 + tip * 2.0);
    gl_FragColor = vec4(c * drawn * uLevel, 1.0);
  }
`

const moteVertex = /* glsl */ `
  attribute vec3 aTo;
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uPixel;
  uniform float uLevel;
  varying float vA;
  void main() {
    float t = fract(aSeed.x + uTime * (0.07 + aSeed.y * 0.05));
    float e = t * t * (3.0 - 2.0 * t);
    vec3 p = mix(position, aTo, e);
    float span = distance(position, aTo);
    float lift = sin(t * 3.1416);
    p.y += 2.5 + lift * (span * 0.16 + aSeed.z * 5.0);
    p += vec3(sin(uTime * 0.9 + aSeed.w * 30.0), cos(uTime * 0.7 + aSeed.z * 30.0), sin(uTime * 0.8 + aSeed.y * 30.0)) * (0.7 + lift * 1.6);
    vA = uLevel * smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.9, 1.0, t)) * (0.7 + 0.3 * sin(uTime * 5.0 + aSeed.w * 50.0));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp((0.9 + aSeed.z * 1.3) * uPixel / max(-mv.z, 1.0), 2.0, 60.0);
  }
`
const moteFragment = /* glsl */ `
  varying float vA;
  void main() {
    float d = min(length(gl_PointCoord - 0.5) * 2.0, 1.0);
    gl_FragColor = vec4(vec3(1.0, 0.72, 0.32) * (exp(-d * d * 14.0) * 1.5 + exp(-d * d * 3.0) * 0.3) * (1.0 - d) * vA, 1.0);
  }
`

/** Pathways lie on the snow, bowing gently between the plots they join. */
function pathways() {
  const pos: number[] = []
  const road: number[] = []
  const len: number[] = []
  const index: number[] = []
  const HALF = 2.8
  const N = 44
  LINKS.forEach(([a, b], l) => {
    const A = nodeAt(a)
    const B = nodeAt(b)
    const from = new THREE.Vector2(A.x, A.z)
    const dir = new THREE.Vector2(B.x, B.z).sub(from)
    const span = dir.length()
    dir.divideScalar(span)
    const side = new THREE.Vector2(-dir.y, dir.x)
    const bow = (l % 2 ? 1 : -1) * Math.min(5, span * 0.06)
    const base = pos.length / 3
    for (let i = 0; i <= N; i++) {
      const k = i / N
      const d = A.r + (span - A.r - B.r) * k
      const cx = from.x + dir.x * d + side.x * Math.sin(k * Math.PI) * bow
      const cz = from.y + dir.y * d + side.y * Math.sin(k * Math.PI) * bow
      for (const s of [-1, 1]) {
        const x = cx + side.x * HALF * s
        const z = cz + side.y * HALF * s
        pos.push(x, Math.max(groundHeight(x, z), groundHeight(cx, cz)) + 0.75, z)
        road.push(k, s, (l / LINKS.length) * 0.9)
        len.push(span)
      }
      if (i < N) {
        const q = base + i * 2
        index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2)
      }
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('aRoad', new THREE.Float32BufferAttribute(road, 3))
  g.setAttribute('aLen', new THREE.Float32BufferAttribute(len, 1))
  g.setIndex(index)
  return g
}

function motes(perLink: number) {
  const r = mulberry32(404)
  const from: number[] = []
  const to: number[] = []
  const seed: number[] = []
  for (const [a, b] of LINKS)
    for (let i = 0; i < perLink; i++) {
      const [A, B] = i % 2 ? [nodeAt(a), nodeAt(b)] : [nodeAt(b), nodeAt(a)]
      from.push(A.x, A.y + 3, A.z)
      to.push(B.x, B.y + 3, B.z)
      seed.push(r(), r(), r(), r())
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(from, 3))
  g.setAttribute('aTo', new THREE.Float32BufferAttribute(to, 3))
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 4))
  return g
}

/** The village as one ecosystem: turquoise pathways and golden light travelling between every place. */
export function Connections({ perLink }: { perLink: number }) {
  const root = useRef<THREE.Group>(null)
  const roads = useMemo(() => pathways(), [])
  const dust = useMemo(() => motes(perLink), [perLink])
  const roadMat = useMemo(
    () => new THREE.ShaderMaterial({ ...additive, vertexShader: pathVertex, fragmentShader: pathFragment, uniforms: { uNet: { value: 0 }, uTime: { value: 0 }, uLevel: { value: 0 } } }),
    [],
  )
  const dustMat = useMemo(
    () => new THREE.ShaderMaterial({ ...additive, vertexShader: moteVertex, fragmentShader: moteFragment, uniforms: { uTime: { value: 0 }, uPixel: { value: 1 }, uLevel: { value: 0 } } }),
    [],
  )
  const level = useRef(0)
  useFrame(({ clock, camera, gl, size }, dt) => {
    const { phase, reducedMotion } = useExperience.getState()
    // full strength in the film, a quiet reminder on the map, gone at eye level
    const goal = phase === 'finale' ? 1.5 : phase === 'map' ? 0.5 : 0
    level.current += (goal - level.current) * (1 - Math.exp(-Math.min(dt, 0.05) * 2.5))
    const on = level.current > 0.01 && fin.net > 0.001
    if (root.current) root.current.visible = on
    if (!on) return
    const t = reducedMotion ? 0 : clock.elapsedTime
    roadMat.uniforms.uNet.value = fin.net
    roadMat.uniforms.uTime.value = t
    roadMat.uniforms.uLevel.value = level.current
    dustMat.uniforms.uTime.value = t
    dustMat.uniforms.uLevel.value = level.current * fin.flow
    dustMat.uniforms.uPixel.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov) / 2))
  })
  return (
    <group ref={root} visible={false}>
      <mesh geometry={roads} material={roadMat} renderOrder={4} frustumCulled={false} />
      <points geometry={dust} material={dustMat} renderOrder={9} frustumCulled={false} />
    </group>
  )
}
