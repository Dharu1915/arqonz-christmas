import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mulberry32 } from '../../lib/noise'
import { useExperience } from '../../state/experienceStore'
import { goWish } from '../director/director'
import { DYNAMIC } from '../train/parts'
import { wishPlace } from '../world'
import { FLY, GATHER, HOLD, wishFx } from './wishState'

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const

/* ---------------- the giant Christmas star ---------------- */

const glowVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
const glowFragment = /* glsl */ `
  uniform float uLevel;
  uniform float uPulse;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vec2 p = (clamp(vUv, 0.0, 1.0) - 0.5) * 2.0;
    float d = length(p);
    float halo = exp(-d * 5.0) * 0.8;
    float rays = exp(-abs(p.x) * 46.0) * exp(-abs(p.y) * 2.6) + exp(-abs(p.y) * 46.0) * exp(-abs(p.x) * 3.4);
    float fade = 1.0 - smoothstep(0.55, 1.0, d);
    float breathe = 0.9 + 0.1 * sin(uTime * 1.3);
    gl_FragColor = vec4(vec3(1.0, 0.76, 0.4) * (halo + rays * 0.55) * fade * breathe * (uLevel + uPulse * 1.4), 1.0);
  }
`

function starGeometry() {
  const sh = new THREE.Shape()
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 2
    const r = i % 2 ? 2 : i % 4 === 0 ? 7.5 : 4.2
    sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r)
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: true, bevelThickness: 1.1, bevelSize: 0.7, bevelOffset: -0.7, bevelSegments: 1 })
  g.center()
  return g
}

/* ---------------- words of light ---------------- */

const wordVertex = /* glsl */ `
  attribute vec3 aFrom;
  attribute vec3 aSeed;
  uniform float uT;
  uniform float uPixel;
  uniform vec3 uStar;
  varying float vA;
  float ease(float k) { k = clamp(k, 0.0, 1.0); return k * k * (3.0 - 2.0 * k); }
  void main() {
    // rise from the writing panel and gather into the words
    float g = ease((uT - aSeed.x * 0.5) / ${(GATHER - 0.5).toFixed(2)});
    vec3 p = mix(aFrom, position, g);
    p += (aSeed - 0.5) * 0.5 * sin(uT * 2.0 + aSeed.y * 6.28) * (1.0 - g * 0.85);
    // then stream to the star along a swirling arc
    float f = ease((uT - ${(GATHER + HOLD).toFixed(2)} - aSeed.z * 1.1) / ${(FLY - 1.1).toFixed(2)});
    vec3 q = mix(p, uStar, f);
    float swirl = sin(f * 3.1416);
    q += vec3(sin(f * 7.0 + aSeed.x * 6.28), cos(f * 6.0 + aSeed.y * 6.28), 0.0) * swirl * 6.0;
    vA = smoothstep(0.0, 0.5, uT - aSeed.x * 0.5) * (1.0 - smoothstep(0.92, 1.0, f));
    vA *= 0.75 + 0.25 * sin(uT * 9.0 + aSeed.y * 40.0);
    vec4 mv = modelViewMatrix * vec4(q, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = max((0.28 + aSeed.z * 0.22 + swirl * 0.9) * uPixel / max(-mv.z, 1.0), 1.6);
  }
`
const dotFragment = /* glsl */ `
  varying float vA;
  void main() {
    float d = min(length(gl_PointCoord - 0.5) * 2.0, 1.0);
    float a = exp(-d * d * 5.0) * (1.0 - d);
    gl_FragColor = vec4(vec3(1.0, 0.68, 0.28) * a * vA * 1.05, 1.0);
  }
`

/* ---------------- one star per wish ---------------- */

const skyVertex = /* glsl */ `
  attribute vec2 aSeed;
  uniform float uTime;
  uniform float uPixel;
  uniform float uLevel;
  uniform float uBorn;
  uniform float uNewest;
  uniform vec3 uStar;
  varying float vA;
  void main() {
    // the newest wish travels out from the Christmas star to its own place
    float isNew = step(uNewest - 0.5, aSeed.y);
    float k = mix(1.0, clamp(uBorn / 2.2, 0.0, 1.0), isNew);
    k = k * k * (3.0 - 2.0 * k);
    vec4 mv = modelViewMatrix * vec4(mix(uStar, position, k), 1.0);
    gl_Position = projectionMatrix * mv;
    float flare = isNew * exp(-max(uBorn - 2.0, 0.0) * 0.8);
    vA = uLevel * (0.75 + 0.25 * sin(uTime * 1.7 + aSeed.x * 40.0)) * (1.0 + flare);
    gl_PointSize = (8.0 + aSeed.x * 4.0 + flare * 6.0) * uPixel / max(-mv.z, 1.0);
  }
`
const skyFragment = /* glsl */ `
  varying float vA;
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * 2.0;
    float d = min(length(p), 1.0);
    float core = exp(-d * d * 30.0) * 1.6;
    float cross = exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 4.0) + exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 4.0);
    gl_FragColor = vec4(vec3(1.0, 0.84, 0.56) * (core + cross * 0.6 + exp(-d * 6.0) * 0.2) * (1.0 - d) * vA, 1.0);
  }
`

/** A repeatable spot in the sky for the nth wish, clear of the star and the panel. */
function wishSpot(n: number) {
  const r = mulberry32(n * 97 + 11)
  r()
  const { eye, star } = wishPlace()
  const dir = star.clone().sub(eye)
  const yaw = (n % 2 ? 1 : -1) * (0.13 + r() * 0.26)
  dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
  dir.y *= 0.75 + r() * 0.6
  return eye.clone().add(dir)
}

/** The Christmas star, the visitor's wishes around it, and the wish now in flight. */
export function WishSky() {
  const phase = useExperience((s) => s.phase)
  const wishes = useExperience((s) => s.wishes)
  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Mesh>(null)
  const glow = useRef<THREE.Mesh>(null)
  const words = useRef<THREE.Points>(null)
  const live = useRef({ level: 0, pulse: 0, version: 0, born: 99 })
  const { eye, star } = wishPlace()
  const onMap = phase === 'map'

  const geo = useMemo(() => starGeometry(), [])
  const gold = useMemo(() => new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 0.75, roughness: 0.28, emissive: new THREE.Color('#ffb648'), emissiveIntensity: 0.6, flatShading: true, fog: false }), [])
  const glowMat = useMemo(() => new THREE.ShaderMaterial({ ...additive, vertexShader: glowVertex, fragmentShader: glowFragment, uniforms: { uLevel: { value: 0 }, uPulse: { value: 0 }, uTime: { value: 0 } } }), [])
  const wordMat = useMemo(() => new THREE.ShaderMaterial({ ...additive, depthTest: false, vertexShader: wordVertex, fragmentShader: dotFragment, uniforms: { uT: { value: 0 }, uPixel: { value: 1 }, uStar: { value: star } } }), [])
  const skyMat = useMemo(
    () => new THREE.ShaderMaterial({ ...additive, vertexShader: skyVertex, fragmentShader: skyFragment, uniforms: { uTime: { value: 0 }, uPixel: { value: 1 }, uLevel: { value: 0 }, uBorn: { value: 99 }, uNewest: { value: 0 }, uStar: { value: star } } }),
    [],
  )
  const wordGeo = useMemo(() => new THREE.BufferGeometry(), [])

  const skyGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const p: number[] = []
    const s: number[] = []
    wishes.forEach((_, i) => {
      p.push(...wishSpot(i).toArray())
      s.push(mulberry32(i + 5)(), i)
    })
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(s, 2))
    return g
  }, [wishes])
  useEffect(() => () => skyGeo.dispose(), [skyGeo])

  const known = useRef(wishes)
  useEffect(() => {
    if (known.current !== wishes) live.current.born = useExperience.getState().reducedMotion ? 99 : 0
    known.current = wishes
  }, [wishes])

  useFrame(({ clock, camera, gl, size }, delta) => {
    const dt = Math.min(delta, 0.05)
    const l = live.current
    const s = useExperience.getState()
    const goal = s.phase === 'wish' ? 1 : s.phase === 'map' ? 0.55 : 0
    l.level += (goal - l.level) * (1 - Math.exp(-dt * 2))
    l.pulse *= Math.exp(-dt * 1.1)
    l.born += dt
    if (root.current) root.current.visible = l.level > 0.01
    const pixel = (size.height * gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov) / 2))

    if (body.current) {
      body.current.rotation.y = Math.sin(clock.elapsedTime * 0.35) * 0.5
      body.current.scale.setScalar(Math.max(0.001, l.level * 1.7 * (1 + l.pulse * 0.16)))
    }
    gold.emissiveIntensity = 0.55 + l.pulse * 0.9
    glow.current?.quaternion.copy(camera.quaternion)
    glowMat.uniforms.uLevel.value = l.level * 0.75
    glowMat.uniforms.uPulse.value = l.pulse
    glowMat.uniforms.uTime.value = clock.elapsedTime
    Object.assign(skyMat.uniforms.uTime, { value: clock.elapsedTime })
    skyMat.uniforms.uPixel.value = pixel * 0.5
    skyMat.uniforms.uLevel.value = l.level
    skyMat.uniforms.uBorn.value = l.born
    skyMat.uniforms.uNewest.value = s.wishes.length - 1

    if (!words.current) return
    if (l.version !== wishFx.version) {
      l.version = wishFx.version
      place(wordGeo, camera as THREE.PerspectiveCamera, size.width / size.height)
    }
    const on = wishFx.t >= 0 && s.phase === 'wish'
    words.current.visible = on
    if (!on) {
      wishFx.t = -1
      return
    }
    const before = wishFx.t
    wishFx.t += dt
    const arrive = GATHER + HOLD + FLY * 0.62
    if (before < arrive && wishFx.t >= arrive) l.pulse = 1
    if (wishFx.t > GATHER + HOLD + FLY + 0.3) wishFx.t = -1
    wordMat.uniforms.uT.value = wishFx.t
    wordMat.uniforms.uPixel.value = pixel
  })

  const click = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return
    e.stopPropagation()
    goWish()
  }
  return (
    <group ref={root} userData={DYNAMIC}>
      <group position={star}>
        {/* turned to face the wishing place */}
        <group ref={(g) => g?.lookAt(eye)}>
          <mesh ref={body} geometry={geo} material={gold} />
        </group>
        <mesh ref={glow} material={glowMat} renderOrder={5}>
          <planeGeometry args={[90, 90]} />
        </mesh>
        {onMap && (
          <mesh onClick={click}>
            <sphereGeometry args={[12, 12, 8]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} />
          </mesh>
        )}
      </group>
      <points geometry={skyGeo} material={skyMat} renderOrder={6} frustumCulled={false} />
      <points ref={words} geometry={wordGeo} material={wordMat} renderOrder={12} frustumCulled={false} visible={false} />
    </group>
  )
}

/** Lay the sampled words on a plane in front of the camera, between the panel and the star. */
function place(geo: THREE.BufferGeometry, camera: THREE.PerspectiveCamera, aspect: number) {
  const pts = wishFx.points
  const n = pts.length / 2
  const dist = 42
  const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * dist
  let tall = 0
  for (let i = 0; i < n; i++) tall = Math.max(tall, Math.abs(pts[i * 2 + 1]))
  const width = Math.min(halfH * aspect * 1.55, halfH * 1.9, (halfH * 0.3) / Math.max(tall, 0.01))
  const r = mulberry32(77)
  const pos = new Float32Array(n * 3)
  const from = new Float32Array(n * 3)
  const seed = new Float32Array(n * 3)
  const v = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    v.set(pts[i * 2] * width, pts[i * 2 + 1] * width - halfH * 0.2, -dist)
    camera.localToWorld(v).toArray(pos, i * 3)
    v.set((r() - 0.5) * halfH * Math.min(aspect, 1.1), -halfH * (0.55 + r() * 0.35), -dist + (r() - 0.5) * 4)
    camera.localToWorld(v).toArray(from, i * 3)
    seed.set([r(), r(), r()], i * 3)
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aFrom', new THREE.BufferAttribute(from, 3))
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3))
}
