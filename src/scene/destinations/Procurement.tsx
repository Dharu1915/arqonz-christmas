import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { B, C, card, DM, Float, Holo, Links, MAT, Plinth, S, Step, text, type Draw } from './kit'
import { during, opened } from './showcase'
import { BULB_COLORS, DYNAMIC, FairyLights, stringAlong } from '../train/parts'

/** Arched market hall with an open front, stocked bays and striped stalls. */
const STRING = stringAlong([new THREE.Vector3(-7.6, 4.3, 1.5), new THREE.Vector3(-2.5, 4.3, 1.5), new THREE.Vector3(2.5, 4.3, 1.5), new THREE.Vector3(7.6, 4.3, 1.5)], 0.45, 0.5)

function Stall({ x, z, a, b }: { x: number; z: number; a: THREE.Material; b: THREE.Material }) {
  return (
    <group position={[x, 0, z]}>
      <B m={DM.oak} s={[3, 0.9, 1.1]} p={[0, 0.45, 0]} cast />
      {[-1.45, 1.45].map((px) => <C key={px} m={DM.timber} a={[0.05, 0.05, 2.6, 8]} p={[px, 1.3, 0.5]} />)}
      {Array.from({ length: 6 }, (_, i) => (
        <B key={i} m={i % 2 ? a : b} s={[0.54, 0.06, 1.8]} p={[-1.35 + i * 0.54, 2.65, 0.1]} r={[0.35, 0, 0]} cast />
      ))}
      <B m={DM.warm} s={[2.6, 0.06, 0.06]} p={[0, 2.35, 0.3]} />
    </group>
  )
}

export function ProcurementBuilding() {
  return (
    <group position={[0, 0, -3.5]}>
      <B m={DM.concrete} s={[17, 0.3, 11]} p={[0, 0.15, 0]} />
      {/* barrel roof on ribs */}
      <mesh material={DM.snow} position={[0, 4.4, -1]} rotation={[0, 0, Math.PI / 2]} scale={[0.62, 1, 1]} castShadow>
        <cylinderGeometry args={[5.2, 5.2, 16.4, 32, 1, true, 0, Math.PI]} />
      </mesh>
      {[-8, -4, 0, 4, 8].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh material={DM.teal} position={[0, 4.35, -1]} rotation={[0, Math.PI / 2, 0]} scale={[1, 0.62, 1]}>
            <torusGeometry args={[5.1, 0.14, 8, 32, Math.PI]} />
          </mesh>
          <B m={DM.teal} s={[0.26, 4.4, 0.26]} p={[0, 2.2, 4.1]} cast />
        </group>
      ))}
      <B m={DM.clay} s={[16.4, 4.4, 0.3]} p={[0, 2.2, -6]} cast />
      {[1, -1].map((sd) => <B key={sd} m={DM.clay} s={[0.3, 4.4, 10]} p={[sd * 8.2, 2.2, -1]} cast />)}
      {[-6, -2, 2, 6].map((x) => <B key={x} m={DM.warm} s={[2.8, 1.5, 0.05]} p={[x, 3.3, -5.82]} />)}
      <B m={DM.gold} s={[16.4, 0.1, 0.12]} p={[0, 4.42, 4.25]} />
      {/* bays: tiles, steel, cement, plumbing */}
      {[0, 1, 2, 3].map((i) => (
        <group key={i} position={[-6.9 + i * 0.95, 0.3, -2.4]}>
          <B m={[DM.white, DM.green, DM.clay, MAT.brass][i]} s={[0.8, 0.8 + i * 0.25, 0.8]} p={[0, 0.4 + i * 0.12, 0]} />
          <B m={[DM.green, MAT.brass, DM.white, DM.teal][i]} s={[0.85, 0.85, 0.06]} p={[0, 1.9, -0.2]} r={[-0.25, 0, 0]} />
        </group>
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <C key={i} m={MAT.steel} a={[0.13, 0.13, 4.4, 10]} p={[-0.8 + (i % 4) * 0.28, 0.45 + Math.floor(i / 4) * 0.26, -2.6]} r={[Math.PI / 2, 0, 0]} />
      ))}
      {[0, 1].map((i) => (
        <group key={i} position={[0.9, 0.6 + i * 0.5, -2.6]}>
          <B m={DM.clay} s={[0.42, 0.06, 4.4]} p={[0, 0.2, 0]} />
          <B m={DM.clay} s={[0.07, 0.4, 4.4]} />
          <B m={DM.clay} s={[0.42, 0.06, 4.4]} p={[0, -0.2, 0]} />
        </group>
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <B key={i} m={i % 3 ? DM.concrete : DM.stone} s={[0.95, 0.26, 0.6]} p={[3.2 + (i % 3) * 1, 0.45 + Math.floor(i / 3) * 0.28, -2.6]} r={[0, (i % 2) * 0.08, 0]} />
      ))}
      {/* furniture set and pendant lights */}
      <B m={DM.teal} s={[2, 0.5, 0.9]} p={[6.6, 0.6, 0.2]} />
      <B m={DM.teal} s={[2, 0.7, 0.2]} p={[6.6, 1.1, -0.2]} />
      {[-5, -1.6, 1.8, 5.2].map((x, i) => (
        <group key={x} position={[x, 3.4 - (i % 2) * 0.4, 0.8]}>
          <C m={MAT.iron} a={[0.015, 0.015, 2, 6]} p={[0, 1, 0]} />
          <C m={MAT.brass} a={[0.08, 0.36, 0.3, 18]} />
          <S m={DM.gold} a={0.15} p={[0, -0.17, 0]} />
        </group>
      ))}
      <Stall x={-5.6} z={7} a={MAT.red} b={DM.white} />
      <Stall x={-9.2} z={5} a={DM.teal} b={DM.white} />
      {[-6.4, -5.6, -4.8].map((x, i) => <B key={x} m={[DM.green, MAT.brass, DM.clay][i]} s={[0.55, 0.3, 0.6]} p={[x, 1.05, 7]} />)}
      <FairyLights points={STRING} palette={BULB_COLORS.warm} size={0.6} seed={71} />
      <Plinth p={[1.2, 0, 9.5]} r={2.2} />
    </group>
  )
}

const SUPPLIERS = ['Supplier A', 'Supplier B', 'Supplier C']
const label = (s: string, edge = '#d9b77a'): Draw => (c, w, h) => { card(c, w, h, edge); text(c, s, w / 2, h / 2, h * 0.36, '#f4e6c8', 600, 'center') }
const quote = (i: number): Draw => (c, w, h) => {
  card(c, w, h, i === 1 ? '#d9b77a' : '#00b9ae')
  text(c, `Quote ${'ABC'[i]}`, 44, 70, 52)
  ;['Price', 'Delivery', 'Terms'].forEach((s, k) => {
    const y = 170 + k * 120
    text(c, s, 44, y, 34, '#d5ebe8', 500)
    c.fillStyle = 'rgba(255,255,255,0.12)'
    c.fillRect(44, y + 30, w - 88, 18)
    c.fillStyle = i === 1 ? '#d9b77a' : '#00b9ae'
    c.fillRect(44, y + 30, (w - 88) * [[0.6, 0.8, 0.5], [0.85, 0.75, 0.9], [0.7, 0.45, 0.65]][i][k], 18)
  })
}
const deal: Draw = (c, w, h) => {
  card(c, w, h, '#d9b77a')
  text(c, 'Terms agreed', w / 2, h * 0.72, 62, '#f4e6c8', 600, 'center')
  c.strokeStyle = '#37e0b4'
  c.lineWidth = 22
  c.lineCap = c.lineJoin = 'round'
  c.beginPath(); c.moveTo(w * 0.4, h * 0.32); c.lineTo(w * 0.47, h * 0.46); c.lineTo(w * 0.61, h * 0.18); c.stroke()
}

function Samples() {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    ref.current.rotation.y = clock.elapsedTime * 0.35
    ref.current.children.forEach((c, i) => (c.position.y = Math.sin(clock.elapsedTime * 1.2 + i) * 0.12))
    const k = opened(1.2, 1.2) * (0.55 + 0.45 * during(0))
    ref.current.scale.setScalar(Math.max(0.01, k))
  })
  const at = (i: number): [number, number, number] => [Math.cos((i / 6) * Math.PI * 2) * 1.75, 0, Math.sin((i / 6) * Math.PI * 2) * 1.75]
  return (
    <group ref={ref} position={[0, 2.2, 0]}>
      <group position={at(0)}><B m={DM.green} s={[0.75, 0.75, 0.07]} /><B m={MAT.brass} s={[0.5, 0.08, 0.09]} r={[0, 0, 0.78]} /></group>
      <group position={at(1)}><B m={MAT.steel} s={[0.5, 0.07, 0.9]} p={[0, 0.24, 0]} /><B m={MAT.steel} s={[0.07, 0.5, 0.9]} /><B m={MAT.steel} s={[0.5, 0.07, 0.9]} p={[0, -0.24, 0]} /></group>
      <group position={at(2)}><B m={DM.concrete} s={[0.55, 0.8, 0.3]} /><B m={DM.teal} s={[0.56, 0.25, 0.31]} /></group>
      <group position={at(3)}><C m={MAT.brass} a={[0.07, 0.36, 0.32]} /><S m={DM.gold} a={0.17} p={[0, -0.18, 0]} /></group>
      <group position={at(4)}><B m={DM.oak} s={[0.6, 0.1, 0.6]} /><B m={DM.oak} s={[0.6, 0.6, 0.08]} p={[0, 0.33, -0.27]} />{[-0.24, 0.24].flatMap((x) => [-0.24, 0.24].map((z) => <B key={`${x}${z}`} m={DM.timber} s={[0.06, 0.45, 0.06]} p={[x, -0.25, z]} />))}</group>
      <group position={at(5)}><C m={MAT.steel} a={[0.1, 0.1, 0.6]} p={[0, -0.1, 0]} /><C m={MAT.steel} a={[0.08, 0.08, 0.5]} p={[0.2, 0.2, 0]} r={[0, 0, Math.PI / 2]} /><C m={MAT.steel} a={[0.07, 0.09, 0.2]} p={[0.43, 0.1, 0]} /></group>
    </group>
  )
}

export function ProcurementShow() {
  const lid = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!lid.current) return
    const k = opened(0.5, 1)
    lid.current.position.set(-k * 0.75, 0.95 - k * 0.1, 0)
    lid.current.rotation.z = k * 1.15
  })
  return (
    <group position={[1.2, 0.5, 6]} userData={DYNAMIC}>
      <B m={MAT.brass} s={[1.3, 0.9, 1.3]} p={[0, 0.45, 0]} />
      <B m={MAT.ribbonRed} s={[0.22, 0.92, 1.32]} p={[0, 0.45, 0]} />
      <B m={DM.gold} s={[1.1, 0.03, 1.1]} p={[0, 0.91, 0]} />
      <group ref={lid}>
        <B m={MAT.brass} s={[1.42, 0.2, 1.42]} />
        <B m={MAT.ribbonRed} s={[0.24, 0.22, 1.44]} />
      </group>
      <Samples />
      <Step i={0}>
        {['Tiles', 'Steel', 'Lighting'].map((s, i) => (
          <Float key={s} position={[-2 + i * 2, 4.1 + (i % 2) * 0.35, 0]} seed={i} amp={0.06}><Holo draw={label(s)} size={[1.7, 0.6]} /></Float>
        ))}
      </Step>
      <Step i={1}>
        {SUPPLIERS.map((s, i) => (
          <Float key={s} position={[-2.2 + i * 2.2, 4.1 + (i % 2) * 0.5, 0]} seed={i} amp={0.02}><Holo draw={label(s, '#00b9ae')} size={[1.9, 0.62]} /></Float>
        ))}
      </Step>
      <Links level={() => during(1)} color="#d9b77a" pairs={[[[0, 1.1, 0], [-2.2, 3.75, 0]], [[0, 1.1, 0], [0, 4.2, 0]], [[0, 1.1, 0], [2.2, 3.75, 0]]]} />
      <Step i={2}>
        {[0, 1, 2].map((i) => (
          <Float key={i} position={[-2 + i * 2, 3.9, i === 1 ? 0.5 : 0]} seed={i} amp={0.05}><Holo draw={quote(i)} size={[1.75, 2]} /></Float>
        ))}
      </Step>
      <Step i={3}>
        <Float position={[0, 3.9, 0.4]} amp={0.06}><Holo draw={deal} size={[3.2, 1.9]} res={768} /></Float>
      </Step>
    </group>
  )
}
