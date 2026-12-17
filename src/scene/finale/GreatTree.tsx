import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mulberry32 } from '../../lib/noise'
import { faceViewer, softStar } from '../look'
import { buildSpruce, SPRUCE_HEIGHT, spruceRadius } from '../environment/PineForest'
import { BULB_COLORS } from '../train/parts'
import { TREE_HEIGHT, treePlace } from '../world'
import { fin } from './finaleState'

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const

/** Bulbs (aRise 0..1, lit bottom to top) and the shower of sparks when the star ignites (aRise < 0). */
const bulbVertex = /* glsl */ `
  attribute vec3 aColor;
  attribute vec4 aSeed; // rise, random, size, spark speed
  uniform float uTree;
  uniform float uBurst;
  uniform float uTime;
  uniform float uPixel;
  varying vec3 vColor;
  void main() {
    vec3 p = position;
    float on;
    if (aSeed.x < 0.0) {
      float t = max(uBurst, 0.0);
      p = vec3(0.0, ${TREE_HEIGHT.toFixed(1)}, 0.0) + position * (1.0 - exp(-t * 1.5)) * (9.0 + aSeed.w * 13.0);
      p.y -= t * t * 0.9;
      on = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(1.6, 4.2, t + aSeed.y)) * 1.5;
    } else {
      float front = uTree * 1.15 - aSeed.x;
      on = smoothstep(0.0, 0.05, front) * (1.0 + 2.0 * exp(-max(front, 0.0) * 14.0)) * step(0.001, uTree);
      on *= 0.72 + 0.28 * sin(uTime * (1.0 + aSeed.y * 2.0) + aSeed.y * 60.0);
    }
    vColor = aColor * on;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(aSeed.z * uPixel / max(-mv.z, 1.0), 1.5, 90.0);
  }
`
const bulbFragment = /* glsl */ `
  varying vec3 vColor;
  void main() {
    float d = min(length(gl_PointCoord - 0.5) * 2.0, 1.0);
    gl_FragColor = vec4(vColor * (exp(-d * d * 16.0) * 1.7 + exp(-d * d * 3.0) * 0.3) * (1.0 - d), 1.0);
  }
`
const haloVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
const haloFragment = /* glsl */ `
  uniform float uLevel;
  varying vec2 vUv;
  void main() {
    vec2 p = (clamp(vUv, 0.0, 1.0) - 0.5) * 2.0;
    float d = min(length(p), 1.0);
    float rays = exp(-abs(p.x) * 40.0) * exp(-abs(p.y) * 3.0) + exp(-abs(p.y) * 40.0) * exp(-abs(p.x) * 4.0);
    gl_FragColor = vec4(vec3(1.0, 0.76, 0.4) * (exp(-d * 6.0) * 0.9 + rays * 0.6) * (1.0 - d) * uLevel, 1.0);
  }
`

const starShape = softStar(1.7, 0.5)

/** Dark among the pines all evening; the crown of the village once the finale lights it. */
export function GreatTree({ bulbs }: { bulbs: number }) {
  const place = treePlace()
  const star = useRef<THREE.Mesh>(null)
  const halo = useRef<THREE.Mesh>(null)
  const spruce = useMemo(() => {
    const g = buildSpruce(12, 0.45, 4)
    g.computeBoundingBox()
    const k = TREE_HEIGHT / g.boundingBox!.max.y
    g.scale(k * 1.05, k, k * 1.05)
    return g
  }, [])
  const geo = useMemo(() => {
    const r = mulberry32(2026)
    const pos: number[] = []
    const col: number[] = []
    const seed: number[] = []
    const c = new THREE.Color()
    const add = (p: number[], color: string, s: number[]) => {
      pos.push(...p)
      c.set(color)
      col.push(c.r, c.g, c.b)
      seed.push(...s)
    }
    const k = TREE_HEIGHT / SPRUCE_HEIGHT
    const radius = (y: number) => spruceRadius(y / k) * k * 1.05
    for (let i = 0; i < bulbs; i++) {
      // two strings of warm light winding up, scattered coloured bulbs between
      const string = i % 3 !== 0
      const t = string ? i / bulbs : r()
      const a = string ? t * Math.PI * 2 * 9 + (i % 2) * Math.PI : r() * Math.PI * 2
      const y = 3.6 + t * (TREE_HEIGHT - 5)
      const rad = radius(y) * (string ? 1.06 : 1 + r() * 0.1) + 0.15
      add(
        [Math.cos(a) * rad, y, Math.sin(a) * rad],
        string ? BULB_COLORS.gold[i % 3] : BULB_COLORS.festive[Math.floor(r() * 5)],
        [t, r(), string ? 0.95 : 1.5, 0],
      )
    }
    for (let i = 0; i < 240; i++) {
      const v = new THREE.Vector3().randomDirection()
      add(v.toArray(), i % 4 ? '#ffd27a' : '#7ff5ea', [-1, r(), 0.8 + r() * 0.9, r()])
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3))
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 4))
    return g
  }, [bulbs])
  const mat = useMemo(
    () => new THREE.ShaderMaterial({ ...additive, vertexShader: bulbVertex, fragmentShader: bulbFragment, uniforms: { uTree: { value: 0 }, uBurst: { value: 99 }, uTime: { value: 0 }, uPixel: { value: 1 } } }),
    [],
  )
  const haloMat = useMemo(() => new THREE.ShaderMaterial({ ...additive, vertexShader: haloVertex, fragmentShader: haloFragment, uniforms: { uLevel: { value: 0 } } }), [])
  const gold = useMemo(() => new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 0.7, roughness: 0.3, emissive: new THREE.Color('#ffb648'), emissiveIntensity: 0 }), [])

  useFrame(({ clock, camera, gl, size }, dt) => {
    fin.burst += Math.min(dt, 0.05)
    const lit = THREE.MathUtils.smoothstep(fin.tree, 0.86, 1)
    mat.uniforms.uTree.value = fin.tree
    mat.uniforms.uBurst.value = fin.burst
    mat.uniforms.uTime.value = clock.elapsedTime
    mat.uniforms.uPixel.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov) / 2))
    gold.emissiveIntensity = lit * 2
    haloMat.uniforms.uLevel.value = lit * (0.8 + 1.6 * Math.exp(-fin.burst * 1.4))
    if (star.current) faceViewer(star.current, camera, clock.elapsedTime)
    halo.current?.quaternion.copy(camera.quaternion)
  })
  return (
    <group position={place}>
      <mesh geometry={spruce} castShadow>
        <meshStandardMaterial vertexColors roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={star} material={gold} position={[0, TREE_HEIGHT + 0.6, 0]}>
        <primitive object={starShape} attach="geometry" />
      </mesh>
      <mesh ref={halo} material={haloMat} position={[0, TREE_HEIGHT + 0.6, 0]} renderOrder={8}>
        <planeGeometry args={[34, 34]} />
      </mesh>
      <points geometry={geo} material={mat} renderOrder={7} frustumCulled={false} />
    </group>
  )
}
