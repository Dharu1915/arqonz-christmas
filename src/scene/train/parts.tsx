import { useFrame, type ThreeElements } from '@react-three/fiber'
import { forwardRef, useMemo } from 'react'
import * as THREE from 'three'
import { mulberry32, simplex2 } from '../../lib/noise'
import { Baked } from '../Baked'
import { softBox, softCylinder } from '../look'
import { GIFT_PAPERS, MAT } from './materials'

/* ------------------------------------------------------------------ */
/* Spoked wheel                                                        */
/* ------------------------------------------------------------------ */

/** Marks subtrees that animate, so <Baked> leaves them alone. */
export const DYNAMIC = { dynamic: true }

const wheelCache = new Map<string, THREE.BufferGeometry[]>()
function wheelGeometries(radius: number, spokes: number) {
  const key = `${radius}-${spokes}`
  const hit = wheelCache.get(key)
  if (hit) return hit
  const tyre = softCylinder(radius, radius, 0.2, 36, 0.05)
  tyre.rotateZ(Math.PI / 2)
  const flange = new THREE.CylinderGeometry(radius * 1.07, radius * 1.07, 0.035, 36, 1)
  flange.rotateZ(Math.PI / 2)
  flange.translate(-0.07, 0, 0)
  const rim = new THREE.TorusGeometry(radius * 0.84, radius * 0.11, 10, 36)
  rim.rotateY(Math.PI / 2)
  rim.translate(0.07, 0, 0)
  const hub = softCylinder(radius * 0.26, radius * 0.28, 0.34, 20, 0.06)
  hub.rotateZ(Math.PI / 2)
  const spokeGeos: THREE.BufferGeometry[] = []
  for (let i = 0; i < spokes; i++) {
    const sp = softBox(0.09, radius * 0.82, 0.11, 0.04)
    sp.translate(0.07, radius * 0.45, 0)
    sp.rotateX((i / spokes) * Math.PI * 2)
    spokeGeos.push(sp)
  }
  const out = [tyre, flange, rim, hub, ...spokeGeos]
  wheelCache.set(key, out)
  return out
}

export const Wheel = forwardRef<THREE.Group, { radius: number; spokes?: number; side: 1 | -1; position: [number, number, number] }>(
  function Wheel({ radius, spokes = 12, side, position }, ref) {
    const geos = useMemo(() => wheelGeometries(radius, spokes), [radius, spokes])
    const [tyre, flange, rim, hub, ...spokeGeos] = geos
    return (
      <group position={position} scale={[side, 1, 1]}>
        <group ref={ref} userData={DYNAMIC}>
          <Baked>
          <mesh geometry={tyre} material={MAT.steel} castShadow />
          <mesh geometry={flange} material={MAT.iron} />
          <mesh geometry={rim} material={MAT.red} />
          <mesh geometry={hub} material={MAT.brass} />
          {spokeGeos.map((g, i) => (
            <mesh key={i} geometry={g} material={MAT.red} />
          ))}
          </Baked>
        </group>
      </group>
    )
  },
)

/* ------------------------------------------------------------------ */
/* Fairy lights: twinkling multicolour bulbs, cheap as one Points draw  */
/* ------------------------------------------------------------------ */

const fairyVertex = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSeed;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uPixelRatio;
  uniform float uSize;
  varying vec3 vColor;
  varying float vA;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float tw = 0.7 + 0.3 * sin(uTime * (1.5 + aSeed * 2.5) + aSeed * 40.0);
    // chase pattern along the string
    tw *= 0.75 + 0.25 * step(0.5, fract(aSeed * 7.0 + uTime * 0.6));
    vA = tw * uIntensity;
    vColor = aColor;
    // World-sized halo (uPixelRatio = pixels per metre at 1 m). Far bulbs hold a
    // minimum size and dim instead, so strings still glitter from across the valley.
    float px = uSize * 0.62 * uPixelRatio / max(-mv.z, 0.5);
    float held = max(px, 2.6);
    vA *= clamp(px / held, 0.3, 1.0);
    gl_PointSize = min(held, 90.0);
  }
`
const fairyFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float core = exp(-d * d * 18.0) * 2.6;
    float halo = exp(-d * d * 3.5) * 0.35;
    gl_FragColor = vec4(vColor * (core + halo) * vA, 1.0);
  }
`

export const BULB_COLORS = {
  warm: ['#ffd9a0', '#ffc070', '#ffe7c2'],
  festive: ['#ff3b3b', '#ffd36a', '#3dff9a', '#ffe9c4', '#00e0d0'],
  gold: ['#ffd27a', '#ffe2a8', '#f6c35c'],
}

export function FairyLights({
  points,
  palette = BULB_COLORS.festive,
  size = 0.7,
  intensity = 1,
  seed = 1,
  driver,
}: {
  points: THREE.Vector3[]
  palette?: string[]
  size?: number
  intensity?: number
  seed?: number
  /** Optional live brightness source (0..1). */
  driver?: () => number
}) {
  const { geo, mat } = useMemo(() => {
    const rand = mulberry32(seed)
    const g = new THREE.BufferGeometry()
    g.setFromPoints(points)
    const col = new Float32Array(points.length * 3)
    const sd = new Float32Array(points.length)
    const c = new THREE.Color()
    points.forEach((_, i) => {
      c.set(palette[i % palette.length])
      col.set([c.r, c.g, c.b], i * 3)
      sd[i] = rand()
    })
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1))
    const m = new THREE.ShaderMaterial({
      vertexShader: fairyVertex,
      fragmentShader: fairyFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uIntensity: { value: intensity }, uPixelRatio: { value: 1 }, uSize: { value: size } },
    })
    return { geo: g, mat: m }
  }, [points, palette, size, intensity, seed])

  useFrame(({ clock, gl, camera, size: view }) => {
    const fov = (camera as THREE.PerspectiveCamera).fov
    mat.uniforms.uTime.value = clock.elapsedTime
    mat.uniforms.uPixelRatio.value = (view.height * gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2))
    mat.uniforms.uIntensity.value = intensity * (driver ? driver() : 1)
  })
  return <points geometry={geo} material={mat} renderOrder={7} frustumCulled={false} />
}

/** Evenly spaced points along a polyline (for light strings). */
export function stringAlong(path: THREE.Vector3[], spacing: number, sag = 0) {
  const out: THREE.Vector3[] = []
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i]
    const b = path[i + 1]
    const len = a.distanceTo(b)
    const n = Math.max(1, Math.round(len / spacing))
    for (let k = 0; k < n; k++) {
      const t = k / n
      const p = a.clone().lerp(b, t)
      p.y -= Math.sin(t * Math.PI) * sag
      out.push(p)
    }
  }
  out.push(path[path.length - 1].clone())
  return out
}

/* ------------------------------------------------------------------ */
/* Pine garland: a bumpy evergreen rope with tiny ornaments             */
/* ------------------------------------------------------------------ */

export function garlandGeometry(path: THREE.Vector3[], radius = 0.09, seed = 3) {
  const curve = new THREE.CatmullRomCurve3(path)
  const segs = Math.max(16, Math.round(curve.getLength() * 14))
  const g = new THREE.TubeGeometry(curve, segs, radius * 1.45, 8, false)
  const p = g.attributes.position as THREE.BufferAttribute
  const rand = mulberry32(seed)
  for (let i = 0; i < p.count; i++) {
    const k = 1 + (simplex2(p.getX(i) * 4 + p.getZ(i) * 4, p.getY(i) * 4) * 0.28 + (rand() - 0.5) * 0.06)
    const c = curve.getPointAt(Math.min(1, Math.floor(i / 9) / segs))
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k)
  }
  g.computeVertexNormals()
  return g
}

/* ------------------------------------------------------------------ */
/* Gift box                                                            */
/* ------------------------------------------------------------------ */

const bowLoop = new THREE.TorusGeometry(0.2, 0.085, 10, 20)
export function GiftBox({
  size = [0.6, 0.5, 0.6],
  paper = 0,
  ribbon = 'gold',
  ...props
}: { size?: [number, number, number]; paper?: number; ribbon?: 'gold' | 'red' } & ThreeElements['group']) {
  const [w, h, d] = size
  const rmat = ribbon === 'gold' ? MAT.ribbonGold : MAT.ribbonRed
  const s = Math.min(w, d) / 0.6
  const geo = useMemo(
    () => [softBox(w, h, d, 0.07 * s, 2), softBox(w * 0.2, h + 0.03 * s, d + 0.03 * s, 0.07 * s), softBox(w + 0.03 * s, h + 0.03 * s, d * 0.2, 0.07 * s)],
    [w, h, d, s],
  )
  return (
    <group {...props}>
      <mesh position={[0, h / 2, 0]} material={GIFT_PAPERS[paper % GIFT_PAPERS.length]} geometry={geo[0]} castShadow receiveShadow />
      <mesh position={[0, h / 2, 0]} material={rmat} geometry={geo[1]} />
      <mesh position={[0, h / 2, 0]} material={rmat} geometry={geo[2]} />
      <group position={[0, h + 0.02, 0]} scale={s}>
        <mesh geometry={bowLoop} material={rmat} position={[0.16, 0.12, 0]} rotation={[0, 0, 0.6]} scale={[1, 0.7, 0.6]} />
        <mesh geometry={bowLoop} material={rmat} position={[-0.16, 0.12, 0]} rotation={[0, 0, -0.6]} scale={[1, 0.7, 0.6]} />
        <mesh material={rmat} position={[0, 0.05, 0]}>
          <sphereGeometry args={[0.1, 14, 10]} />
        </mesh>
      </group>
    </group>
  )
}
