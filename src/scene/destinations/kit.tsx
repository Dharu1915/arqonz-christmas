import { useFrame, type ThreeElements } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { MAT } from '../train/materials'
import { DYNAMIC } from '../train/parts'
import { wakeable } from '../finale/finaleState'
import { during } from './showcase'

/** Shared building materials for the village. */
const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p)
const glow = (color: string, intensity: number, base = '#101516') =>
  wakeable(std({ color: base, emissive: new THREE.Color(color), emissiveIntensity: intensity, roughness: 0.4 }))
export const DM = {
  white: std({ color: '#f5f0e6', roughness: 0.7 }),
  stone: std({ color: '#93a6c4', roughness: 0.9 }),
  slate: std({ color: '#42567f', roughness: 0.7 }),
  teal: std({ color: '#108c8a', roughness: 0.5 }),
  green: std({ color: '#36b48c', roughness: 0.5 }),
  snow: std({ color: '#f7fbff', roughness: 0.85, side: THREE.DoubleSide }),
  plaster: std({ color: '#ffe3b0', roughness: 0.9, side: THREE.DoubleSide }),
  timber: std({ color: '#8a5233', roughness: 0.75 }),
  oak: std({ color: '#d3935a', roughness: 0.65 }),
  concrete: std({ color: '#b3bfd2', roughness: 0.95 }),
  clay: std({ color: '#e07350', roughness: 0.8 }),
  warm: glow('#ffac50', 1.3, '#8a5520'),
  warmDim: glow('#ff9c48', 0.6, '#7a4a1e'),
  turq: glow('#00b9ae', 1.6),
  cyan: glow('#5ff0e4', 1.9),
  gold: glow('#ffd27a', 1.6, '#6b4d1c'),
  glass: wakeable(std({ color: '#2a7d92', emissive: new THREE.Color('#ffb565'), emissiveIntensity: 0.1, roughness: 0.08, metalness: 0.5, envMapIntensity: 1.6 })),
  dome: wakeable(std({ color: '#168089', emissive: new THREE.Color('#00b9ae'), emissiveIntensity: 0.12, roughness: 0.25, metalness: 0.1 })),
  skin: std({ color: '#e0a27c', roughness: 0.6 }),
  hiVis: std({ color: '#ff9a35', roughness: 0.7 }),
  navy: std({ color: '#3767a8', roughness: 0.8 }),
}

type V3 = [number, number, number]
interface PartProps {
  p?: V3
  r?: V3
  m: THREE.Material
  cast?: boolean
}
/** Box part. */
export const B = ({ p, r, s, m, cast }: PartProps & { s: V3 }) => (
  <mesh position={p} rotation={r} material={m} castShadow={cast}>
    <boxGeometry args={s} />
  </mesh>
)
/** Cylinder part: [topRadius, bottomRadius, height, segments]. */
export const C = ({ p, r, a, m, cast }: PartProps & { a: [number, number, number, number?] }) => (
  <mesh position={p} rotation={r} material={m} castShadow={cast}>
    <cylinderGeometry args={[a[0], a[1], a[2], a[3] ?? 20]} />
  </mesh>
)
export const S = ({ p, m, a }: PartProps & { a: number }) => (
  <mesh position={p} material={m}>
    <sphereGeometry args={[a, 16, 12]} />
  </mesh>
)

/** Gabled roof with settled snow; ridge along X. */
export function Gable({ w, d, h, p, m = DM.slate }: { w: number; d: number; h: number; p: V3; m?: THREE.Material }) {
  const a = Math.atan2(h, d / 2)
  const len = Math.hypot(h, d / 2) + 0.4
  const tri = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const x = w / 2 - 0.02
    g.setAttribute('position', new THREE.Float32BufferAttribute([x, 0, d / 2, x, 0, -d / 2, x, h, 0, -x, 0, -d / 2, -x, 0, d / 2, -x, h, 0], 3))
    g.computeVertexNormals()
    return g
  }, [w, d, h])
  return (
    <group position={p}>
      <mesh geometry={tri} material={DM.plaster} />
      {[1, -1].map((sd) => (
        <group key={sd} position={[0, h / 2, (sd * d) / 4]} rotation={[sd * a, 0, 0]}>
          <B m={m} s={[w + 0.6, 0.2, len]} />
          <B m={DM.snow} s={[w + 0.7, 0.42, len + 0.1]} p={[0, 0.28, 0]} />
        </group>
      ))}
    </group>
  )
}

/** A little film-style character: big head, round body, short legs; `hat` adds a hard hat. */
export function Person({ p, yaw = 0, coat, hat }: { p: V3; yaw?: number; coat: THREE.Material; hat?: THREE.Material }) {
  return (
    <group position={p} rotation={[0, yaw, 0]}>
      {[0.09, -0.09].map((x) => (
        <C key={x} m={DM.slate} a={[0.1, 0.12, 0.5, 12]} p={[x * 1.3, 0.25, 0]} />
      ))}
      <C m={coat} a={[0.17, 0.34, 0.85, 18]} p={[0, 0.84, 0]} />
      {[1, -1].map((sd) => (
        <C key={sd} m={coat} a={[0.09, 0.1, 0.56, 12]} p={[sd * 0.32, 0.92, 0.06]} r={[-0.25, 0, sd * 0.35]} />
      ))}
      <S m={DM.skin} a={0.28} p={[0, 1.48, 0]} />
      <S m={DM.skin} a={0.05} p={[0, 1.45, 0.28]} />
      {[0.1, -0.1].map((x) => (
        <S key={x} m={MAT.rubber} a={0.035} p={[x, 1.53, 0.255]} />
      ))}
      {hat && <C m={hat} a={[0.17, 0.3, 0.22, 18]} p={[0, 1.73, 0]} />}
      {hat && <C m={hat} a={[0.36, 0.36, 0.05, 18]} p={[0, 1.64, 0.05]} />}
    </group>
  )
}

/* ---------------- canvas-drawn panels ---------------- */

export type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void
export const FONT = "'Bricolage Grotesque Variable', 'Ubuntu', sans-serif"

export function drawTexture(w: number, h: number, draw: Draw) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(el)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Dark glass card background with a lit edge. */
export function card(c: CanvasRenderingContext2D, w: number, h: number, edge = '#00b9ae') {
  c.fillStyle = 'rgba(3,32,35,0.93)'
  c.strokeStyle = edge
  c.lineWidth = Math.max(4, w / 120)
  c.beginPath()
  c.roundRect(c.lineWidth, c.lineWidth, w - c.lineWidth * 2, h - c.lineWidth * 2, 26)
  c.fill()
  c.stroke()
}
export function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, color = '#e6f1ef', weight = 600, align: CanvasTextAlign = 'left') {
  c.font = `${weight} ${px}px ${FONT}`
  c.fillStyle = color
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillText(s, x, y)
}

/** Floating screen showing a drawn texture. `level` fades it every frame. */
export function Holo({ draw, size, res = 512, level, ...props }: { draw: Draw; size: [number, number]; res?: number; level?: () => number } & Omit<ThreeElements['group'], 'children'>) {
  const ref = useRef<THREE.Group>(null)
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: drawTexture(res, Math.round((res * size[1]) / size[0]), draw),
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
        color: '#ffffff',
      }),
    [],
  )
  // Draw again once the brand font is available.
  useEffect(() => {
    let live = true
    document.fonts.ready.then(() => {
      if (!live) return
      const el = mat.map!.image as HTMLCanvasElement
      const c = el.getContext('2d')!
      c.clearRect(0, 0, el.width, el.height)
      draw(c, el.width, el.height)
      mat.map!.needsUpdate = true
    })
    return () => {
      live = false
      mat.map?.dispose()
      mat.dispose()
    }
  }, [])
  useFrame(() => {
    if (!level || !ref.current) return
    const k = level()
    mat.opacity = k
    ref.current.visible = k > 0.01
  })
  return (
    <group ref={ref} {...props} userData={DYNAMIC}>
      <mesh material={mat} renderOrder={9}>
        <planeGeometry args={size} />
      </mesh>
    </group>
  )
}

/** Content belonging to one story step: scales in, and away again afterwards. */
export function Step({ i, children, level = () => during(i) }: { i: number; children: ReactNode; level?: () => number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!ref.current) return
    const k = level()
    ref.current.visible = k > 0.01
    ref.current.scale.setScalar(Math.max(0.001, k))
  })
  return (
    <group ref={ref} userData={DYNAMIC} visible={false}>
      {children}
    </group>
  )
}

/** Continuous gentle motion for anything that should float. */
export function Float({ children, amp = 0.12, spin = 0, seed = 0, ...props }: { children: ReactNode; amp?: number; spin?: number; seed?: number } & ThreeElements['group']) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.elapsedTime
    ref.current.position.y = Math.sin(t * 0.9 + seed * 2.1) * amp
    ref.current.rotation.y = spin ? t * spin : Math.sin(t * 0.5 + seed) * 0.12
  })
  return (
    <group {...props} userData={DYNAMIC}>
      <group ref={ref}>{children}</group>
    </group>
  )
}

/** Glowing straight links between points, revealed by `level`. */
export function Links({ pairs, color = '#00b9ae', level }: { pairs: [V3, V3][]; color?: string; level: () => number }) {
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
    [],
  )
  const items = useMemo(
    () =>
      pairs.map(([a, b]) => {
        const va = new THREE.Vector3(...a)
        const vb = new THREE.Vector3(...b)
        const d = vb.clone().sub(va)
        return { mid: va.clone().add(vb).multiplyScalar(0.5), len: d.length(), q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()) }
      }),
    [],
  )
  const group = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const k = level()
    mat.opacity = k * (0.65 + 0.25 * Math.sin(clock.elapsedTime * 3))
    if (group.current) group.current.visible = k > 0.01
  })
  return (
    <group ref={group} userData={DYNAMIC}>
      {items.map((it, i) => (
        <mesh key={i} position={it.mid} quaternion={it.q} material={mat}>
          <cylinderGeometry args={[0.022, 0.022, it.len, 6]} />
        </mesh>
      ))}
    </group>
  )
}

/** The low stone stage every showcase stands on. */
export const Plinth = ({ p = [1.2, 0, 6] as V3, r = 1.9 }) => (
  <group position={p}>
    <C m={DM.slate} a={[r, r + 0.15, 0.5, 40]} p={[0, 0.25, 0]} cast />
    <C m={DM.turq} a={[r + 0.02, r + 0.02, 0.05, 40]} p={[0, 0.42, 0]} />
    <C m={DM.snow} a={[r - 0.1, r - 0.1, 0.06, 40]} p={[0, 0.5, 0]} />
  </group>
)

export { MAT }
