import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mulberry32, simplex2 } from '../../lib/noise'
import { softBox } from '../look'
import { stage } from '../director/director'
import { STATION_STOP_S } from '../world'
import { HeadlampFX, MarkerLamp } from './HeadlampFX'
import { MAT } from './materials'
import { BULB_COLORS, FairyLights, garlandGeometry, DYNAMIC, stringAlong, Wheel } from './parts'
import { train, WHEEL_X } from './trainState'

/**
 * Procedural vintage Christmas steam locomotive (≈ 12.4 m, 4.7 m tall).
 * Local frame: +Z = forward, y = 0 at rail head, origin at body centre.
 * Production swap: a GLB with the same frame can replace the body while
 * keeping these rods, lights, smoke anchors and Santa's cab mount.
 */

export const LOCO = {
  boilerY: 2.62,
  boilerR: 0.98,
  driverR: 0.8,
  crank: 0.34,
  drivers: [2.0, 0.3, -1.4],
  pilotZ: 4.3,
  pilotR: 0.42,
  trailZ: -3.9,
  trailR: 0.5,
  cylZ: 3.65,
  cylY: 1.05,
  chimneyZ: 4.35,
  cab: { z0: -1.3, z1: -4.4, floor: 1.62, roof: 4.02, halfW: 1.36 },
  santaMount: new THREE.Vector3(-0.72, 1.62, -2.75),
}

/** World-space anchors other systems need (smoke, camera framing). */
export const locoAnchors = {
  chimney: new THREE.Vector3(),
  cylinderL: new THREE.Vector3(),
  cylinderR: new THREE.Vector3(),
  cab: new THREE.Vector3(),
  front: new THREE.Vector3(),
  ready: false,
}

function lathe(profile: [number, number][], segments = 32) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments)
}

/** Bumpy evergreen ring for the smokebox wreath. */
function wreathGeometry(R: number, r: number) {
  const g = new THREE.TorusGeometry(R, r, 14, 72)
  const p = g.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const n = simplex2(v.x * 7, v.y * 7 + v.z * 5) * 0.24
    const ang = Math.atan2(v.y, v.x)
    const cx = Math.cos(ang) * R
    const cy = Math.sin(ang) * R
    v.set(cx + (v.x - cx) * (1 + n), cy + (v.y - cy) * (1 + n), v.z * (1 + n))
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

function cowcatcherGeometry() {
  const bars: THREE.BufferGeometry[] = []
  for (let i = 0; i < 8; i++) {
    const x = -1.25 + i * 0.357
    const b = softBox(0.12, 0.95, 0.12, 0.05)
    b.rotateX(-0.62)
    b.rotateY(-x * 0.32)
    b.translate(x * (0.82 + 0.18 * (1 - Math.abs(x) / 1.25)), 0.5, 6.22 - Math.abs(x) * 0.18)
    bars.push(b.toNonIndexed())
  }
  const top = softBox(2.9, 0.18, 0.2, 0.08)
  top.translate(0, 0.9, 5.95)
  bars.push(top.toNonIndexed())
  return mergeGeometries(bars)!
}

/** Cab roof: a shallow arch section swept along Z. */
function archGeometry(radius: number, halfWidth: number, length: number, thickness = 0) {
  const theta = Math.asin(halfWidth / radius)
  const g = new THREE.CylinderGeometry(radius + thickness, radius + thickness, length, 24, 1, true, -theta, theta * 2)
  g.rotateX(-Math.PI / 2)
  g.translate(0, -radius, 0)
  return g
}

/** Cab front wall whose top follows the arch of the roof. */
function cabFrontGeometry(halfW: number, height: number) {
  const a = Math.asin(halfW / 3.2)
  const s = new THREE.Shape()
  s.moveTo(-halfW, 0)
  s.lineTo(halfW, 0)
  s.absarc(0, height - 3.2, 3.2, Math.PI / 2 - a, Math.PI / 2 + a, false)
  s.closePath()
  return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false, curveSegments: 16 })
}

function Rods({ side }: { side: 1 | -1 }) {
  const coupling = useRef<THREE.Mesh>(null)
  const main = useRef<THREE.Mesh>(null)
  const piston = useRef<THREE.Mesh>(null)
  const crosshead = useRef<THREE.Mesh>(null)
  const x = side * (WHEEL_X + 0.2)
  const phase = side === 1 ? 0 : Math.PI / 2 // real locos quarter their cranks

  useFrame(() => {
    const th = train.distance / LOCO.driverR + phase
    const cy = LOCO.driverR + LOCO.crank * Math.cos(th)
    const cz = LOCO.crank * Math.sin(th)
    if (coupling.current) coupling.current.position.set(x, cy, (LOCO.drivers[0] + LOCO.drivers[2]) / 2 + cz)
    // main rod: middle driver crank pin → crosshead sliding on the cylinder axis
    const pinZ = LOCO.drivers[1] + cz
    const dy = LOCO.cylY - cy
    const len = 2.25
    const xz = pinZ + Math.sqrt(Math.max(0.01, len * len - dy * dy))
    if (main.current) {
      main.current.position.set(x + side * 0.07, (cy + LOCO.cylY) / 2, (pinZ + xz) / 2)
      main.current.rotation.x = Math.atan2(-dy, xz - pinZ)
    }
    if (crosshead.current) crosshead.current.position.set(x + side * 0.07, LOCO.cylY, xz)
    if (piston.current) {
      const start = xz
      const end = LOCO.cylZ - 0.6
      piston.current.position.set(x + side * 0.07, LOCO.cylY, (start + end) / 2)
      piston.current.scale.z = Math.max(0.05, end - start)
    }
  })

  return (
    <group userData={DYNAMIC}>
      <mesh ref={coupling} material={MAT.steel} castShadow>
        <boxGeometry args={[0.06, 0.13, LOCO.drivers[0] - LOCO.drivers[2] + 0.25]} />
      </mesh>
      <mesh ref={main} material={MAT.steel} castShadow>
        <boxGeometry args={[0.06, 0.15, 2.35]} />
      </mesh>
      <mesh ref={crosshead} material={MAT.brass}>
        <boxGeometry args={[0.1, 0.22, 0.3]} />
      </mesh>
      <mesh ref={piston} material={MAT.steel}>
        <boxGeometry args={[0.05, 0.05, 1]} />
      </mesh>
      {/* slide bars */}
      <mesh material={MAT.iron} position={[x + side * 0.07, LOCO.cylY + 0.14, LOCO.cylZ - 1.4]}>
        <boxGeometry args={[0.05, 0.04, 1.7]} />
      </mesh>
      <mesh material={MAT.iron} position={[x + side * 0.07, LOCO.cylY - 0.14, LOCO.cylZ - 1.4]}>
        <boxGeometry args={[0.05, 0.04, 1.7]} />
      </mesh>
    </group>
  )
}

function WheelSet({ z, r, spokes }: { z: number; r: number; spokes: number }) {
  const left = useRef<THREE.Group>(null)
  const right = useRef<THREE.Group>(null)
  useFrame(() => {
    const a = train.distance / r
    if (left.current) left.current.rotation.x = a
    if (right.current) right.current.rotation.x = a + Math.PI / 2
  })
  return (
    <>
      <Wheel ref={right} radius={r} spokes={spokes} side={1} position={[WHEEL_X, r, z]} />
      <Wheel ref={left} radius={r} spokes={spokes} side={-1} position={[-WHEEL_X, r, z]} />
    </>
  )
}

export function Locomotive({ children, quality = 'high' }: { children?: ReactNode; quality?: 'high' | 'medium' | 'low' }) {
  const root = useRef<THREE.Group>(null)
  const chimneyTop = useRef<THREE.Object3D>(null)
  const cylL = useRef<THREE.Object3D>(null)
  const cylR = useRef<THREE.Object3D>(null)
  const cabRef = useRef<THREE.Object3D>(null)
  const frontRef = useRef<THREE.Object3D>(null)
  const cabLight = useRef<THREE.PointLight>(null)
  const keyLight = useRef<THREE.PointLight>(null)

  const geo = useMemo(() => {
    const { cab } = LOCO
    return {
      chimney: lathe([[0.001, 0], [0.42, 0], [0.4, 0.08], [0.33, 0.22], [0.31, 0.45], [0.35, 0.64], [0.5, 0.82], [0.6, 0.93], [0.62, 1.02], [0.57, 1.09], [0.46, 1.08], [0.4, 1.0], [0.001, 0.96]]),
      dome: lathe([[0.001, 0], [0.56, 0], [0.57, 0.2], [0.53, 0.4], [0.42, 0.57], [0.24, 0.67], [0.001, 0.7]]),
      sandDome: lathe([[0.001, 0], [0.46, 0], [0.46, 0.16], [0.4, 0.32], [0.25, 0.43], [0.001, 0.47]]),
      cabFront: cabFrontGeometry(cab.halfW, cab.roof - cab.floor),
      wreath: wreathGeometry(0.78, 0.22),
      cowcatcher: cowcatcherGeometry(),
      roof: archGeometry(3.2, cab.halfW + 0.22, cab.z0 - cab.z1 + 0.5),
      roofSnow: archGeometry(3.2, cab.halfW + 0.12, cab.z0 - cab.z1 + 0.42, 0.2),
      garlandL: garlandGeometry(
        [new THREE.Vector3(-1.52, 1.66, -1.2), new THREE.Vector3(-1.53, 1.5, 0.6), new THREE.Vector3(-1.53, 1.66, 2.2), new THREE.Vector3(-1.52, 1.5, 3.8), new THREE.Vector3(-1.5, 1.66, 5.2)],
        0.085,
        4,
      ),
      garlandR: garlandGeometry(
        [new THREE.Vector3(1.52, 1.66, -1.2), new THREE.Vector3(1.53, 1.5, 0.6), new THREE.Vector3(1.53, 1.66, 2.2), new THREE.Vector3(1.52, 1.5, 3.8), new THREE.Vector3(1.5, 1.66, 5.2)],
        0.085,
        5,
      ),
    }
  }, [])

  const lights = useMemo(() => {
    const { cab } = LOCO
    const ring: THREE.Vector3[] = []
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2
      ring.push(new THREE.Vector3(Math.cos(a) * 0.82, LOCO.boilerY + Math.sin(a) * 0.82, 5.5))
    }
    const strings = [
      ...stringAlong([new THREE.Vector3(-1.52, 1.68, -1.2), new THREE.Vector3(-1.52, 1.68, 5.2)], 0.42, 0),
      ...stringAlong([new THREE.Vector3(1.52, 1.68, -1.2), new THREE.Vector3(1.52, 1.68, 5.2)], 0.42, 0),
      ...stringAlong([new THREE.Vector3(-cab.halfW - 0.2, cab.roof - 0.05, cab.z0 + 0.25), new THREE.Vector3(-cab.halfW - 0.2, cab.roof - 0.05, cab.z1 - 0.25)], 0.36),
      ...stringAlong([new THREE.Vector3(cab.halfW + 0.2, cab.roof - 0.05, cab.z0 + 0.25), new THREE.Vector3(cab.halfW + 0.2, cab.roof - 0.05, cab.z1 - 0.25)], 0.36),
      ...stringAlong([new THREE.Vector3(-1.45, 1.42, 5.95), new THREE.Vector3(1.45, 1.42, 5.95)], 0.3),
    ]
    return { ring, strings }
  }, [])

  const ornaments = useMemo(() => {
    const rand = mulberry32(8)
    return Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2 + rand() * 0.2
      const r = 0.8 + (rand() - 0.5) * 0.12
      return { pos: [Math.cos(a) * r, LOCO.boilerY + Math.sin(a) * r, 5.44] as [number, number, number], gold: i % 2 === 0, s: 0.1 + rand() * 0.035 }
    })
  }, [])

  useFrame(() => {
    chimneyTop.current?.getWorldPosition(locoAnchors.chimney)
    cylL.current?.getWorldPosition(locoAnchors.cylinderL)
    cylR.current?.getWorldPosition(locoAnchors.cylinderR)
    cabRef.current?.getWorldPosition(locoAnchors.cab)
    frontRef.current?.getWorldPosition(locoAnchors.front)
    locoAnchors.ready = true
    if (cabLight.current) cabLight.current.intensity = 9 * train.cabGlow * stage.headlight
    if (keyLight.current) keyLight.current.intensity = 5.5 * stage.headlight * (1 - THREE.MathUtils.smoothstep(train.s, STATION_STOP_S + 4, STATION_STOP_S + 40))
  })

  const { cab } = LOCO
  const cabDepth = cab.z0 - cab.z1
  const cabMidZ = (cab.z0 + cab.z1) / 2
  const wallH = cab.roof - cab.floor

  return (
    <group ref={root}>
      {/* ---------- frame & running gear ---------- */}
      <mesh material={MAT.iron} position={[0, 1.05, 0.4]} castShadow>
        <boxGeometry args={[1.25, 0.42, 11.2]} />
      </mesh>
      {LOCO.drivers.map((z) => (
        <WheelSet key={z} z={z} r={LOCO.driverR} spokes={8} />
      ))}
      <WheelSet z={LOCO.pilotZ} r={LOCO.pilotR} spokes={6} />
      <WheelSet z={LOCO.trailZ} r={LOCO.trailR} spokes={6} />
      <Rods side={1} />
      <Rods side={-1} />

      {/* cylinders */}
      {[1, -1].map((sd) => (
        <group key={sd} position={[sd * 1.12, LOCO.cylY, LOCO.cylZ]}>
          <mesh material={MAT.paint} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.38, 0.38, 1.3, 24]} />
          </mesh>
          {[0.66, -0.66].map((z) => (
            <mesh key={z} material={MAT.brass} position={[0, 0, z]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.41, 0.41, 0.06, 24]} />
            </mesh>
          ))}
          <object3D ref={sd === 1 ? cylR : cylL} position={[sd * 0.2, -0.3, 0.4]} />
        </group>
      ))}

      {/* ---------- running boards, valance ---------- */}
      <mesh material={MAT.iron} position={[0, 1.6, 2.0]} receiveShadow castShadow>
        <boxGeometry args={[3.04, 0.06, 6.6]} />
      </mesh>
      {[1, -1].map((sd) => (
        <mesh key={sd} material={MAT.red} position={[sd * 1.5, 1.47, 2.0]}>
          <boxGeometry args={[0.05, 0.22, 6.6]} />
        </mesh>
      ))}
      <mesh geometry={geo.garlandL} material={MAT.pine} />
      <mesh geometry={geo.garlandR} material={MAT.pine} />
      {[-0.4, 2.2, 4.6].flatMap((z) =>
        [1, -1].map((sd) => (
          <group key={`${z}${sd}`} position={[sd * 1.56, 1.62, z]}>
            <mesh material={MAT.ribbonRed} rotation={[0, 0, 0.7]} scale={[1, 0.6, 0.5]}>
              <torusGeometry args={[0.1, 0.035, 6, 12]} />
            </mesh>
            <mesh material={MAT.ribbonRed} rotation={[0, 0, -0.7]} scale={[1, 0.6, 0.5]}>
              <torusGeometry args={[0.1, 0.035, 6, 12]} />
            </mesh>
          </group>
        )),
      )}

      {/* ---------- boiler ---------- */}
      <mesh material={MAT.paint} position={[0, LOCO.boilerY, 1.85]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[LOCO.boilerR, LOCO.boilerR, 6.3, 40]} />
      </mesh>
      {[-0.7, 0.8, 2.3, 3.7].map((z) => (
        <mesh key={z} material={MAT.brass} position={[0, LOCO.boilerY, z]}>
          <torusGeometry args={[LOCO.boilerR + 0.01, 0.055, 10, 48]} />
        </mesh>
      ))}
      {/* smokebox + door */}
      <mesh material={MAT.iron} position={[0, LOCO.boilerY, 4.6]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[1.03, 1.03, 1.0, 40]} />
      </mesh>
      <mesh material={MAT.iron} position={[0, LOCO.boilerY, 5.13]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.9, 0.95, 0.08, 40]} />
      </mesh>
      <mesh material={MAT.brass} position={[0, LOCO.boilerY, 5.2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.09, 0.09, 0.1, 16]} />
      </mesh>
      {/* Christmas wreath on the smokebox */}
      <mesh geometry={geo.wreath} material={MAT.pine} position={[0, LOCO.boilerY, 5.25]} castShadow />
      {ornaments.map((o, i) => (
        <mesh key={i} position={o.pos} material={o.gold ? MAT.brass : MAT.red}>
          <sphereGeometry args={[o.s, 12, 8]} />
        </mesh>
      ))}
      <group position={[0, LOCO.boilerY + 0.92, 5.4]}>
        <mesh material={MAT.ribbonRed} position={[0.17, 0, 0]} rotation={[0, 0, 0.5]} scale={[1, 0.62, 0.5]}>
          <torusGeometry args={[0.17, 0.055, 8, 18]} />
        </mesh>
        <mesh material={MAT.ribbonRed} position={[-0.17, 0, 0]} rotation={[0, 0, -0.5]} scale={[1, 0.62, 0.5]}>
          <torusGeometry args={[0.17, 0.055, 8, 18]} />
        </mesh>
        <mesh material={MAT.ribbonRed} position={[0.1, -0.24, 0]} rotation={[0, 0, -0.35]}>
          <boxGeometry args={[0.08, 0.34, 0.03]} />
        </mesh>
        <mesh material={MAT.ribbonRed} position={[-0.1, -0.24, 0]} rotation={[0, 0, 0.35]}>
          <boxGeometry args={[0.08, 0.34, 0.03]} />
        </mesh>
        <mesh material={MAT.ribbonRed}>
          <sphereGeometry args={[0.07, 12, 8]} />
        </mesh>
      </group>
      <FairyLights points={lights.ring} palette={BULB_COLORS.warm} size={0.55} seed={2} driver={() => stage.headlight * train.lights} />

      {/* chimney, domes, whistle */}
      <mesh geometry={geo.chimney} material={MAT.red} position={[0, LOCO.boilerY + 0.85, LOCO.chimneyZ]} castShadow />
      <mesh material={MAT.brass} position={[0, LOCO.boilerY + 0.85 + 1.0, LOCO.chimneyZ]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.6, 0.055, 10, 36]} />
      </mesh>
      <object3D ref={chimneyTop} position={[0, LOCO.boilerY + 0.85 + 1.1, LOCO.chimneyZ]} />
      <mesh geometry={geo.dome} material={MAT.red} position={[0, LOCO.boilerY + 0.88, 2.4]} castShadow />
      <mesh material={MAT.brass} position={[0, LOCO.boilerY + 0.9, 2.4]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.57, 0.05, 10, 36]} />
      </mesh>
      <mesh geometry={geo.sandDome} material={MAT.paint} position={[0, LOCO.boilerY + 0.9, 0.7]} castShadow />
      <mesh material={MAT.brass} position={[0, LOCO.boilerY + 1.15, -0.75]}>
        <cylinderGeometry args={[0.05, 0.08, 0.45, 12]} />
      </mesh>

      {/* headlamp: brass housing, glowing lens, full FX */}
      <group position={[0, LOCO.boilerY + 1.3, 5.0]} scale={1.35}>
        <mesh material={MAT.brass} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.26, 0.3, 0.5, 24]} />
        </mesh>
        <mesh material={MAT.brass} position={[0, 0.32, -0.05]}>
          <cylinderGeometry args={[0.06, 0.12, 0.2, 12]} />
        </mesh>
        <mesh material={MAT.lens} position={[0, 0, 0.26]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.22, 0.22, 0.02, 24]} />
        </mesh>
        <group position={[0, 0, 0.32]}>
          <HeadlampFX castLight={quality !== 'low'} />
        </group>
      </group>

      {/* buffer beam, buffers, marker lamps, cowcatcher */}
      <mesh material={MAT.red} position={[0, 1.18, 5.85]} castShadow>
        <boxGeometry args={[2.9, 0.5, 0.3]} />
      </mesh>
      {[1, -1].map((sd) => (
        <group key={sd}>
          <mesh material={MAT.brass} position={[sd * 1.0, 1.18, 6.15]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.17, 0.17, 0.32, 16]} />
          </mesh>
          <mesh material={MAT.lens} position={[sd * 1.0, 1.18, 6.32]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 0.02, 16]} />
          </mesh>
          <MarkerLamp position={[sd * 1.0, 1.18, 6.4]} />
        </group>
      ))}
      <mesh geometry={geo.cowcatcher} material={MAT.red} castShadow />
      <object3D ref={frontRef} position={[0, 2.2, 6.3]} />
      <FairyLights points={lights.strings} palette={BULB_COLORS.festive} size={0.5} seed={7} driver={() => stage.headlight * train.lights} />

      {/* ---------- cab ---------- */}
      <group>
        {/* front wall with spectacle windows */}
        <mesh geometry={geo.cabFront} material={MAT.paint} position={[0, cab.floor, cab.z0 - 0.04]} castShadow />
        {[0.55, -0.55].map((x) => (
          <mesh key={x} material={MAT.glassWarm} position={[x, cab.floor + 1.75, cab.z0 + 0.05]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.24, 0.24, 0.02, 24]} />
          </mesh>
        ))}
        {/* side walls: lower panel + front/rear pillars, big opening for Santa */}
        {[1, -1].map((sd) => (
          <group key={sd} position={[sd * cab.halfW, 0, 0]}>
            <mesh material={MAT.paint} position={[0, cab.floor + 0.56, cabMidZ]} castShadow receiveShadow>
              <boxGeometry args={[0.08, 1.12, cabDepth]} />
            </mesh>
            <mesh material={MAT.red} position={[sd * 0.05, cab.floor + 1.1, cabMidZ]}>
              <boxGeometry args={[0.03, 0.07, cabDepth]} />
            </mesh>
            <mesh material={MAT.brass} position={[sd * 0.05, cab.floor + 1.16, cabMidZ]}>
              <boxGeometry args={[0.04, 0.035, cabDepth - 0.3]} />
            </mesh>
            <mesh material={MAT.paint} position={[0, cab.floor + wallH / 2 - 0.15, cab.z0 - 0.17]} castShadow>
              <boxGeometry args={[0.12, wallH - 0.3, 0.34]} />
            </mesh>
            <mesh material={MAT.paint} position={[0, cab.floor + wallH / 2 - 0.15, cab.z1 + 0.2]} castShadow>
              <boxGeometry args={[0.12, wallH - 0.3, 0.4]} />
            </mesh>
            {/* grab rails */}
            <mesh material={MAT.brass} position={[sd * 0.07, cab.floor + 0.9, cab.z1 + 0.45]}>
              <cylinderGeometry args={[0.02, 0.02, 1.4, 8]} />
            </mesh>
          </group>
        ))}
        {/* rear wall (low, opens to the tender) */}
        <mesh material={MAT.paint} position={[0, cab.floor + 0.5, cab.z1]}>
          <boxGeometry args={[cab.halfW * 2, 1.0, 0.08]} />
        </mesh>
        {/* floor & interior */}
        <mesh material={MAT.wood} position={[0, cab.floor, cabMidZ]} receiveShadow>
          <boxGeometry args={[cab.halfW * 2, 0.08, cabDepth]} />
        </mesh>
        <mesh material={MAT.iron} position={[0, cab.floor + 1.2, cab.z0 - 0.12]}>
          <boxGeometry args={[1.8, 2.0, 0.12]} />
        </mesh>
        <mesh material={MAT.firebox} position={[0, cab.floor + 0.55, cab.z0 - 0.2]}>
          <boxGeometry args={[0.55, 0.38, 0.04]} />
        </mesh>
        {[-0.35, 0.35].map((x) => (
          <mesh key={x} material={MAT.brass} position={[x, cab.floor + 1.75, cab.z0 - 0.2]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.1, 0.1, 0.05, 16]} />
          </mesh>
        ))}
        {/* roof with settled snow */}
        <mesh geometry={geo.roof} material={MAT.paintDark} position={[0, cab.roof + 0.05, cabMidZ]} castShadow />
        <mesh geometry={geo.roofSnow} material={MAT.snow} position={[0, cab.roof + 0.06, cabMidZ]} />
        <pointLight ref={cabLight} position={[0, cab.roof - 0.6, cabMidZ]} color="#ffa04d" distance={7} decay={1.6} intensity={0} />
        <object3D ref={cabRef} position={[LOCO.santaMount.x, cab.floor + 1.7, LOCO.santaMount.z]} />
        {/* platform lamp spilling onto Santa's face at the window */}
        <pointLight ref={keyLight} position={[-3.1, 4.5, -1.5]} color="#ffd2a0" distance={7} decay={1.5} intensity={0} />
        <group position={LOCO.santaMount} userData={DYNAMIC}>{children}</group>
      </group>
    </group>
  )
}
