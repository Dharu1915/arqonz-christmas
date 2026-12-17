import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { DYNAMIC } from '../train/parts'
import { B, C, card, DM, Float, Holo, MAT, Plinth, Step, text, type Draw } from './kit'
import { opened, show, since } from './showcase'

/** Colonnaded observatory; the dome's slit opens toward the visitor. */
export function VastuBuilding() {
  const geo = useMemo(() => {
    // sphere phi = π/2 faces +Z; leave a gap there for the telescope slit
    const gap = 0.26
    return {
      dome: new THREE.SphereGeometry(5, 40, 18, Math.PI / 2 + gap, Math.PI * 2 - gap * 2, 0, Math.PI / 2),
      snow: new THREE.SphereGeometry(5.07, 40, 10, Math.PI / 2 + gap + 0.05, Math.PI * 2 - gap * 2 - 0.1, 0, Math.PI * 0.27),
    }
  }, [])
  const shell = useMemo(() => {
    const m = DM.teal.clone()
    m.side = THREE.DoubleSide
    return m
  }, [])
  return (
    <group position={[0, 0, -4.5]}>
      {[0, 1, 2].map((i) => (
        <C key={i} m={DM.stone} a={[8.6 - i * 0.6, 8.6 - i * 0.6, 0.35, 48]} p={[0, 0.17 + i * 0.35, 0]} cast />
      ))}
      <C m={DM.white} a={[5.2, 5.4, 4, 48]} p={[0, 3, 0]} cast />
      {Array.from({ length: 16 }, (_, i) => (
        <group key={i} rotation={[0, (i / 16) * Math.PI * 2, 0]}>
          <C m={DM.white} a={[0.2, 0.24, 3.6, 12]} p={[0, 2.85, 6.5]} cast />
          {i % 2 === 0 && <B m={DM.warm} s={[1, 2.1, 0.08]} p={[0, 2.7, 5.36]} />}
        </group>
      ))}
      <C m={DM.white} a={[6.9, 6.9, 0.35, 48]} p={[0, 4.8, 0]} cast />
      <C m={DM.gold} a={[6.93, 6.93, 0.08, 48]} p={[0, 4.68, 0]} />
      <C m={DM.snow} a={[6.8, 6.8, 0.12, 48]} p={[0, 5.02, 0]} />
      <mesh geometry={geo.dome} material={shell} position={[0, 5, 0]} castShadow />
      <mesh geometry={geo.snow} material={DM.snow} position={[0, 5, 0]} />
      <C m={DM.warmDim} a={[4.4, 4.4, 0.1, 32]} p={[0, 5.12, 0]} />
      <group position={[0, 7, 1.4]} rotation={[0.95, 0, 0]}>
        <C m={MAT.brass} a={[0.55, 0.42, 5.6, 24]} p={[0, 1.8, 0]} cast />
        <C m={MAT.steel} a={[0.68, 0.68, 0.5, 24]} p={[0, 4.5, 0]} />
        <C m={DM.cyan} a={[0.55, 0.55, 0.06, 24]} p={[0, 4.77, 0]} />
      </group>
      {[-7.4, -5.2].map((x, i) => (
        <C key={x} m={DM.stone} a={[0.5, 0.6, 1.2 + i * 0.5, 6]} p={[x, 0.6, 9.5 - i]} cast />
      ))}
      <Plinth p={[1.2, 0, 10.5]} r={2.4} />
    </group>
  )
}

/** An armillary sphere turns slowly above the dome. */
export function VastuAmbient() {
  const ring = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (ring.current) ring.current.rotation.set(0.4 + Math.sin(clock.elapsedTime * 0.2) * 0.1, clock.elapsedTime * 0.12, 0)
  })
  return (
    <group ref={ring} position={[0, 12.4, -4.5]} userData={DYNAMIC}>
      {[1.5, 1.15].map((r, i) => (
        <mesh key={r} material={i ? DM.cyan : DM.gold} rotation={[Math.PI / 2 + i * 0.7, 0, 0]}>
          <torusGeometry args={[r, 0.035, 6, 48]} />
        </mesh>
      ))}
      <mesh material={DM.gold}>
        <sphereGeometry args={[0.28, 16, 12]} />
      </mesh>
    </group>
  )
}

const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW']
const HUES = ['#00b9ae', '#299474', '#8fd6a8', '#d9b77a', '#ffb466', '#e07a5f', '#b5573a', '#7fb7e6']

const floor: Draw = (c, w, h) => {
  c.fillStyle = 'rgba(4,40,44,0.95)'
  c.beginPath()
  c.arc(w / 2, h / 2, w / 2 - 4, 0, 7)
  c.fill()
  c.strokeStyle = '#d6fbf7'
  c.lineWidth = 9
  const r = (x: number, y: number, a: number, b: number) => c.strokeRect(w * x, h * y, w * a, h * b)
  r(0.24, 0.27, 0.52, 0.46)
  r(0.24, 0.27, 0.24, 0.24)
  r(0.56, 0.27, 0.2, 0.19)
  r(0.54, 0.56, 0.22, 0.17)
}
const compass: Draw = (c, w, h) => {
  c.strokeStyle = 'rgba(3,26,28,0.9)'
  c.lineWidth = w * 0.084
  c.beginPath()
  c.arc(w / 2, h / 2, w * 0.456, 0, 7)
  c.stroke()
  DIRS.forEach((d, i) => {
    const a = (i / 16) * Math.PI * 2
    c.save()
    c.translate(w / 2 + Math.sin(a) * w * 0.455, h / 2 - Math.cos(a) * h * 0.455)
    c.rotate(a)
    text(c, d, 0, 0, i % 4 === 0 ? 46 : 32, i === 0 ? '#ffd27a' : '#e6f1ef', 700, 'center')
    c.restore()
  })
}
/** Deliberately blank body: the demo never invents a reading. */
const insight =
  (title: string): Draw =>
  (c, w, h) => {
    card(c, w, h, '#8fd6a8')
    text(c, title, 44, h * 0.34, 62)
    c.fillStyle = 'rgba(255,255,255,0.18)'
    c.fillRect(44, h * 0.58, w - 88, 14)
    c.fillRect(44, h * 0.74, (w - 88) * 0.62, 14)
  }
const PINS: { name: string; p: [number, number, number] }[] = [
  { name: 'Entrance', p: [-2.4, 1.5, 0.9] },
  { name: 'Living', p: [0.1, -1.7, 1.1] },
  { name: 'Rest', p: [2.4, 1.3, 0.9] },
]

/** Plan on a turning disc; sixteen directional zones ignite one by one. */
export function VastuShow() {
  const disc = useRef<THREE.Group>(null)
  const zones = useRef<THREE.Group>(null)
  const mats = useMemo(
    () => DIRS.map((_, i) => new THREE.MeshStandardMaterial({ color: '#0b2c2e', emissive: new THREE.Color(HUES[i % 8]), emissiveIntensity: 0 })),
    [],
  )
  const wedges = useMemo(
    () =>
      DIRS.map((_, i) => {
        const a = Math.PI / 2 - (i / 16) * Math.PI * 2
        const half = Math.PI / 16 - 0.018
        const sh = new THREE.Shape()
        sh.absarc(0, 0, 2.02, a - half, a + half, false)
        sh.absarc(0, 0, 1.38, a + half, a - half, true)
        return new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: false, curveSegments: 6 })
      }),
    [],
  )
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const lit = since(1) * 16
    if (disc.current) {
      disc.current.rotation.z = -show.t * 0.1
      disc.current.scale.setScalar(Math.max(0.01, opened()))
    }
    const group = zones.current
    if (!group) return
    group.visible = lit > 0.05
    mats.forEach((m, i) => {
      const on = Math.min(1, Math.max(0, lit - i))
      m.emissiveIntensity = on * (0.62 + 0.18 * Math.sin(t * 2 - i * 0.6))
      group.children[i].scale.z = 0.2 + on
    })
  })
  return (
    <group position={[1.2, 3.1, 6]} rotation={[-0.25, 0, 0]} userData={DYNAMIC}>
      <group ref={disc}>
        <Holo draw={floor} size={[2.75, 2.75]} res={768} />
        <group ref={zones}>
          {wedges.map((g, i) => (
            <mesh key={i} geometry={g} material={mats[i]} />
          ))}
        </group>
        <Holo draw={compass} size={[5, 5]} res={1024} position={[0, 0, 0.05]} level={() => since(1)} />
        <mesh material={MAT.brass}>
          <torusGeometry args={[1.36, 0.03, 8, 64]} />
        </mesh>
        <mesh material={MAT.brass}>
          <torusGeometry args={[2.05, 0.035, 8, 64]} />
        </mesh>
      </group>
      <Step i={2}>
        {PINS.map((s, i) => (
          <Float key={s.name} position={s.p} seed={i} amp={0.07}>
            <Holo draw={insight(s.name)} size={[1.5, 0.95]} />
          </Float>
        ))}
      </Step>
    </group>
  )
}
