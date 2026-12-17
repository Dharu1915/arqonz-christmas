import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mulberry32 } from '../../lib/noise'
import { DYNAMIC } from '../train/parts'
import { B, C, card, DM, Float, Holo, MAT, Plinth, Step, text, type Draw } from './kit'
import { opened, show } from './showcase'

/** Every preview carries this sign in the world as well as in the panel. */
const soon: Draw = (c, w, h) => {
  card(c, w, h, '#d9b77a')
  text(c, 'COMING SOON', w / 2, h / 2, h * 0.4, '#f6e3bb', 700, 'center')
}
const Soon = ({ p }: { p: [number, number, number] }) => (
  <Float position={p} amp={0.08}>
    <Holo draw={soon} size={[4.6, 1.05]} res={768} />
  </Float>
)

/* ================= Agentic AI Automation ================= */

/** Communication centre: a ringed signal tower between two lit wings. */
export function AgenticBuilding() {
  return (
    <group position={[0, 0, -4]}>
      <C m={DM.slate} a={[8, 8.5, 0.6, 6]} p={[0, 0.3, 0]} cast />
      <C m={DM.white} a={[1.5, 2.6, 11, 6]} p={[0, 6, 0]} cast />
      {[2.6, 4.6, 6.6, 8.6].map((y, i) => (
        <C key={y} m={DM.cyan} a={[2.36 - i * 0.2, 2.4 - i * 0.2, 0.12, 6]} p={[0, y, 0]} />
      ))}
      <C m={DM.dome} a={[3.2, 2.2, 1.4, 12]} p={[0, 11.8, 0]} cast />
      <C m={DM.snow} a={[3.1, 3.2, 0.2, 12]} p={[0, 12.6, 0]} />
      <C m={MAT.steel} a={[0.05, 0.14, 4, 8]} p={[0, 14.6, 0]} />
      {[1, -1].map((sd) => (
        <group key={sd} position={[sd * 4.6, 0.6, 0.4]} rotation={[0, sd * -0.35, 0]}>
          <B m={DM.teal} s={[4.4, 3, 4]} p={[0, 1.5, 0]} cast />
          <B m={DM.snow} s={[4.6, 0.25, 4.2]} p={[0, 3.1, 0]} />
          {[-1.3, 0, 1.3].map((x) => (
            <B key={x} m={DM.warm} s={[0.9, 1.7, 0.05]} p={[x, 1.5, 2.02]} />
          ))}
          <B m={DM.turq} s={[4.4, 0.08, 0.08]} p={[0, 2.8, 2.02]} />
          {/* dish */}
          <group position={[sd * 0.7, 3.2, -0.4]} rotation={[-0.6, sd * 0.5, 0]}>
            <C m={MAT.steel} a={[0.07, 0.07, 1.2, 8]} p={[0, 0.5, 0]} />
            <mesh material={DM.snow} position={[0, 1.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <sphereGeometry args={[1.1, 20, 10, 0, Math.PI * 2, 0, 0.9]} />
            </mesh>
          </group>
        </group>
      ))}
      <Plinth p={[1.2, 0, 10]} />
    </group>
  )
}

export function AgenticAmbient() {
  const rings = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    rings.current?.children.forEach((r, i) => {
      const k = (clock.elapsedTime * 0.28 + i / 3) % 1
      r.scale.setScalar(1 + k * 4.5)
      ;((r as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.sin(k * Math.PI) * 0.6
    })
  })
  return (
    <>
      <group ref={rings} position={[0, 12.2, -4]} userData={DYNAMIC}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.8, 0.03, 6, 48]} />
            <meshBasicMaterial color="#5ff0e4" transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
          </mesh>
        ))}
      </group>
      <Soon p={[1.2, 6.9, 5]} />
    </>
  )
}

/** Chat-style card: lines alternate sides; `auto` lines are the assistant's. */
const chat =
  (title: string, edge: string, lines: [string, boolean][]): Draw =>
  (c, w, h) => {
    card(c, w, h, edge)
    text(c, title, 44, 64, 40)
    lines.forEach(([s, auto], i) => {
      c.font = `500 31px 'Ubuntu', sans-serif`
      const bw = Math.min(c.measureText(s).width + 56, w - 110)
      const x = auto ? w - bw - 40 : 40
      const y = 112 + i * 92
      c.fillStyle = auto ? 'rgba(0,185,174,0.4)' : 'rgba(255,255,255,0.14)'
      c.beginPath()
      c.roundRect(x, y, bw, 70, 24)
      c.fill()
      text(c, s, x + 28, y + 36, 31, '#f2fbfa', 500)
    })
  }
const voice: Draw = (c, w, h) => {
  card(c, w, h, '#5ff0e4')
  text(c, 'Voice call', 44, 64, 40)
  const r = mulberry32(9)
  for (let i = 0; i < 33; i++) {
    const a = (0.2 + r() * 0.8) * Math.sin((i / 32) * Math.PI) * h * 0.3
    c.fillStyle = i % 4 ? '#00b9ae' : '#d9b77a'
    c.fillRect(50 + (i * (w - 100)) / 33, h * 0.53 - a / 2, 11, Math.max(a, 8))
  }
  text(c, '“When can the team visit the site?”', w / 2, h * 0.86, 31, '#d5ebe8', 500, 'center')
}
const leads: Draw = (c, w, h) => {
  card(c, w, h, '#d9b77a')
  text(c, 'Lead engagement', 44, 64, 40)
  ;['New enquiry', 'In conversation', 'Ready to meet'].forEach((s, i) => {
    const y = 130 + i * 92
    c.fillStyle = ['rgba(255,255,255,0.16)', 'rgba(0,185,174,0.4)', 'rgba(217,183,122,0.5)'][i]
    c.beginPath()
    c.roundRect(44, y, (w - 88) * (1 - i * 0.2), 66, 18)
    c.fill()
    text(c, s, 72, y + 34, 32, '#ffffff', 500)
  })
}
const follow: Draw = (c, w, h) => {
  card(c, w, h, '#5ff0e4')
  text(c, 'Automated follow-ups', 44, 64, 40)
  ;['Day 1: thank you note', 'Day 3: gentle reminder', 'Day 7: invitation to talk'].forEach((s, i) => {
    const y = 160 + i * 88
    if (i < 2) {
      c.fillStyle = '#00b9ae'
      c.fillRect(66, y, 5, 88)
    }
    c.fillStyle = i === 2 ? '#d9b77a' : '#00b9ae'
    c.beginPath()
    c.arc(68, y, 15, 0, 7)
    c.fill()
    text(c, s, 108, y + 2, 32, '#f2fbfa', 500)
  })
}
const CHANNELS: Draw[] = [
  voice,
  chat('WhatsApp', '#5ff0e4', [['Is the sample ready?', false], ['Yes, shall I share photos?', true], ['Please do!', false]]),
  chat('Email', '#d9b77a', [['Subject: Villa renovation', false], ['Draft reply prepared', true], ['Waiting for your approval', true]]),
  leads,
  follow,
]

export function AgenticShow() {
  const core = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!core.current) return
    core.current.rotation.y = clock.elapsedTime * 0.6
    core.current.position.y = 1.2 + Math.sin(clock.elapsedTime * 1.4) * 0.06
    core.current.scale.setScalar(Math.max(0.01, opened(0.3, 1)))
  })
  return (
    <group position={[1.2, 0.5, 6]} userData={DYNAMIC}>
      <group ref={core}>
        <mesh material={DM.cyan}>
          <icosahedronGeometry args={[0.42, 1]} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} material={MAT.brass} rotation={[i * 1.05, i * 0.7, 0]}>
            <torusGeometry args={[0.75, 0.025, 8, 40]} />
          </mesh>
        ))}
      </group>
      {CHANNELS.map((draw, i) => (
        <Step key={i} i={i}>
          <Float position={[0, 3.7, 0.2]} amp={0.05} seed={i}>
            <Holo draw={draw} size={[3.9, 2.6]} res={640} />
          </Float>
        </Step>
      ))}
    </group>
  )
}

/* ================= Land Intelligence ================= */

/** Survey pavilion: folded roof on slim legs, flanked by survey masts and a relief map. */
export function LandBuilding() {
  return (
    <group position={[0, 0, -4]}>
      <B m={DM.stone} s={[14, 0.4, 9]} p={[0, 0.2, 0]} />
      <B m={DM.dome} s={[9.6, 3.6, 5]} p={[0, 2.2, -0.6]} cast />
      {[-3.6, -1.2, 1.2, 3.6].map((x, i) => (
        <B key={x} m={i % 2 ? DM.warmDim : DM.warm} s={[1.7, 2.3, 0.05]} p={[x, 2, 1.93]} />
      ))}
      {[-1, 1].map((sd) => (
        <group key={sd} position={[sd * 3.6, 5, 0]} rotation={[0, 0, sd * 0.28]}>
          <B m={DM.oak} s={[7.6, 0.2, 8]} cast />
          <B m={DM.snow} s={[7.5, 0.18, 7.9]} p={[0, 0.18, 0]} />
        </group>
      ))}
      {[-6.4, 6.4].flatMap((x) => [-3.4, 3.4].map((z) => <C key={`${x}${z}`} m={MAT.brass} a={[0.09, 0.09, 5.6, 8]} p={[x, 3, z]} />))}
      {[-7.6, -6].map((x, i) => (
        <group key={x} position={[x, 0, 8 - i * 1.6]}>
          {[0, 2.1, 4.2].map((a) => (
            <C key={a} m={DM.oak} a={[0.04, 0.05, 1.7, 6]} p={[Math.cos(a) * 0.35, 0.8, Math.sin(a) * 0.35]} r={[Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4]} />
          ))}
          <B m={MAT.brass} s={[0.32, 0.36, 0.45]} p={[0, 1.75, 0]} />
          <C m={DM.cyan} a={[0.1, 0.1, 0.06, 12]} p={[0, 1.75, 0.25]} r={[Math.PI / 2, 0, 0]} />
        </group>
      ))}
      <Plinth p={[1.2, 0, 10]} r={2.6} />
    </group>
  )
}

export const LandAmbient = () => <Soon p={[1.2, 7, 5]} />

const N = 36
const SIZE = 4.2
const height = (x: number, z: number) => 0.42 + 0.34 * Math.sin(x * 1.25 + 0.6) * Math.cos(z * 1.5) + 0.2 * Math.sin(x * 2.4 - z * 1.3)
/** Invented plots: [x, z, width, depth] on the relief. */
const PLOTS: [number, number, number, number][] = [
  [-1.35, -1.1, 1.1, 1.2],
  [0.05, -1.2, 1.3, 1],
  [1.4, -0.9, 0.9, 1.5],
  [-1.3, 0.55, 1.2, 1.4],
  [0.1, 0.4, 1.2, 1.5],
  [1.4, 1, 0.9, 1.4],
]

/** A living relief map: plots, contours, outlines, data columns, then beacons. */
export function LandShow() {
  const root = useRef<THREE.Group>(null)
  const groups = useRef<(THREE.Group | null)[]>([])
  const terrain = useMemo(() => {
    const g = new THREE.PlaneGeometry(SIZE, SIZE, N, N)
    g.rotateX(-Math.PI / 2)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)))
    g.computeVertexNormals()
    return g
  }, [])
  const mats = useMemo(() => {
    const glow = (color: string) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })
    return { ground: new THREE.MeshStandardMaterial({ color: '#0d4a47', roughness: 0.7, flatShading: true }), wire: new THREE.MeshBasicMaterial({ color: '#37e0d4', wireframe: true, transparent: true, opacity: 0.1, depthWrite: false, fog: false }), fill: PLOTS.map((_, i) => glow(i % 2 ? '#299474' : '#00b9ae')), line: glow('#ffd27a') }
  }, [])
  // plots draped over the relief, as fills and as outlines
  const drape = useMemo(
    () =>
      PLOTS.map(([x, z, w, d]) => {
        const fill = new THREE.PlaneGeometry(w, d, 8, 8)
        fill.rotateX(-Math.PI / 2)
        fill.translate(x, 0, z)
        const p = fill.attributes.position
        for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)) + 0.05)
        const pts: THREE.Vector3[] = []
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]
        for (let c = 0; c < 4; c++)
          for (let k = 0; k < 8; k++) {
            const px = x + (THREE.MathUtils.lerp(corners[c][0], corners[c + 1][0], k / 8) * w) / 2
            const pz = z + (THREE.MathUtils.lerp(corners[c][1], corners[c + 1][1], k / 8) * d) / 2
            pts.push(new THREE.Vector3(px, height(px, pz) + 0.09, pz))
          }
        return { fill, edge: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 64, 0.022, 5, true) }
      }),
    [],
  )
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime
    const k = opened(0.3, 1.2)
    const e = 1 - Math.exp(-Math.min(delta, 0.05) * 4)
    const at = show.step
    if (root.current) {
      root.current.rotation.y = -0.5 + Math.sin(t * 0.25) * 0.3
      root.current.scale.set(k + 0.001, k * (at >= 1 ? 1.15 : 1) + 0.001, k + 0.001)
    }
    mats.fill.forEach((m, i) => (m.opacity += ((at === 0 ? 0.5 + 0.25 * Math.sin(t * 2 + i) : at === 4 && (i === 1 || i === 4) ? 0.75 : 0.14) - m.opacity) * e))
    mats.wire.opacity += ((at === 1 ? 0.65 : 0.08) - mats.wire.opacity) * e
    mats.line.opacity += ((at >= 2 ? 1 : 0.12) - mats.line.opacity) * e
    groups.current.forEach((g, i) => {
      if (!g) return
      const s = THREE.MathUtils.lerp(g.scale.y, at === i + 3 ? 1 : 0.001, e)
      g.scale.y = s
      g.visible = s > 0.01
    })
  })
  return (
    <group ref={root} position={[1.2, 1, 6]} userData={DYNAMIC}>
      <B m={DM.slate} s={[SIZE + 0.2, 0.25, SIZE + 0.2]} p={[0, -0.22, 0]} />
      <mesh geometry={terrain} material={mats.ground} />
      <mesh geometry={terrain} material={mats.wire} position={[0, 0.02, 0]} />
      {drape.map((d, i) => (
        <group key={i}>
          <mesh geometry={d.fill} material={mats.fill[i]} renderOrder={8} />
          <mesh geometry={d.edge} material={mats.line} renderOrder={9} />
        </group>
      ))}
      {/* spatial data: columns of light */}
      <group
        ref={(g) => {
          groups.current[0] = g
        }}
      >
        {Array.from({ length: 25 }, (_, i) => {
          const x = -1.7 + (i % 5) * 0.85
          const z = -1.7 + Math.floor(i / 5) * 0.85
          const h = 0.35 + height(x * 1.6, z) * 1.1
          return <B key={i} m={i % 4 ? DM.turq : DM.gold} s={[0.16, h, 0.16]} p={[x, height(x, z) + h / 2, z]} />
        })}
      </group>
      {/* opportunity beacons */}
      <group
        ref={(g) => {
          groups.current[1] = g
        }}
      >
        {[PLOTS[1], PLOTS[4]].map(([x, z]) => (
          <group key={z} position={[x, height(x, z), z]}>
            <C m={DM.gold} a={[0.03, 0.03, 1.6, 8]} p={[0, 0.8, 0]} />
            <mesh material={DM.gold} position={[0, 1.8, 0]}>
              <octahedronGeometry args={[0.24, 0]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}
