import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { B, C, card, DM, Float, Holo, MAT, Plinth, text, type Draw } from './kit'
import { opened, since } from './showcase'
import { DYNAMIC } from '../train/parts'

/** Footprint walls shared by the drawn plan and the 3D model: [x, z, width, depth] in metres. */
const WALLS: [number, number, number, number][] = [
  [0, -1.3, 4, 0.1], [0, 1.3, 1.6, 0.1], [-1.75, 1.3, 0.5, 0.1], [1.75, 1.3, 0.5, 0.1],
  [-2, 0, 0.1, 2.7], [2, 0, 0.1, 2.7], [-0.4, -0.65, 0.08, 1.3], [0.95, 0.1, 2.1, 0.08],
]

const plan: Draw = (c, w, h) => {
  c.fillStyle = 'rgba(0,70,92,0.92)'
  c.fillRect(0, 0, w, h)
  c.strokeStyle = 'rgba(160,240,240,0.16)'
  c.lineWidth = 2
  for (let i = 0; i <= 20; i++) {
    c.beginPath(); c.moveTo((i * w) / 20, 0); c.lineTo((i * w) / 20, h); c.stroke()
    if (i <= 14) { c.beginPath(); c.moveTo(0, (i * h) / 14); c.lineTo(w, (i * h) / 14); c.stroke() }
  }
  const k = w / 5
  c.fillStyle = '#d6fbf7'
  for (const [x, z, ww, d] of WALLS) c.fillRect(w / 2 + (x - ww / 2) * k, h / 2 + (z - d / 2) * k, Math.max(ww * k, 7), Math.max(d * k, 7))
  c.strokeStyle = '#d6fbf7'
  c.lineWidth = 3
  c.beginPath(); c.arc(w / 2 - 0.8 * k, h / 2 + 1.3 * k, 0.7 * k, -Math.PI / 2, 0); c.stroke()
  for (const [s, x, z] of [['LIVING', -1.2, 0.6], ['STUDIO', 0.9, -0.6], ['KITCHEN', 0.95, 0.7]] as const) text(c, s, w / 2 + x * k, h / 2 + z * k, 24, '#a8efe8', 500, 'center')
}

function elevation(kind: number): Draw {
  return (c, w, h) => {
    card(c, w, h, '#4fd8cf')
    c.strokeStyle = '#bff5f0'
    c.lineWidth = 4
    const base = h * 0.78
    c.beginPath(); c.moveTo(w * 0.08, base); c.lineTo(w * 0.92, base); c.stroke()
    if (kind === 0) {
      c.strokeRect(w * 0.2, h * 0.4, w * 0.42, base - h * 0.4)
      c.strokeRect(w * 0.36, h * 0.22, w * 0.46, h * 0.18)
      for (let i = 0; i < 5; i++) c.strokeRect(w * (0.23 + i * 0.075), h * 0.48, w * 0.05, h * 0.2)
    } else if (kind === 1) {
      c.beginPath(); c.moveTo(w * 0.18, h * 0.45); c.lineTo(w * 0.5, h * 0.18); c.lineTo(w * 0.82, h * 0.45); c.stroke()
      c.strokeRect(w * 0.22, h * 0.45, w * 0.56, base - h * 0.45)
      c.strokeRect(w * 0.44, h * 0.56, w * 0.12, base - h * 0.56)
    } else {
      const cols = ['#d9b77a', '#299474', '#b5573a', '#8b9498', '#4a2f1f', '#e8eef0']
      cols.forEach((col, i) => { c.fillStyle = col; c.fillRect(w * (0.12 + (i % 3) * 0.27), h * (0.16 + Math.floor(i / 3) * 0.33), w * 0.22, h * 0.27) })
    }
  }
}

export function DesignIQBuilding() {
  return (
    <group position={[0, 0, -4]}>
      {/* stacked, cantilevered glass volumes */}
      <B m={DM.white} s={[14, 0.35, 8]} p={[0, 0.2, 0]} cast />
      <B m={DM.glass} s={[11, 3.2, 6]} p={[-0.6, 2, 0]} cast />
      <B m={DM.white} s={[12.4, 0.4, 7.2]} p={[-0.4, 3.8, 0]} cast />
      <B m={DM.glass} s={[9, 3, 6.2]} p={[2, 5.5, 0.9]} cast />
      <B m={DM.white} s={[10, 0.4, 7.6]} p={[2, 7.2, 0.9]} cast />
      <B m={DM.snow} s={[9.8, 0.22, 7.4]} p={[2, 7.5, 0.9]} />
      <B m={DM.snow} s={[3.6, 0.2, 6.8]} p={[-4.7, 4.1, 0]} />
      <B m={DM.glass} s={[4, 2.4, 4]} p={[-2.2, 5.2, -1]} />
      <B m={DM.snow} s={[4.3, 0.25, 4.3]} p={[-2.2, 6.5, -1]} />
      <B m={DM.slate} s={[2.6, 9.6, 2.4]} p={[-5.4, 4.8, -2.4]} cast />
      <B m={DM.snow} s={[2.7, 0.25, 2.5]} p={[-5.4, 9.7, -2.4]} />
      {/* mullions, light lines */}
      {Array.from({ length: 12 }, (_, i) => (
        <B key={i} m={MAT.iron} s={[0.07, 3.2, 0.1]} p={[-6.1 + i, 2, 3.03]} />
      ))}
      {Array.from({ length: 10 }, (_, i) => (
        <B key={i} m={MAT.iron} s={[0.07, 3, 0.1]} p={[-2.5 + i, 5.5, 4.03]} />
      ))}
      <B m={DM.turq} s={[12.4, 0.08, 0.08]} p={[-0.4, 3.62, 3.6]} />
      <B m={DM.turq} s={[10, 0.08, 0.08]} p={[2, 7.02, 4.7]} />
      <B m={DM.turq} s={[0.1, 9, 0.1]} p={[-4.1, 4.6, -1.15]} />
      {/* lit rooms behind the glass */}
      {[-4.6, -2, 0.6, 3.2].map((x, i) => (
        <B key={x} m={i % 2 ? DM.warmDim : DM.warm} s={[1.9, 1.9, 0.05]} p={[x, 2, 3.02]} />
      ))}
      {[-0.4, 2.4, 5.1].map((x, i) => (
        <B key={x} m={i % 2 ? DM.warm : DM.warmDim} s={[2, 1.7, 0.05]} p={[x, 5.5, 4.02]} />
      ))}
      {/* blueprint tables with models */}
      {[-6.2, -3.6].map((x, i) => (
        <group key={x} position={[x, 0, 7.2 + i * 1.6]}>
          <B m={DM.oak} s={[2.1, 0.1, 1.2]} p={[0, 1, 0]} cast />
          {[[0.9, 0.5], [-0.9, 0.5], [0.9, -0.5], [-0.9, -0.5]].map(([a, b]) => (
            <B key={`${a}${b}`} m={MAT.iron} s={[0.07, 1, 0.07]} p={[a, 0.5, b]} />
          ))}
          <B m={DM.turq} s={[1.3, 0.02, 0.8]} p={[-0.2, 1.07, 0]} />
          <B m={DM.white} s={[0.4, 0.35, 0.35]} p={[0.7, 1.22, 0.1]} />
          <B m={DM.white} s={[0.25, 0.6, 0.25]} p={[0.65, 1.35, -0.25]} />
          <C m={DM.oak} a={[0.06, 0.06, 1]} p={[-0.6, 1.12, -0.48]} r={[0, 0, Math.PI / 2]} />
        </group>
      ))}
      <Plinth p={[1.2, 0, 10]} r={2.6} />
    </group>
  )
}

export function DesignIQAmbient() {
  return (
    <>
      <Float position={[-5.4, 5.3, 4.6]} seed={1}><Holo draw={elevation(0)} size={[2.6, 1.8]} /></Float>
      <Float position={[6.6, 5.2, 2.4]} seed={2}><Holo draw={elevation(1)} size={[2.4, 1.7]} rotation={[0, -0.35, 0]} /></Float>
      <Float position={[-6.8, 3.1, 5.6]} seed={3}><Holo draw={elevation(2)} size={[1.7, 1.3]} rotation={[0, 0.3, 0]} /></Float>
    </>
  )
}

/** Blueprint unfolds → walls rise from its lines → finished, furnished home. */
export function DesignIQShow() {
  const root = useRef<THREE.Group>(null)
  const sheet = useRef<THREE.Group>(null)
  const walls = useRef<THREE.Group>(null)
  const roof = useRef<THREE.Group>(null)
  const inside = useRef<THREE.Group>(null)
  const ghost = useMemo(() => new THREE.MeshStandardMaterial({ color: '#0b5c60', emissive: new THREE.Color('#00b9ae'), emissiveIntensity: 0.4, roughness: 0.4 }), [])
  const finish = useMemo(() => ({ ghost: new THREE.Color('#0b5c60'), solid: new THREE.Color('#e4dccb') }), [])
  useFrame(({ clock }) => {
    const rise = since(1)
    const done = since(2)
    if (root.current) root.current.rotation.y = -0.35 + Math.sin(clock.elapsedTime * 0.3) * 0.35
    if (sheet.current) sheet.current.scale.set(Math.max(0.02, opened()), 1, 1)
    if (walls.current) {
      walls.current.visible = rise > 0.01
      walls.current.scale.y = Math.max(0.01, rise)
    }
    ghost.emissiveIntensity = 0.4 * (1 - done)
    ghost.color.lerpColors(finish.ghost, finish.solid, done)
    if (roof.current) {
      roof.current.visible = done > 0.01
      roof.current.position.y = 1.32 + (1 - done) * 2.2
      roof.current.scale.setScalar(Math.max(0.01, done))
    }
    if (inside.current) {
      inside.current.visible = done > 0.01
      inside.current.scale.setScalar(Math.max(0.01, done))
    }
  })
  return (
    <group position={[1.2, 1.15, 6]} rotation={[0.3, 0, 0]} userData={DYNAMIC}>
      <group ref={root}>
        <group ref={sheet}>
          <Holo draw={plan} size={[5, 3.5]} res={1024} rotation={[-Math.PI / 2, 0, 0]} />
        </group>
        <group ref={walls}>
          {WALLS.map(([x, z, w, d], i) => (
            <mesh key={i} material={ghost} position={[x, 0.65, z]}>
              <boxGeometry args={[w, 1.3, d]} />
            </mesh>
          ))}
        </group>
        <group ref={inside}>
          <B m={DM.oak} s={[3.9, 0.04, 2.5]} p={[0, 0.03, 0]} />
          <B m={DM.teal} s={[1, 0.28, 0.45]} p={[-1.3, 0.2, 0.5]} />
          <B m={DM.teal} s={[1, 0.3, 0.12]} p={[-1.3, 0.4, 0.7]} />
          <B m={MAT.brass} s={[0.5, 0.05, 0.3]} p={[-1.2, 0.22, 0]} />
          <B m={DM.white} s={[1.3, 0.45, 0.35]} p={[1.2, 0.25, 0.4]} />
          <B m={DM.oak} s={[0.9, 0.05, 0.5]} p={[0.8, 0.4, -0.7]} />
          <B m={DM.warm} s={[1.4, 0.7, 0.03]} p={[-1.1, 0.75, -1.36]} />
          <B m={DM.warm} s={[1.5, 0.7, 0.03]} p={[1.0, 0.75, -1.36]} />
          <B m={DM.warm} s={[0.03, 0.7, 1.4]} p={[-2.06, 0.75, 0]} />
          <B m={DM.warm} s={[0.03, 0.7, 1.4]} p={[2.06, 0.75, 0]} />
          <B m={DM.warm} s={[0.7, 0.8, 0.03]} p={[1.15, 0.7, 1.33]} />
        </group>
        {/* roof stops short at the front so the interior stays visible */}
        <group ref={roof}>
          <B m={DM.slate} s={[4.5, 0.1, 1.9]} p={[0, 0.05, -0.65]} />
          <B m={DM.snow} s={[4.4, 0.1, 1.8]} p={[0, 0.14, -0.65]} />
          <B m={DM.slate} s={[1.6, 0.6, 1.2]} p={[-1, 0.4, -0.8]} />
          <B m={DM.warm} s={[1.2, 0.35, 0.03]} p={[-1, 0.42, -0.19]} />
        </group>
      </group>
    </group>
  )
}
