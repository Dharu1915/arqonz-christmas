import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mulberry32 } from '../../lib/noise'
import { stage } from '../director/director'
import { RAIL_GAUGE, TRACK_Y, trackCurve, trackLength } from '../world'

const UP = new THREE.Vector3(0, 1, 0)

/** Frame (position, tangent, side vector) at arc-length fraction u. */
function frameAt(u: number) {
  const p = trackCurve.getPointAt(u)
  const t = trackCurve.getTangentAt(u)
  const side = new THREE.Vector3().crossVectors(t, UP).normalize()
  return { p, t, side }
}

/**
 * Sweep a flat-bottom rail profile (foot, web, head) along the line using a
 * stable side/up frame — the track is planar, so no Frenet twisting.
 */
const RAIL_PROFILE: [number, number][] = [
  [-0.075, 0], [0.075, 0], [0.075, 0.018], [0.022, 0.035], [0.022, 0.115],
  [0.038, 0.125], [0.038, 0.16], [-0.038, 0.16], [-0.038, 0.125], [-0.022, 0.115],
  [-0.022, 0.035], [-0.075, 0.018],
]
function sweepRail(offset: number, samples: number) {
  const prof = RAIL_PROFILE
  const n = prof.length
  const pos: number[] = []
  const idx: number[] = []
  const baseY = TRACK_Y + 0.07
  for (let i = 0; i <= samples; i++) {
    const { p, side } = frameAt(i / samples)
    for (const [lx, ly] of prof) {
      pos.push(p.x + side.x * (offset + lx), baseY + ly, p.z + side.z * (offset + lx))
    }
  }
  for (let i = 0; i < samples; i++) {
    for (let k = 0; k < n; k++) {
      const a = i * n + k
      const b = i * n + ((k + 1) % n)
      const c = a + n
      const d = b + n
      idx.push(a, c, b, b, c, d)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

export const LANTERN_SPACING = 16

export interface LanternInfo {
  position: THREE.Vector3
  u: number
}

export function getLanterns(): LanternInfo[] {
  const out: LanternInfo[] = []
  const n = Math.floor(trackLength / LANTERN_SPACING)
  for (let i = 1; i < n; i++) {
    const u = (i * LANTERN_SPACING) / trackLength
    const { p, side } = frameAt(u)
    const s = i % 2 === 0 ? 1 : -1
    out.push({ position: p.clone().addScaledVector(side, s * 2.6).setY(TRACK_Y + 2.35), u })
  }
  return out
}

const glowVertex = /* glsl */ `
  attribute float aU;
  uniform float uReveal;
  uniform float uPixelRatio;
  uniform float uTime;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    // lanterns ignite front-to-back as the reveal sweeps down the line
    float lit = smoothstep(aU * 1.05, aU * 1.05 + 0.06, uReveal);
    float flicker = 0.92 + 0.08 * sin(uTime * 9.0 + aU * 300.0) * sin(uTime * 3.7 + aU * 71.0);
    vAlpha = lit * flicker;
    gl_PointSize = 620.0 * uPixelRatio / max(-mv.z, 1.0);
  }
`
const glowFragment = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float core = exp(-d * d * 40.0) * 2.6;
    float halo = exp(-d * d * 5.0) * 0.5 + exp(-d * 3.0) * 0.12;
    vec3 col = vec3(1.0, 0.70, 0.36) * (core + halo);
    gl_FragColor = vec4(col * vAlpha, 1.0);
  }
`

const poolVertex = /* glsl */ `
  attribute float aU;
  uniform float uReveal;
  varying float vLit;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vLit = smoothstep(aU * 1.05, aU * 1.05 + 0.06, uReveal);
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
  }
`
const poolFragment = /* glsl */ `
  varying float vLit;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float a = pow(max(0.0, 1.0 - d), 2.2);
    gl_FragColor = vec4(vec3(1.0, 0.62, 0.30) * a * vLit * 0.42, 1.0);
  }
`

/**
 * The railway: steel rails, timber sleepers with snow caps, a ballast bed,
 * and Victorian lantern posts that light up in sequence.
 */
export function Railway() {
  const sleeperRef = useRef<THREE.InstancedMesh>(null)
  const capRef = useRef<THREE.InstancedMesh>(null)
  const postRef = useRef<THREE.InstancedMesh>(null)
  const lampRef = useRef<THREE.InstancedMesh>(null)
  const poolRef = useRef<THREE.InstancedMesh>(null)

  const rails = useMemo(() => [-1, 1].map((sgn) => sweepRail((sgn * RAIL_GAUGE) / 2, 1100)), [])

  // Ballast/track-bed ribbon.
  const bed = useMemo(() => {
    const samples = 700
    const width = 3.6
    const pos: number[] = []
    const uv: number[] = []
    const idx: number[] = []
    for (let i = 0; i <= samples; i++) {
      const u = i / samples
      const { p, side } = frameAt(u)
      for (const s of [-1, -0.62, 0.62, 1]) {
        const q = p.clone().addScaledVector(side, (s * width) / 2)
        const y = Math.abs(s) === 1 ? TRACK_Y - 0.32 : TRACK_Y - 0.02
        pos.push(q.x, y, q.z)
        uv.push((s + 1) / 2, u * trackLength * 0.5)
      }
    }
    for (let i = 0; i < samples; i++) {
      for (let k = 0; k < 3; k++) {
        const a = i * 4 + k
        const b = a + 1
        const c = a + 4
        const d = c + 1
        idx.push(a, b, c, b, d, c)
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return geo
  }, [])

  const sleepers = useMemo(() => {
    const spacing = 0.72
    const n = Math.floor(trackLength / spacing)
    const rand = mulberry32(3)
    const list: { m: THREE.Matrix4; snow: boolean; cap: THREE.Matrix4 }[] = []
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    for (let i = 0; i < n; i++) {
      const u = (i * spacing) / trackLength
      const { p, t } = frameAt(u)
      const yaw = Math.atan2(t.x, t.z)
      e.set(0, yaw + (rand() - 0.5) * 0.04, 0)
      q.setFromEuler(e)
      const pos = new THREE.Vector3(p.x, TRACK_Y - 0.02, p.z)
      const m = new THREE.Matrix4().compose(pos, q, new THREE.Vector3(1, 1, 1))
      const capPos = pos.clone().setY(TRACK_Y + 0.07)
      const capScale = new THREE.Vector3(0.6 + rand() * 0.5, 1, 0.9 + rand() * 0.2)
      const cap = new THREE.Matrix4().compose(capPos.add(new THREE.Vector3((rand() - 0.5) * 0.4, 0, 0)), q, capScale)
      list.push({ m, snow: rand() > 0.45, cap })
    }
    return list
  }, [])

  const lanterns = useMemo(() => getLanterns(), [])

  const glow = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(lanterns.flatMap((l) => l.position.toArray()), 3))
    geo.setAttribute('aU', new THREE.Float32BufferAttribute(lanterns.map((l) => l.u), 1))
    const mat = new THREE.ShaderMaterial({
      vertexShader: glowVertex,
      fragmentShader: glowFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uReveal: { value: 0 }, uPixelRatio: { value: 1 }, uTime: { value: 0 } },
    })
    return { geo, mat }
  }, [lanterns])

  const poolMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: poolVertex,
        fragmentShader: poolFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uReveal: { value: 0 } },
        polygonOffset: true,
        polygonOffsetFactor: -4,
      }),
    [],
  )
  const poolGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1)
    g.rotateX(-Math.PI / 2)
    g.setAttribute('aU', new THREE.InstancedBufferAttribute(new Float32Array(lanterns.map((l) => l.u)), 1))
    return g
  }, [lanterns])

  const lampGeo = useMemo(() => new THREE.CylinderGeometry(0.11, 0.13, 0.34, 8), [])
  const capGeo = useMemo(() => {
    // Victorian lantern housing: pyramid roof + finial + base ring.
    const roof = new THREE.ConeGeometry(0.24, 0.2, 4).toNonIndexed()
    roof.rotateY(Math.PI / 4)
    roof.translate(0, 0.27, 0)
    const fin = new THREE.SphereGeometry(0.035, 6, 4).toNonIndexed()
    fin.translate(0, 0.4, 0)
    const base = new THREE.CylinderGeometry(0.17, 0.12, 0.08, 8).toNonIndexed()
    base.translate(0, -0.21, 0)
    const g = mergeGeometries([roof, fin, base])!
    g.computeVertexNormals()
    return g
  }, [])
  const capRef2 = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    const sl = sleeperRef.current
    const cap = capRef.current
    if (sl && cap) {
      let c = 0
      sleepers.forEach((s, i) => {
        sl.setMatrixAt(i, s.m)
        if (s.snow) cap.setMatrixAt(c++, s.cap)
      })
      sl.instanceMatrix.needsUpdate = true
      cap.count = c
      cap.instanceMatrix.needsUpdate = true
      sl.computeBoundingSphere()
      cap.computeBoundingSphere()
    }
    const post = postRef.current
    const lamp = lampRef.current
    const pool = poolRef.current
    if (post && lamp && pool) {
      const m = new THREE.Matrix4()
      lanterns.forEach((l, i) => {
        const base = l.position.clone()
        m.makeTranslation(base.x, TRACK_Y + 1.0, base.z)
        post.setMatrixAt(i, m)
        m.makeTranslation(base.x, base.y, base.z)
        lamp.setMatrixAt(i, m)
        capRef2.current?.setMatrixAt(i, m)
        const ground = new THREE.Matrix4().compose(
          new THREE.Vector3(base.x, TRACK_Y + 0.02, base.z),
          new THREE.Quaternion(),
          new THREE.Vector3(10, 1, 10),
        )
        pool.setMatrixAt(i, ground)
      })
      post.instanceMatrix.needsUpdate = true
      lamp.instanceMatrix.needsUpdate = true
      if (capRef2.current) {
        capRef2.current.instanceMatrix.needsUpdate = true
        capRef2.current.computeBoundingSphere()
      }
      pool.instanceMatrix.needsUpdate = true
      post.computeBoundingSphere()
      lamp.computeBoundingSphere()
      pool.computeBoundingSphere()
    }
  }, [sleepers, lanterns])

  const lampMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#2a2016', emissive: new THREE.Color('#ffb15a'), emissiveIntensity: 0, transparent: true, opacity: 0.95 }),
    [],
  )

  useFrame(({ clock, gl }) => {
    glow.mat.uniforms.uReveal.value = stage.track
    glow.mat.uniforms.uPixelRatio.value = gl.getPixelRatio()
    glow.mat.uniforms.uTime.value = clock.elapsedTime
    poolMat.uniforms.uReveal.value = stage.track
    lampMat.emissiveIntensity = 2.4 * stage.track
  })

  return (
    <group>
      <mesh geometry={bed} receiveShadow>
        <meshStandardMaterial color="#b9c6ca" roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      {rails.map((g, i) => (
        <mesh key={i} geometry={g} castShadow receiveShadow>
          <meshStandardMaterial color="#9aa6a8" metalness={0.85} roughness={0.32} envMapIntensity={1.2} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <instancedMesh ref={sleeperRef} args={[undefined, undefined, sleepers.length]} castShadow receiveShadow>
        <boxGeometry args={[2.5, 0.18, 0.26]} />
        <meshStandardMaterial color="#3d2b20" roughness={0.88} />
      </instancedMesh>
      <instancedMesh ref={capRef} args={[undefined, undefined, sleepers.length]} receiveShadow>
        <boxGeometry args={[2.1, 0.06, 0.3]} />
        <meshStandardMaterial color="#e9f2f5" roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={postRef} args={[undefined, undefined, lanterns.length]} castShadow>
        <cylinderGeometry args={[0.05, 0.08, 2.1, 8]} />
        <meshStandardMaterial color="#141a1a" metalness={0.6} roughness={0.45} />
      </instancedMesh>
      <instancedMesh ref={lampRef} args={[lampGeo, lampMat, lanterns.length]} />
      <instancedMesh ref={capRef2} args={[capGeo, undefined, lanterns.length]} castShadow>
        <meshStandardMaterial color="#121717" metalness={0.7} roughness={0.4} />
      </instancedMesh>
      <instancedMesh ref={poolRef} args={[poolGeo, poolMat, lanterns.length]} renderOrder={2} />
      <points geometry={glow.geo} material={glow.mat} renderOrder={6} />
    </group>
  )
}
