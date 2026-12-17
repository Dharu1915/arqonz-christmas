import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { trainAudio } from '../../lib/audio'
import { mulberry32 } from '../../lib/noise'
import { stage } from '../director/director'
import { LOCO, locoAnchors } from './Locomotive'
import { train } from './trainState'

/**
 * Chimney smoke & cylinder steam as world-space particles: puffs are born at
 * the chimney and left behind as the train moves, so the plume trails
 * realistically. Exhaust beats are synced to the driving wheels (4 per
 * revolution) and also trigger the chuff sound.
 */
const vertex = /* glsl */ `
  attribute vec4 aState; // age01, size, seed, kind (0 smoke, 1 steam)
  uniform float uPixelRatio;
  varying float vAge;
  varying float vSeed;
  varying float vKind;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    vAge = aState.x;
    vSeed = aState.z;
    vKind = aState.w;
    // true world-size sprites: uPixelRatio carries viewportHeight / (2·tan(fov/2))
    gl_PointSize = aState.y * uPixelRatio / max(-mv.z, 0.5);
  }
`
const fragment = /* glsl */ `
  uniform float uLight;
  varying float vAge;
  varying float vSeed;
  varying float vKind;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  void main() {
    if (vAge <= 0.0 || vAge >= 1.0) discard;
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p) * 2.0;
    // billowy edge: noise-eroded disc that loosens as it ages
    float n = noise(p * 5.0 + vSeed * 17.0) * 0.6 + noise(p * 11.0 - vSeed * 9.0) * 0.4;
    float shape = smoothstep(1.0, 0.25 + 0.3 * vAge, d + (n - 0.5) * (0.55 + vAge * 0.5));
    float fade = smoothstep(0.0, 0.08, vAge) * (1.0 - smoothstep(0.45, 1.0, vAge));
    // lit from above by the moon, warm underside from the firebox/headlamp
    vec3 top = vec3(0.72, 0.80, 0.83);
    vec3 under = vec3(0.55, 0.42, 0.33);
    vec3 col = mix(under, top, clamp(0.5 - p.y * 1.4, 0.0, 1.0));
    col = mix(col, vec3(0.92, 0.95, 0.97), vKind * 0.6); // steam is whiter
    float alpha = shape * fade * mix(0.55, 0.38, vKind) * uLight;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`

interface Particle {
  pos: THREE.Vector3
  vel: THREE.Vector3
  age: number
  life: number
  size0: number
  size1: number
  seed: number
  kind: number
}

export function SteamSmoke({ max = 200 }: { max?: number }) {
  const rand = useMemo(() => mulberry32(77), [])
  const particles = useMemo<Particle[]>(
    () =>
      Array.from({ length: max }, () => ({
        pos: new THREE.Vector3(0, -999, 0),
        vel: new THREE.Vector3(),
        age: 1,
        life: 1,
        size0: 1,
        size1: 4,
        seed: 0,
        kind: 0,
      })),
    [max],
  )
  const cursor = useRef(0)
  const beat = useRef(0)
  const idleTimer = useRef(0)
  const lastOrigin = useRef(new THREE.Vector3(0, -999, 0))

  const { geo, mat } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('aState', new THREE.BufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage))
    const m = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uPixelRatio: { value: 1 }, uLight: { value: 1 } },
    })
    return { geo: g, mat: m }
  }, [max])

  const emit = (origin: THREE.Vector3, kind: number, strength: number) => {
    const p = particles[cursor.current]
    cursor.current = (cursor.current + 1) % max
    p.pos.copy(origin)
    p.pos.x += (rand() - 0.5) * 0.2
    p.pos.z += (rand() - 0.5) * 0.2
    if (kind === 0) {
      p.vel.set((rand() - 0.5) * 0.8, 2.6 + strength * 3.2 + rand() * 1.2, (rand() - 0.5) * 0.8)
      p.life = 3.2 + rand() * 2.2
      p.size0 = 0.7 + rand() * 0.3
      p.size1 = 4.5 + rand() * 3 + strength * 2
    } else {
      p.vel.set((rand() - 0.5) * 2.5, 0.4 + rand() * 0.6, (rand() - 0.5) * 2.5)
      p.life = 1.2 + rand() * 0.8
      p.size0 = 0.5
      p.size1 = 2.2 + rand()
    }
    p.age = 0
    p.seed = rand()
    p.kind = kind
  }

  useFrame(({ gl, clock, camera, size }, delta) => {
    const dt = Math.min(delta, 0.05)
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 45
    mat.uniforms.uPixelRatio.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2))
    mat.uniforms.uLight.value = 0.35 + 0.65 * stage.exposure
    if (!locoAnchors.ready) return

    // First frame, skip or replay: the chimney jumped. Clear stale smoke instead
    // of leaving a cloud hanging where the engine used to be.
    if (lastOrigin.current.distanceTo(locoAnchors.chimney) > 12) {
      lastOrigin.current.copy(locoAnchors.chimney)
      for (const p of particles) p.age = 1
    }
    lastOrigin.current.copy(locoAnchors.chimney)

    const speed = Math.abs(train.speed)
    const effort = THREE.MathUtils.clamp(speed / 20, 0, 1)
    // exhaust beats: four per driving-wheel revolution
    const beatLen = (Math.PI * 2 * LOCO.driverR) / 4
    const b = Math.floor(train.distance / beatLen)
    if (b !== beat.current && speed > 0.3) {
      beat.current = b
      const n = 2 + Math.round(effort * 2)
      for (let i = 0; i < n; i++) emit(locoAnchors.chimney, 0, effort)
      if (speed < 9) {
        emit(locoAnchors.cylinderL, 1, effort)
        emit(locoAnchors.cylinderR, 1, effort)
      }
      trainAudio.chuff(effort, speed)
    }
    // idling: a lazy wisp from the chimney
    idleTimer.current -= dt
    if (speed <= 0.3 && idleTimer.current <= 0) {
      emit(locoAnchors.chimney, 0, 0)
      idleTimer.current = 0.45 + Math.sin(clock.elapsedTime) * 0.1
    }

    const pos = geo.attributes.position as THREE.BufferAttribute
    const st = geo.attributes.aState as THREE.BufferAttribute
    const wind = 0.6
    for (let i = 0; i < max; i++) {
      const p = particles[i]
      if (p.age < 1) {
        p.age += dt / p.life
        p.vel.multiplyScalar(1 - dt * 0.9) // air drag
        p.vel.y += dt * (p.kind === 0 ? 0.25 : 0.1) // warm buoyancy
        p.pos.addScaledVector(p.vel, dt)
        p.pos.x += wind * dt
      }
      pos.setXYZ(i, p.pos.x, p.pos.y, p.pos.z)
      const size = THREE.MathUtils.lerp(p.size0, p.size1, 1 - Math.pow(1 - Math.min(p.age, 1), 2))
      st.setXYZW(i, p.age, size, p.seed, p.kind)
    }
    pos.needsUpdate = true
    st.needsUpdate = true
  })

  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={6} />
}
