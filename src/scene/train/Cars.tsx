import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mulberry32 } from '../../lib/noise'
import { stage } from '../director/director'
import { MAT } from './materials'
import { BULB_COLORS, FairyLights, garlandGeometry, GiftBox, stringAlong, Wheel } from './parts'
import { train, WHEEL_X } from './trainState'

/** Two-axle bogie with sideframes; wheels spin with the odometer. */
function Bogie({ z, r = 0.45, wheelbase = 1.8 }: { z: number; r?: number; wheelbase?: number }) {
  const refs = useRef<(THREE.Group | null)[]>([])
  useFrame(() => {
    const a = train.distance / r
    refs.current.forEach((g) => g && (g.rotation.x = a))
  })
  return (
    <group position={[0, 0, z]}>
      {[wheelbase / 2, -wheelbase / 2].flatMap((az, i) =>
        ([1, -1] as const).map((sd, j) => (
          <Wheel
            key={`${i}${j}`}
            ref={(g) => {
              refs.current[i * 2 + j] = g
            }}
            radius={r}
            spokes={8}
            side={sd}
            position={[sd * WHEEL_X, r, az]}
          />
        )),
      )}
      {[1, -1].map((sd) => (
        <mesh key={sd} material={MAT.iron} position={[sd * (WHEEL_X + 0.12), r + 0.05, 0]} castShadow>
          <boxGeometry args={[0.08, 0.32, wheelbase + 0.7]} />
        </mesh>
      ))}
    </group>
  )
}

function archGeometry(radius: number, halfWidth: number, length: number) {
  const theta = Math.asin(halfWidth / radius)
  const g = new THREE.CylinderGeometry(radius, radius, length, 28, 1, false, -theta, theta * 2)
  g.rotateX(-Math.PI / 2)
  g.translate(0, -radius, 0)
  return g
}

/* ------------------------------------------------------------------ */

export function Tender() {
  const len = 6.6
  const body = { y0: 1.2, y1: 2.9, halfW: 1.36 }
  const gifts = useMemo(() => {
    const rand = mulberry32(31)
    const out: { pos: [number, number, number]; size: [number, number, number]; paper: number; ribbon: 'gold' | 'red'; rot: number }[] = []
    // stacked pyramid of presents over the coal space
    const layers = [
      { n: 7, y: body.y1 - 0.05, spread: [2.3, 4.6] },
      { n: 4, y: body.y1 + 0.55, spread: [1.6, 3.2] },
      { n: 2, y: body.y1 + 1.05, spread: [0.9, 1.6] },
    ]
    let k = 0
    for (const l of layers) {
      for (let i = 0; i < l.n; i++) {
        const w = 0.5 + rand() * 0.35
        const h = 0.4 + rand() * 0.3
        out.push({
          pos: [(rand() - 0.5) * l.spread[0], l.y, (i / Math.max(1, l.n - 1) - 0.5) * l.spread[1] - 0.2],
          size: [w, h, 0.5 + rand() * 0.35],
          paper: k++,
          ribbon: rand() > 0.5 ? 'gold' : 'red',
          rot: (rand() - 0.5) * 0.6,
        })
      }
    }
    return out
  }, [])
  const sparkle = useMemo(() => {
    const rand = mulberry32(5)
    return Array.from({ length: 26 }, () => new THREE.Vector3((rand() - 0.5) * 2.4, body.y1 + 0.2 + rand() * 1.4, (rand() - 0.5) * 5))
  }, [])
  const trim = useMemo(
    () => [
      ...stringAlong([new THREE.Vector3(-body.halfW - 0.04, body.y1 - 0.06, len / 2 - 0.1), new THREE.Vector3(-body.halfW - 0.04, body.y1 - 0.06, -len / 2 + 0.1)], 0.34),
      ...stringAlong([new THREE.Vector3(body.halfW + 0.04, body.y1 - 0.06, len / 2 - 0.1), new THREE.Vector3(body.halfW + 0.04, body.y1 - 0.06, -len / 2 + 0.1)], 0.34),
    ],
    [],
  )

  return (
    <group>
      <mesh material={MAT.iron} position={[0, 1.0, 0]} castShadow>
        <boxGeometry args={[2.0, 0.3, len]} />
      </mesh>
      <Bogie z={len / 2 - 1.4 - 0.2} r={0.45} wheelbase={1.4} />
      <Bogie z={-len / 2 + 1.4 + 0.2} r={0.45} wheelbase={1.4} />
      <mesh material={MAT.paint} position={[0, (body.y0 + body.y1) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[body.halfW * 2, body.y1 - body.y0, len - 0.2]} />
      </mesh>
      {/* red & gold lining */}
      {[1, -1].map((sd) => (
        <group key={sd}>
          <mesh material={MAT.red} position={[sd * (body.halfW + 0.01), body.y0 + 0.12, 0]}>
            <boxGeometry args={[0.03, 0.18, len - 0.2]} />
          </mesh>
          <mesh material={MAT.brass} position={[sd * (body.halfW + 0.015), body.y1 - 0.2, 0]}>
            <boxGeometry args={[0.03, 0.04, len - 0.5]} />
          </mesh>
          <mesh material={MAT.red} position={[sd * (body.halfW + 0.012), body.y1 - 0.02, 0]}>
            <boxGeometry args={[0.04, 0.1, len - 0.2]} />
          </mesh>
        </group>
      ))}
      {/* coal heap glimpsed under the gifts, dusted with snow */}
      <mesh material={MAT.coal} position={[0, body.y1 - 0.15, 0]} scale={[1.2, 0.35, 2.6]}>
        <icosahedronGeometry args={[1, 1]} />
      </mesh>
      {gifts.map((g, i) => (
        <GiftBox key={i} position={g.pos} rotation={[0, g.rot, 0]} size={g.size} paper={g.paper} ribbon={g.ribbon} />
      ))}
      <FairyLights points={sparkle} palette={BULB_COLORS.gold} size={0.32} seed={12} driver={() => stage.headlight * train.lights} />
      <FairyLights points={trim} palette={BULB_COLORS.festive} size={0.45} seed={13} driver={() => stage.headlight * train.lights} />
    </group>
  )
}

/* ------------------------------------------------------------------ */

export function Coach({ seed = 1 }: { seed?: number }) {
  const len = 14
  const body = { y0: 1.25, y1: 3.65, halfW: 1.42 }
  const geo = useMemo(
    () => ({
      roof: archGeometry(3.6, body.halfW + 0.12, len - 0.1),
      roofSnow: archGeometry(3.66, body.halfW - 0.05, len - 0.5),
      clerestory: archGeometry(1.8, 0.62, len - 2.4),
      swags: [1, -1].map((sd) => {
        const pts: THREE.Vector3[] = []
        for (let i = 0; i <= 8; i++) {
          const z = -len / 2 + 1.0 + i * ((len - 2) / 8)
          pts.push(new THREE.Vector3(sd * (body.halfW + 0.06), body.y1 - 0.18 - (i % 2 ? 0.16 : 0), z))
        }
        return garlandGeometry(pts, 0.07, seed + (sd > 0 ? 1 : 2))
      }),
    }),
    [seed],
  )
  const windows = useMemo(() => {
    const out: number[] = []
    const n = 8
    for (let i = 0; i < n; i++) out.push(-len / 2 + 1.55 + i * ((len - 3.1) / (n - 1)))
    return out
  }, [])
  const lights = useMemo(
    () => [
      ...stringAlong([new THREE.Vector3(-body.halfW - 0.12, body.y1 + 0.06, len / 2 - 0.2), new THREE.Vector3(-body.halfW - 0.12, body.y1 + 0.06, -len / 2 + 0.2)], 0.38),
      ...stringAlong([new THREE.Vector3(body.halfW + 0.12, body.y1 + 0.06, len / 2 - 0.2), new THREE.Vector3(body.halfW + 0.12, body.y1 + 0.06, -len / 2 + 0.2)], 0.38),
      ...stringAlong([new THREE.Vector3(-body.halfW - 0.03, body.y0 + 0.5, len / 2 - 0.3), new THREE.Vector3(-body.halfW - 0.03, body.y0 + 0.5, -len / 2 + 0.3)], 0.42),
      ...stringAlong([new THREE.Vector3(body.halfW + 0.03, body.y0 + 0.5, len / 2 - 0.3), new THREE.Vector3(body.halfW + 0.03, body.y0 + 0.5, -len / 2 + 0.3)], 0.42),
    ],
    [],
  )

  return (
    <group>
      <mesh material={MAT.iron} position={[0, 1.05, 0]} castShadow>
        <boxGeometry args={[2.2, 0.3, len - 0.4]} />
      </mesh>
      <Bogie z={len / 2 - 2.4} />
      <Bogie z={-len / 2 + 2.4} />
      {/* body shell: lower panel, window band pillars, upper panel */}
      <mesh material={MAT.paint} position={[0, body.y0 + 0.62, 0]} castShadow receiveShadow>
        <boxGeometry args={[body.halfW * 2, 1.24, len - 0.6]} />
      </mesh>
      <mesh material={MAT.paint} position={[0, body.y1 - 0.24, 0]} castShadow>
        <boxGeometry args={[body.halfW * 2, 0.48, len - 0.6]} />
      </mesh>
      {/* interior back-plane glowing behind the windows */}
      <mesh material={MAT.glassWarm} position={[0, body.y0 + 1.6, 0]}>
        <boxGeometry args={[body.halfW * 2 - 0.12, 0.7, len - 0.8]} />
      </mesh>
      {[1, -1].map((sd) => (
        <group key={sd}>
          {/* pillars between windows */}
          {Array.from({ length: windows.length + 1 }, (_, i) => {
            const z = i === 0 ? -len / 2 + 0.65 : i === windows.length ? len / 2 - 0.65 : (windows[i - 1] + windows[i]) / 2
            const w = i === 0 || i === windows.length ? 0.9 : 0.42
            return (
              <mesh key={i} material={MAT.paint} position={[sd * (body.halfW - 0.02), body.y0 + 1.6, z]}>
                <boxGeometry args={[0.08, 0.72, w]} />
              </mesh>
            )
          })}
          {/* brass window sills and red lining */}
          <mesh material={MAT.brass} position={[sd * (body.halfW + 0.02), body.y0 + 1.22, 0]}>
            <boxGeometry args={[0.04, 0.04, len - 0.8]} />
          </mesh>
          <mesh material={MAT.red} position={[sd * (body.halfW + 0.01), body.y0 + 0.16, 0]}>
            <boxGeometry args={[0.03, 0.2, len - 0.6]} />
          </mesh>
          <mesh geometry={geo.swags[sd > 0 ? 0 : 1]} material={MAT.pine} />
        </group>
      ))}
      {/* end vestibules */}
      {[1, -1].map((sd) => (
        <mesh key={sd} material={MAT.paintDark} position={[0, (body.y0 + body.y1) / 2, sd * (len / 2 - 0.25)]}>
          <boxGeometry args={[body.halfW * 2 - 0.3, body.y1 - body.y0, 0.5]} />
        </mesh>
      ))}
      <mesh geometry={geo.roof} material={MAT.paintDark} position={[0, body.y1 + 0.34, 0]} castShadow />
      <mesh geometry={geo.clerestory} material={MAT.paintDark} position={[0, body.y1 + 0.62, 0]} />
      <mesh geometry={geo.roofSnow} material={MAT.snow} position={[0, body.y1 + 0.4, 0]} />
      <FairyLights points={lights} palette={BULB_COLORS.festive} size={0.45} seed={seed * 17} driver={() => stage.headlight * train.lights} />
    </group>
  )
}
