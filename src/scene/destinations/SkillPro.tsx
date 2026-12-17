import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { BULB_COLORS, DYNAMIC, FairyLights, stringAlong } from '../train/parts'
import { B, C, card, DM, Float, Gable, Holo, Links, MAT, Person, Plinth, S, Step, text, type Draw } from './kit'
import { during, opened } from './showcase'

function Cottage({ p, yaw, w = 4, d = 3.4, h = 2.6, wall = DM.plaster }: { p: [number, number, number]; yaw: number; w?: number; d?: number; h?: number; wall?: THREE.Material }) {
  return (
    <group position={p} rotation={[0, yaw, 0]}>
      <B m={wall} s={[w, h, d]} p={[0, h / 2, 0]} cast />
      {[-w / 2, 0, w / 2].map((x) => (
        <B key={x} m={DM.timber} s={[0.16, h, 0.1]} p={[x, h / 2, d / 2 + 0.03]} />
      ))}
      {[0.08, h - 0.08].map((y) => (
        <B key={y} m={DM.timber} s={[w, 0.16, 0.1]} p={[0, y, d / 2 + 0.03]} />
      ))}
      <B m={DM.warm} s={[w * 0.28, 0.95, 0.06]} p={[-w * 0.25, h * 0.55, d / 2 + 0.04]} />
      <B m={DM.teal} s={[0.8, 1.6, 0.08]} p={[w * 0.24, 0.8, d / 2 + 0.05]} />
      {[1, -1].map((sd) => (
        <B key={sd} m={DM.warm} s={[0.06, 0.9, 1]} p={[sd * (w / 2 + 0.02), h * 0.55, 0]} />
      ))}
      <Gable w={w} d={d} h={1.9} p={[0, h, 0]} />
      <B m={DM.stone} s={[0.5, 1.6, 0.5]} p={[w * 0.28, h + 1.5, -0.5]} />
    </group>
  )
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const BUNTING = stringAlong([V(-10, 4.6, 1), V(-5, 4.3, 3), V(0, 4.9, 1.5), V(5, 4.3, 3), V(10, 4.6, 1)], 0.5, 0.6)

/** Open-fronted classroom ringed by cottages, with people, bunting and a job board. */
export function SkillProBuilding() {
  return (
    <>
      <group position={[0, 0, -3]}>
        <B m={DM.oak} s={[7.6, 0.25, 5]} p={[0, 0.12, 0]} />
        <B m={DM.plaster} s={[7.4, 3.3, 0.2]} p={[0, 1.8, -2.4]} cast />
        {[1, -1].map((sd) => (
          <B key={sd} m={DM.plaster} s={[0.2, 3.3, 4.8]} p={[sd * 3.7, 1.8, 0]} cast />
        ))}
        {[-3.7, -1.25, 1.25, 3.7].map((x) => (
          <B key={x} m={DM.timber} s={[0.2, 3.3, 0.2]} p={[x, 1.8, 2.4]} />
        ))}
        <B m={DM.timber} s={[7.6, 0.24, 0.24]} p={[0, 3.4, 2.4]} />
        <Gable w={7.6} d={5.2} h={2.7} p={[0, 3.45, 0]} />
        <B m={DM.slate} s={[3.6, 1.6, 0.08]} p={[0, 2.1, -2.25]} />
        <B m={DM.white} s={[1.3, 0.04, 0.02]} p={[-0.7, 2.4, -2.2]} />
        <B m={DM.white} s={[0.9, 0.04, 0.02]} p={[-0.9, 2.1, -2.2]} />
        <B m={DM.turq} s={[0.9, 0.7, 0.02]} p={[1, 2.1, -2.2]} />
        {[-2.9, 2.9].map((x) => (
          <B key={x} m={DM.warm} s={[1, 1.3, 0.05]} p={[x, 2.2, -2.27]} />
        ))}
        {[-2, 0, 2].map((x) => (
          <group key={x} position={[x, 0.25, 0.6]}>
            <B m={DM.oak} s={[1.3, 0.08, 0.6]} p={[0, 0.75, 0]} />
            <B m={DM.timber} s={[1.1, 0.7, 0.06]} p={[0, 0.37, -0.2]} />
            <Person p={[0, 0, 0.75]} yaw={Math.PI} coat={x ? DM.teal : DM.clay} hat={x ? MAT.brass : undefined} />
          </group>
        ))}
        <Person p={[1.9, 0.25, -1.5]} yaw={-0.4} coat={DM.navy} hat={DM.white} />
        <S m={DM.gold} a={0.18} p={[0, 3, 0.4]} />
      </group>
      <Cottage p={[-8.2, 0, -2.6]} yaw={0.55} />
      <Cottage p={[8.4, 0, -2.4]} yaw={-0.55} wall={DM.clay} />
      <Cottage p={[-5.6, 0, -9]} yaw={0.2} w={4.6} h={3.4} wall={DM.white} />
      <Cottage p={[5.4, 0, -9.2]} yaw={-0.25} w={4.4} h={3} />
      <Cottage p={[-10.6, 0, 4]} yaw={1.1} w={3.6} h={2.3} wall={DM.clay} />
      <FairyLights points={BUNTING} palette={BULB_COLORS.warm} size={0.65} seed={81} />
      {/* architect, engineers and skilled workers in the square */}
      <Person p={[-4.4, 0, 4.2]} yaw={0.6} coat={DM.navy} />
      <Person p={[-3.4, 0, 4.7]} yaw={-0.7} coat={DM.hiVis} hat={DM.white} />
      <Person p={[-6.6, 0, 6.6]} yaw={0.9} coat={DM.green} hat={MAT.brass} />
      <Person p={[6.9, 0, 3.4]} yaw={-0.6} coat={DM.hiVis} hat={MAT.brass} />
      <group position={[-7.4, 0, 8]} rotation={[0, 0.45, 0]}>
        {[-1.15, 1.15].map((x) => (
          <C key={x} m={DM.timber} a={[0.07, 0.07, 2.7, 8]} p={[x, 1.35, 0]} />
        ))}
        <B m={DM.slate} s={[2.5, 1.5, 0.1]} p={[0, 1.8, 0]} cast />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <B key={i} m={i % 4 === 0 ? DM.gold : DM.turq} s={[0.62, 0.5, 0.03]} p={[-0.76 + (i % 3) * 0.76, 2.1 - Math.floor(i / 3) * 0.62, 0.07]} />
        ))}
        <B m={DM.snow} s={[2.8, 0.14, 0.4]} p={[0, 2.65, 0]} />
      </group>
      <Plinth />
    </>
  )
}

const ROLES = ['Learner', 'Architect', 'Site engineer', 'Skilled mason', 'Employer']
const COATS = ['#299474', '#1d6f9a', '#e8842a', '#b5573a', '#d9b77a']
const BADGE = [DM.green, DM.turq, DM.hiVis, DM.clay, DM.gold]

const profile =
  (i: number): Draw =>
  (c, w, h) => {
    card(c, w, h, i === 4 ? '#d9b77a' : '#ffb466')
    const disc = (x: number, y: number, r: number, a0 = 0, a1 = 7) => {
      c.beginPath()
      c.arc(x, y, r, a0, a1)
      c.fill()
    }
    c.fillStyle = COATS[i]
    disc(w / 2, h * 0.33, w * 0.2)
    c.fillStyle = '#f3e7d2'
    disc(w / 2, h * 0.29, w * 0.075)
    disc(w / 2, h * 0.45, w * 0.13, Math.PI, 0)
    text(c, ROLES[i], w / 2, h * 0.64, w * 0.125, '#fff4de', 600, 'center')
    c.fillStyle = 'rgba(255,255,255,0.2)'
    c.fillRect(w * 0.2, h * 0.75, w * 0.6, 12)
    c.fillRect(w * 0.28, h * 0.83, w * 0.44, 12)
  }
const sign =
  (s: string): Draw =>
  (c, w, h) => {
    card(c, w, h, '#ffb466')
    text(c, s, w / 2, h / 2, h * 0.34, '#fff4de', 600, 'center')
  }
const NODES: [number, number, number][] = [
  [-2.1, 3, 0.2],
  [0, 5, 0],
  [2.1, 3, 0.2],
]

/** Gift opens → badges fly out → profiles → learners, professionals and employers connect. */
export function SkillProShow() {
  const lid = useRef<THREE.Group>(null)
  const badges = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const k = opened(0.5, 1)
    if (lid.current) {
      lid.current.position.set(k * 0.7, 0.9 - k * 0.05, 0)
      lid.current.rotation.z = -k * 1.15
    }
    if (badges.current) {
      const up = opened(1, 1.4)
      const on = during(0)
      badges.current.visible = on > 0.01
      badges.current.children.forEach((b, i) => {
        const a = (i - 2) * 0.5
        b.position.set(Math.sin(a) * 2.6 * up, 1 + up * (Math.cos(a) * 2.5 - 0.3) + Math.sin(clock.elapsedTime + i) * 0.06, 0)
        b.rotation.y = Math.sin(clock.elapsedTime * 0.9 + i) * 0.9
        b.scale.setScalar(Math.max(0.01, up * on))
      })
    }
  })
  return (
    <group position={[1.2, 0.5, 6]} userData={DYNAMIC}>
      <B m={MAT.red} s={[1.2, 0.85, 1.2]} p={[0, 0.42, 0]} />
      <B m={MAT.brass} s={[0.2, 0.87, 1.22]} p={[0, 0.42, 0]} />
      <B m={DM.gold} s={[1, 0.03, 1]} p={[0, 0.86, 0]} />
      <group ref={lid}>
        <B m={MAT.red} s={[1.32, 0.2, 1.32]} />
        <B m={MAT.brass} s={[0.22, 0.22, 1.34]} />
      </group>
      <group ref={badges}>
        {ROLES.map((r, i) => (
          <group key={r}>
            <C m={MAT.brass} a={[0.42, 0.42, 0.08, 6]} r={[Math.PI / 2, 0, 0]} />
            <C m={BADGE[i]} a={[0.3, 0.3, 0.1, 24]} r={[Math.PI / 2, 0, 0]} />
            {[1, -1].map((sd) => (
              <B key={sd} m={MAT.ribbonRed} s={[0.14, 0.4, 0.03]} p={[sd * 0.12, -0.5, 0]} r={[0, 0, sd * 0.2]} />
            ))}
          </group>
        ))}
      </group>
      <Step i={1}>
        {ROLES.map((r, i) => (
          <Float key={r} position={[(i - 2) * 1.12, 3 + Math.cos((i - 2) * 0.6) * 0.7, i === 2 ? 0.5 : 0.1 * i]} seed={i} amp={0.07}>
            <Holo draw={profile(i)} size={[1.15, 1.6]} res={400} />
          </Float>
        ))}
      </Step>
      <Links
        level={() => during(2)}
        color="#ffb466"
        pairs={[
          [NODES[0], NODES[1]],
          [NODES[1], NODES[2]],
          [NODES[2], NODES[0]],
        ]}
      />
      <Step i={2}>
        {['Learners', 'Professionals', 'Employers'].map((s, i) => (
          <group key={s} position={NODES[i]}>
            <Holo draw={sign(s)} size={[2, 0.72]} position={[0, 0, 0.15]} />
          </group>
        ))}
      </Step>
    </group>
  )
}
