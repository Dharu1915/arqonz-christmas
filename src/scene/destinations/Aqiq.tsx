import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mulberry32 } from '../../lib/noise'
import { DYNAMIC } from '../train/parts'
import { B, C, card, DM, drawTexture, Float, Holo, MAT, Plinth, Step, text, type Draw } from './kit'
import { during, opened, show, since } from './showcase'

const QUERY = 'What should I check\nbefore a slab pour?'
/** General good practice only; presented in the UI as a simulated sample. */
const ANSWER: [string, string][] = [
  ['Formwork', 'Level, tight and well supported'],
  ['Reinforcement', 'Bars, laps and cover inspected'],
  ['Services', 'Pipes and conduits in place'],
  ['Concrete', 'Mix, slump and weather confirmed'],
]

const answer: Draw = (c, w, h) => {
  card(c, w, h, '#37e0d4')
  text(c, 'Before a slab pour', 50, 76, 46)
  ANSWER.forEach(([a, b], i) => {
    const y = 180 + i * 112
    c.fillStyle = '#00b9ae'
    c.beginPath()
    c.arc(70, y, 22, 0, 7)
    c.fill()
    text(c, String(i + 1), 70, y + 2, 26, '#021a1c', 700, 'center')
    text(c, a, 115, y - 18, 34)
    text(c, b, 115, y + 22, 27, '#d5ebe8', 400)
  })
}

const chart: Draw = (c, w, h) => {
  const r = mulberry32(3)
  card(c, w, h, '#1d8f8a')
  for (let i = 0; i < 9; i++) {
    c.fillStyle = i % 3 ? '#0f7f7b' : '#d9b77a'
    const b = h * (0.15 + r() * 0.5)
    c.fillRect(w * (0.1 + i * 0.09), h * 0.85 - b, w * 0.06, b)
  }
}
const drawing: Draw = (c, w, h) => {
  card(c, w, h, '#1d8f8a')
  c.strokeStyle = '#37e0d4'
  c.lineWidth = 5
  c.strokeRect(w * 0.2, h * 0.3, w * 0.6, h * 0.5)
  c.strokeRect(w * 0.2, h * 0.3, w * 0.3, h * 0.28)
  c.beginPath()
  c.moveTo(w * 0.15, h * 0.3)
  c.lineTo(w * 0.5, h * 0.12)
  c.lineTo(w * 0.85, h * 0.3)
  c.stroke()
}

/** Domed research lab with a ring of lit bays, masts and server pods. */
export function AqiqBuilding() {
  return (
    <group position={[0, 0, -4]}>
      <C m={DM.slate} a={[8.4, 9, 0.8, 48]} p={[0, 0.4, 0]} cast />
      <C m={DM.turq} a={[8.45, 8.45, 0.1, 48]} p={[0, 0.72, 0]} />
      <C m={DM.white} a={[6.6, 7, 2.6, 48]} p={[0, 2, 0]} cast />
      <C m={DM.turq} a={[6.75, 6.75, 0.14, 48]} p={[0, 3.32, 0]} />
      <mesh material={DM.dome} position={[0, 3.2, 0]} castShadow>
        <icosahedronGeometry args={[5.3, 2]} />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => (
        <group key={i} rotation={[0, (i / 12) * Math.PI * 2, 0]}>
          <B m={DM.warm} s={[1.3, 1.1, 0.06]} p={[0, 2, 6.86]} />
          <B m={DM.teal} s={[0.22, 2.6, 0.5]} p={[1.75, 2, 6.65]} />
        </group>
      ))}
      <B m={DM.slate} s={[3.2, 2.9, 2]} p={[0, 1.8, 6.9]} cast />
      <B m={DM.teal} s={[1.7, 2.1, 0.06]} p={[0, 1.6, 7.93]} />
      <B m={DM.snow} s={[3.4, 0.2, 2.1]} p={[0, 3.35, 6.9]} />
      {[0.8, 2.35, 3.9, 5.5].map((a) => (
        <group key={a} position={[Math.cos(a) * 7.9, 0, Math.sin(a) * 7.9]}>
          <C m={MAT.steel} a={[0.07, 0.16, 8.5, 10]} p={[0, 4.6, 0]} cast />
          <C m={DM.cyan} a={[0.16, 0.16, 0.5, 10]} p={[0, 9, 0]} />
        </group>
      ))}
      {[-6.4, -8.2].map((x, i) => (
        <group key={x} position={[x, 0, 8.2 - i * 1.8]}>
          <B m={DM.slate} s={[1.2, 2.3, 1.1]} p={[0, 1.15, 0]} cast />
          {[0.6, 1, 1.4, 1.8].map((y) => (
            <B key={y} m={y === 1 ? DM.gold : DM.cyan} s={[0.85, 0.07, 0.04]} p={[0, y, 0.57]} />
          ))}
          <B m={DM.snow} s={[1.3, 0.14, 1.2]} p={[0, 2.36, 0]} />
        </group>
      ))}
      <Plinth p={[1.2, 0, 10]} />
    </group>
  )
}

export function AqiqAmbient() {
  const lattice = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (lattice.current) lattice.current.rotation.y = clock.elapsedTime * 0.08
  })
  return (
    <>
      <mesh ref={lattice} position={[0, 3.2, -4]} userData={DYNAMIC}>
        <icosahedronGeometry args={[5.42, 2]} />
        <meshBasicMaterial color="#1fb8ad" wireframe transparent opacity={0.75} />
      </mesh>
      <Float position={[-5.6, 4.9, 4.6]} seed={4}>
        <Holo draw={chart} size={[2.1, 1.4]} rotation={[0, 0.25, 0]} />
      </Float>
      <Float position={[7, 4.6, 3]} seed={5}>
        <Holo draw={drawing} size={[2, 1.4]} rotation={[0, -0.4, 0]} />
      </Float>
    </>
  )
}

/** A query types itself, data swirls into the crystal, a structured reply unfolds. */
export function AqiqShow() {
  const crystal = useRef<THREE.Mesh>(null)
  const swirl = useRef<THREE.Points>(null)
  const typed = useRef(-1)
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#2fb5ad', emissive: new THREE.Color('#2fe6da'), emissiveIntensity: 1, roughness: 0.1, metalness: 0.3, flatShading: true }),
    [],
  )
  const tex = useMemo(() => drawTexture(768, 300, () => {}), [])
  const geo = useMemo(() => {
    const r = mulberry32(5)
    const p = new Float32Array(260 * 3)
    for (let i = 0; i < 260; i++) {
      const a = r() * 6.283
      const d = 0.9 + r() * 1.7
      p.set([Math.cos(a) * d, (r() - 0.5) * 2.4, Math.sin(a) * d], i * 3)
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3))
  }, [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const think = during(1)
    const k = opened(0.3, 1)
    if (crystal.current) {
      crystal.current.rotation.y = t * 0.5 + think * Math.sin(t) * 0.8
      crystal.current.position.y = 1.45 + Math.sin(t * 1.3) * 0.08
      crystal.current.scale.set(0.62 * k + 0.001, 1.05 * k + 0.001, 0.62 * k + 0.001)
    }
    mat.emissiveIntensity = 0.1 + k * 0.22 + think * (0.45 + 0.2 * Math.sin(t * 4))
    if (swirl.current) {
      swirl.current.rotation.y -= 0.005 + think * 0.035
      swirl.current.scale.setScalar(1.15 - think * 0.45)
      ;(swirl.current.material as THREE.PointsMaterial).opacity = 0.35 + think * 0.6
    }
    // typewriter: redraw only when a new character appears
    const n = Math.min(QUERY.length, Math.max(0, Math.floor((show.t - 1.4) * 17)))
    if (n !== typed.current) {
      typed.current = n
      const c = (tex.image as HTMLCanvasElement).getContext('2d')!
      c.clearRect(0, 0, 768, 300)
      card(c, 768, 300, '#d9b77a')
      QUERY.slice(0, n)
        .split('\n')
        .forEach((line, i) => text(c, line, 50, 105 + i * 84, 56))
      tex.needsUpdate = true
    }
  })

  return (
    <group position={[1.2, 0.5, 6]} userData={DYNAMIC}>
      <C m={MAT.brass} a={[0.35, 0.6, 0.35]} p={[0, 0.17, 0]} />
      <mesh ref={crystal} material={mat}>
        <octahedronGeometry args={[1, 0]} />
      </mesh>
      <points ref={swirl} geometry={geo} position={[0, 1.5, 0]}>
        <pointsMaterial color="#5ff0e4" size={0.055} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
      <Step i={0} level={() => opened(1, 0.6) * (1 - since(2))}>
        <Float position={[0, 3.75, 0]} amp={0.05}>
          <mesh renderOrder={9}>
            <planeGeometry args={[4.1, 1.6]} />
            <meshBasicMaterial map={tex} transparent depthWrite={false} side={THREE.DoubleSide} fog={false} color="#ffffff" />
          </mesh>
        </Float>
      </Step>
      <Step i={2}>
        <Float position={[0, 4.15, 0.2]} amp={0.05}>
          <Holo draw={answer} size={[3.9, 3.35]} res={700} />
        </Float>
      </Step>
    </group>
  )
}
