import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Holo, text, type Draw } from '../destinations/kit'
import { Baked } from '../Baked'
import { mulberry32 } from '../../lib/noise'
import { stage } from '../director/director'
import { buildSpruce, spruceRadius } from '../environment/PineForest'
import { faceViewer, softStar } from '../look'
import { MAT } from '../train/materials'
import { BULB_COLORS, DYNAMIC, FairyLights, garlandGeometry, GiftBox, stringAlong } from '../train/parts'
import { groundHeight, PLATFORM, STATION_HOUSE, trackFrame } from '../world'

/**
 * The illuminated Christmas station: a curved snowy platform that follows the
 * line, a cast-iron canopy strung with lights, a half-timbered station house
 * with a glowing clock, and a decorated tree. It sits on the left (−side) of
 * the track, opposite the hero camera's sightline to the train.
 */
const SM = {
  stone: new THREE.MeshStandardMaterial({ color: '#9aadcb', roughness: 0.9 }),
  plaster: new THREE.MeshStandardMaterial({ color: '#ffe0a8', roughness: 0.9 }),
  timber: new THREE.MeshStandardMaterial({ color: '#8a4f30', roughness: 0.75 }),
  roofSnow: new THREE.MeshStandardMaterial({ color: '#f7fbff', roughness: 0.85 }),
  teal: new THREE.MeshPhysicalMaterial({ color: '#0f8582', roughness: 0.45, clearcoat: 0.5 }),
  window: new THREE.MeshStandardMaterial({ color: '#8a5520', emissive: new THREE.Color('#ffb860'), emissiveIntensity: 0, roughness: 0.3 }),
  clock: new THREE.MeshStandardMaterial({ color: '#fff8e6', emissive: new THREE.Color('#fff1cc'), emissiveIntensity: 0 }),
  star: new THREE.MeshStandardMaterial({ color: '#ffe2a0', emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0, metalness: 0.4, roughness: 0.3 }),
}

const starShape = softStar(0.62, 0.22)

/** World position at arc length s, `off` metres to the LEFT of the track. */
function at(s: number, off: number, y = 0) {
  const f = trackFrame(s)
  return new THREE.Vector3(f.p.x - f.side.x * off, y, f.p.z - f.side.z * off)
}
/** Yaw that faces the track from the left side. */
function facingTrack(s: number) {
  const f = trackFrame(s)
  return Math.atan2(f.side.x, f.side.z)
}

/** Sweep a vertical strip (off0→off1 at height y, plus a front face) along the line. */
function ribbon(s0: number, s1: number, off0: number, off1: number, y0: number, y1: number, steps = 48) {
  const pos: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= steps; i++) {
    const s = s0 + ((s1 - s0) * i) / steps
    const a = at(s, off0, y0)
    const b = at(s, off1, y1)
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z)
  }
  for (let i = 0; i < steps; i++) {
    const k = i * 2
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function Platform() {
  const { s0, s1, edge, depth, height } = PLATFORM
  const geo = useMemo(
    () => ({
      top: ribbon(s0, s1, edge, edge + depth, height, height + 0.04),
      face: ribbon(s0, s1, edge, edge, height, -0.2),
      edge: ribbon(s0, s1, edge - 0.04, edge + 0.4, height + 0.035, height + 0.035),
      snow: ribbon(s0 + 0.5, s1 - 0.5, edge + 0.55, edge + depth - 0.1, height + 0.06, height + 0.12),
      back: ribbon(s0, s1, edge + depth, edge + depth, height - 0.3, -0.6),
    }),
    [],
  )
  const m = useMemo(() => ({ stone: SM.stone.clone(), snow: SM.roofSnow.clone() }), [])
  m.stone.side = THREE.DoubleSide
  m.snow.side = THREE.DoubleSide
  return (
    <group>
      <mesh geometry={geo.top} material={m.stone} receiveShadow />
      <mesh geometry={geo.face} material={m.stone} receiveShadow />
      <mesh geometry={geo.back} material={m.stone} />
      <mesh geometry={geo.snow} material={m.snow} receiveShadow />
      <mesh geometry={geo.edge} material={m.snow} />
    </group>
  )
}

function Canopy() {
  const { edge, height } = PLATFORM
  const posts = useMemo(() => {
    const out: { p: THREE.Vector3; yaw: number; s: number }[] = []
    for (let s = PLATFORM.s0 + 31; s <= PLATFORM.s1 - 6; s += 6.2) out.push({ p: at(s, edge + 3.4, height), yaw: facingTrack(s), s })
    return out
  }, [])
  const sA = posts[0].s - 2
  const sB = posts[posts.length - 1].s + 2
  const geo = useMemo(
    () => ({
      roof: ribbon(sA, sB, edge + 0.7, edge + 6.2, height + 3.5, height + 4.35),
      snow: ribbon(sA + 0.2, sB - 0.2, edge + 1.0, edge + 6.2, height + 3.62, height + 4.5),
      valance: ribbon(sA, sB, edge + 0.7, edge + 0.7, height + 3.55, height + 3.2),
      garland: garlandGeometry(
        posts.flatMap((p, i) => {
          const a = at(p.s, edge + 0.68, height + 3.25)
          if (i === posts.length - 1) return [a]
          const mid = at(p.s + 3.1, edge + 0.68, height + 2.85)
          return [a, mid]
        }),
        0.1,
        6,
      ),
    }),
    [],
  )
  const mats = useMemo(() => ({ roof: SM.teal.clone(), snow: SM.roofSnow.clone(), valance: MAT.red.clone() }), [])
  mats.roof.side = mats.snow.side = mats.valance.side = THREE.DoubleSide
  const lights = useMemo(() => {
    const pts: THREE.Vector3[] = []
    for (let s = sA; s < sB; s += 0.42) pts.push(at(s, edge + 0.62, height + 3.18 - Math.abs(Math.sin(((s - sA) / 6.2) * Math.PI)) * 0.3))
    for (let s = sA; s < sB; s += 0.9) pts.push(at(s, edge + 3.4, height + 3.72))
    return pts
  }, [])

  return (
    <group>
      <mesh geometry={geo.roof} material={mats.roof} castShadow />
      <mesh geometry={geo.snow} material={mats.snow} />
      <mesh geometry={geo.valance} material={mats.valance} />
      <mesh geometry={geo.garland} material={MAT.pine} />
      <FairyLights points={lights} palette={BULB_COLORS.festive} size={0.5} seed={22} driver={() => stage.track} />
      {posts.map((p, i) => (
        <group key={i} position={p.p} rotation={[0, p.yaw, 0]}>
          <mesh material={MAT.iron} position={[0, 1.85, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.1, 3.7, 12]} />
          </mesh>
          <mesh material={MAT.brass} position={[0, 3.3, 0]}>
            <cylinderGeometry args={[0.16, 0.08, 0.22, 12]} />
          </mesh>
          {/* scroll brackets toward the track */}
          <mesh material={MAT.iron} position={[0, 3.2, 0.9]} rotation={[0.5, 0, 0]}>
            <boxGeometry args={[0.05, 0.05, 2.2]} />
          </mesh>
          <mesh material={MAT.ribbonRed} position={[0, 2.7, 0.12]} rotation={[0, 0, 0.6]} scale={[1, 0.6, 0.5]}>
            <torusGeometry args={[0.14, 0.05, 6, 14]} />
          </mesh>
          <mesh material={MAT.ribbonRed} position={[0, 2.7, 0.12]} rotation={[0, 0, -0.6]} scale={[1, 0.6, 0.5]}>
            <torusGeometry args={[0.14, 0.05, 6, 14]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Window({ position, w = 1.1, h = 1.4 }: { position: [number, number, number]; w?: number; h?: number }) {
  return (
    <group position={position}>
      <mesh material={SM.timber}>
        <boxGeometry args={[w + 0.2, h + 0.2, 0.08]} />
      </mesh>
      <mesh material={SM.window} position={[0, 0, 0.045]}>
        <boxGeometry args={[w, h, 0.02]} />
      </mesh>
      <mesh material={SM.timber} position={[0, 0, 0.065]}>
        <boxGeometry args={[0.05, h, 0.03]} />
      </mesh>
      <mesh material={SM.timber} position={[0, 0.1, 0.065]}>
        <boxGeometry args={[w, 0.05, 0.03]} />
      </mesh>
      <mesh material={SM.roofSnow} position={[0, -h / 2 - 0.1, 0.12]}>
        <boxGeometry args={[w + 0.3, 0.1, 0.22]} />
      </mesh>
    </group>
  )
}

/** Gable prism (ridge along X). */
function gableRoof(width: number, depth: number, rise: number, over = 0.5, lift = 0) {
  const w = width / 2 + over
  const d = depth / 2 + over
  const g = new THREE.BufferGeometry()
  const v = [
    [-w, 0, d], [w, 0, d], [w, rise, 0], [-w, rise, 0], // front slope
    [-w, 0, -d], [w, 0, -d], // back eaves
  ]
  const idx = [0, 1, 2, 0, 2, 3, 5, 4, 3, 5, 3, 2]
  g.setAttribute('position', new THREE.Float32BufferAttribute(v.flatMap(([x, y, z]) => [x, y + lift, z]), 3))
  g.setIndex(idx)
  const ni = g.toNonIndexed()
  ni.computeVertexNormals()
  return ni
}
function gableEnd(depth: number, rise: number) {
  const s = new THREE.Shape()
  s.moveTo(-depth / 2, 0)
  s.lineTo(depth / 2, 0)
  s.lineTo(0, rise)
  s.closePath()
  return new THREE.ShapeGeometry(s)
}

function StationHouse() {
  const { s, offset, width: W, depth: D } = STATION_HOUSE
  const H = 4.4
  const rise = 4.2
  const pos = useMemo(() => at(s, offset, 0), [])
  const yaw = facingTrack(s)
  const base = PLATFORM.height + 0.05
  const geo = useMemo(
    () => ({
      roof: gableRoof(W, D, rise, 0.55),
      snow: gableRoof(W - 0.3, D - 0.3, rise - 0.1, 0.5, 0.16),
      end: gableEnd(D, rise),
      cross: gableRoof(4.4, 3.2, 3.2, 0.35),
      crossSnow: gableRoof(4.1, 3.0, 3.1, 0.35, 0.15),
      crossEnd: gableEnd(3.2, 3.2),
    }),
    [],
  )
  const roofMat = useMemo(() => {
    const m = SM.teal.clone()
    m.side = THREE.DoubleSide
    return m
  }, [])
  const snowMat = useMemo(() => {
    const m = SM.roofSnow.clone()
    m.side = THREE.DoubleSide
    return m
  }, [])
  const plasterDS = useMemo(() => {
    const m = SM.plaster.clone()
    m.side = THREE.DoubleSide
    return m
  }, [])

  const timbers = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number]; r?: number }[] = []
    const z = D / 2 + 0.03
    for (let x = -W / 2; x <= W / 2 + 0.01; x += W / 6) out.push({ p: [x, H / 2, z], s: [0.2, H, 0.1] })
    for (const y of [0.1, H * 0.5, H - 0.1]) out.push({ p: [0, y, z], s: [W, 0.2, 0.11] })
    for (let i = 0; i < 6; i++) {
      const x = -W / 2 + (i + 0.5) * (W / 6)
      if (i === 2 || i === 3) continue
      out.push({ p: [x, H * 0.25, z], s: [0.14, H * 0.55, 0.09], r: i % 2 ? 0.75 : -0.75 })
    }
    return out
  }, [])

  const eaveLights = useMemo(
    () => [
      ...[1, -1].flatMap((sd) =>
        stringAlong(
          [
            new THREE.Vector3(sd * (W / 2 + 0.6), H - 0.3, D / 2 + 0.5),
            new THREE.Vector3(sd * (W / 2 + 0.6), H + rise - 0.1, 0),
            new THREE.Vector3(sd * (W / 2 + 0.6), H - 0.3, -D / 2 - 0.5),
          ],
          0.36,
          0,
        ),
      ),
      ...stringAlong([new THREE.Vector3(-W / 2 - 0.55, H - 0.02, D / 2 + 0.6), new THREE.Vector3(-2.4, H - 0.02, D / 2 + 0.6)], 0.38, 0),
      ...stringAlong([new THREE.Vector3(2.4, H - 0.02, D / 2 + 0.6), new THREE.Vector3(W / 2 + 0.55, H - 0.02, D / 2 + 0.6)], 0.38, 0),
      ...stringAlong([new THREE.Vector3(-2.4, H + 0.05, D / 2 + 1.0), new THREE.Vector3(0, H + 3.3, D / 2 + 1.0), new THREE.Vector3(2.4, H + 0.05, D / 2 + 1.0)], 0.34, 0),
    ],
    [],
  )

  return (
    <group position={[pos.x, base, pos.z]} rotation={[0, yaw, 0]}>
      <mesh material={SM.stone} position={[0, -0.6, 0]}>
        <boxGeometry args={[W + 0.4, 1.3, D + 0.4]} />
      </mesh>
      <mesh material={SM.plaster} position={[0, H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[W, H, D]} />
      </mesh>
      {timbers.map((t, i) => (
        <mesh key={i} material={SM.timber} position={t.p} rotation={[0, 0, t.r ?? 0]}>
          <boxGeometry args={t.s} />
        </mesh>
      ))}
      {/* main roof */}
      <mesh geometry={geo.roof} material={roofMat} position={[0, H, 0]} castShadow />
      <mesh geometry={geo.snow} material={snowMat} position={[0, H, 0]} />
      {[1, -1].map((sd) => (
        <mesh key={sd} geometry={geo.end} material={plasterDS} position={[(sd * W) / 2, H, 0]} rotation={[0, Math.PI / 2, 0]} />
      ))}
      {/* timbered, window-lit end walls: the arrival shot sees these first */}
      {[1, -1].map((sd) => (
        <group key={sd} position={[(sd * W) / 2, 0, 0]} rotation={[0, (sd * Math.PI) / 2, 0]}>
          {[-0.5, -0.17, 0.17, 0.5].map((k) => (
            <mesh key={k} material={SM.timber} position={[k * D, H / 2, 0.04]}>
              <boxGeometry args={[0.2, H, 0.1]} />
            </mesh>
          ))}
          {[0.1, H * 0.2, H - 0.1].map((y) => (
            <mesh key={y} material={SM.timber} position={[0, y, 0.04]}>
              <boxGeometry args={[D, 0.2, 0.11]} />
            </mesh>
          ))}
          {/* king post and struts in the gable */}
          <mesh material={SM.timber} position={[0, H + rise / 2 - 0.15, 0.04]}>
            <boxGeometry args={[0.18, rise - 0.3, 0.1]} />
          </mesh>
          {[1, -1].map((s2) => (
            <mesh key={s2} material={SM.timber} position={[s2 * 1.05, H + 0.95, 0.04]} rotation={[0, 0, s2 * 0.75]}>
              <boxGeometry args={[0.14, 2.5, 0.09]} />
            </mesh>
          ))}
          {[-0.335, 0, 0.335].map((k) => (
            <Window key={k} position={[k * D, H * 0.55, 0.05]} w={1.25} h={1.7} />
          ))}
        </group>
      ))}
      {/* cross gable with clock */}
      <group position={[0, H, D / 2 - 0.6]}>
        <group rotation={[0, Math.PI / 2, 0]}>
          <mesh geometry={geo.cross} material={roofMat} castShadow />
          <mesh geometry={geo.crossSnow} material={snowMat} />
        </group>
        <mesh geometry={geo.crossEnd} material={plasterDS} position={[0, 0, 1.6]} />
        <group position={[0, 1.25, 1.66]}>
          <mesh material={MAT.brass} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.62, 0.62, 0.06, 36]} />
          </mesh>
          <mesh material={SM.clock} position={[0, 0, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.54, 0.54, 0.03, 36]} />
          </mesh>
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2
            return (
              <mesh key={i} material={SM.timber} position={[Math.sin(a) * 0.45, Math.cos(a) * 0.45, 0.06]} rotation={[0, 0, -a]}>
                <boxGeometry args={[0.03, i % 3 === 0 ? 0.12 : 0.07, 0.01]} />
              </mesh>
            )
          })}
          {/* five to midnight */}
          <mesh material={SM.timber} position={[-0.06, 0.13, 0.065]} rotation={[0, 0, 0.26]}>
            <boxGeometry args={[0.04, 0.28, 0.012]} />
          </mesh>
          <mesh material={SM.timber} position={[-0.1, 0.17, 0.07]} rotation={[0, 0, 0.52]}>
            <boxGeometry args={[0.028, 0.42, 0.012]} />
          </mesh>
        </group>
      </group>
      {/* windows & door */}
      {[-W / 2 + 1.25, -W / 2 + 3.75, W / 2 - 3.75, W / 2 - 1.25].map((x) => (
        <Window key={x} position={[x, H * 0.52, D / 2 + 0.05]} />
      ))}
      <mesh material={SM.timber} position={[0, 1.3, D / 2 + 0.06]}>
        <boxGeometry args={[2.0, 2.6, 0.1]} />
      </mesh>
      {[0.48, -0.48].map((x) => (
        <group key={x} position={[x, 1.25, D / 2 + 0.12]}>
          <mesh material={SM.teal}>
            <boxGeometry args={[0.9, 2.4, 0.06]} />
          </mesh>
          <mesh material={SM.window} position={[0, 0.45, 0.035]}>
            <boxGeometry args={[0.62, 1.1, 0.02]} />
          </mesh>
          {/* door wreath */}
          <mesh material={MAT.pine} position={[0, 0.45, 0.08]}>
            <torusGeometry args={[0.24, 0.07, 10, 28]} />
          </mesh>
          <mesh material={MAT.ribbonRed} position={[0, 0.24, 0.13]} scale={[1.3, 0.8, 0.6]}>
            <sphereGeometry args={[0.07, 12, 8]} />
          </mesh>
        </group>
      ))}
      {/* station sign */}
      <group position={[0, H - 0.75, D / 2 + 0.2]}>
        <mesh material={MAT.brass}>
          <boxGeometry args={[5.5, 0.78, 0.06]} />
        </mesh>
        <mesh material={SM.teal} position={[0, 0, 0.02]}>
          <boxGeometry args={[5.36, 0.66, 0.06]} />
        </mesh>
        <Holo draw={drawStationSign} res={1024} size={[5.2, 0.62]} position={[0, 0, 0.056]} />
      </group>
      {/* chimney */}
      <mesh material={SM.stone} position={[W / 2 - 2.5, H + rise - 0.6, -1]} castShadow>
        <boxGeometry args={[0.9, 2.4, 0.9]} />
      </mesh>
      <mesh material={SM.roofSnow} position={[W / 2 - 2.5, H + rise + 0.65, -1]}>
        <boxGeometry args={[1.05, 0.18, 1.05]} />
      </mesh>
      <FairyLights points={eaveLights} palette={BULB_COLORS.festive} size={0.55} seed={31} driver={() => stage.track} />
    </group>
  )
}

/** Letters are set one by one: canvas letter-spacing is missing in Safari. */
const drawStationSign: Draw = (c, w, h) => {
  const letters = [...'CHRISTMAS STATION']
  const px = h * 0.56
  const gap = px * 0.14
  text(c, '', 0, 0, px, '#f3d9a4', 700)
  const widths = letters.map((l) => c.measureText(l).width)
  let x = (w - widths.reduce((a, b) => a + b + gap, -gap)) / 2
  letters.forEach((l, i) => {
    text(c, l, x, h / 2, px, '#f3d9a4', 700)
    x += widths[i] + gap
  })
}

function ChristmasTree({ s, off }: { s: number; off: number }) {
  const geo = useMemo(() => buildSpruce(12, 0.3, 3), [])
  const p = useMemo(() => at(s, off, PLATFORM.height + 0.05), [])
  const scale = 0.72
  const { lights, baubles } = useMemo(() => {
    const rand = mulberry32(61)
    const lights: THREE.Vector3[] = []
    for (let i = 0; i < 170; i++) {
      const t = i / 170
      const y = 1.4 + t * 8.2
      const r = spruceRadius(y) * (1 + rand() * 0.08) + 0.04
      const a = t * Math.PI * 2 * 9
      lights.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r))
    }
    const baubles = Array.from({ length: 46 }, (_, i) => {
      const t = rand()
      const y = 1.3 + t * 7.6
      const r = spruceRadius(y) * 1.02
      const a = rand() * Math.PI * 2
      return { p: [Math.cos(a) * r, y, Math.sin(a) * r] as [number, number, number], m: i % 3 }
    })
    return { lights, baubles }
  }, [])
  const star = useRef<THREE.Mesh>(null)
  useFrame(({ clock, camera }) => {
    if (star.current) faceViewer(star.current, camera, clock.elapsedTime)
  })
  return (
    <group position={p} scale={scale}>
      <mesh geometry={geo} castShadow>
        <meshStandardMaterial vertexColors roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      {baubles.map((b, i) => (
        <mesh key={i} position={b.p} material={b.m === 0 ? MAT.brass : b.m === 1 ? MAT.red : MAT.steel}>
          <sphereGeometry args={[0.2, 18, 14]} />
        </mesh>
      ))}
      <mesh ref={star} userData={DYNAMIC} material={SM.star} position={[0, 10.5, 0]}>
        <primitive object={starShape} attach="geometry" />
      </mesh>
      <FairyLights points={lights} palette={BULB_COLORS.festive} size={0.55} seed={42} driver={() => stage.track} />
    </group>
  )
}

function PlatformProps() {
  const y = PLATFORM.height + 0.06
  const { edge } = PLATFORM
  const gifts = useMemo(() => {
    const rand = mulberry32(90)
    const out: { p: THREE.Vector3; size: [number, number, number]; paper: number; ribbon: 'gold' | 'red'; yaw: number }[] = []
    const clusters = [PLATFORM.s0 + 18, PLATFORM.s0 + 31, PLATFORM.s0 + 44, PLATFORM.s1 - 8]
    let k = 0
    for (const cs of clusters) {
      for (let i = 0; i < 5; i++) {
        const w = 0.35 + rand() * 0.35
        const h = 0.3 + rand() * 0.35
        const lift = i === 4 ? 0.45 : 0
        out.push({
          p: at(cs + (rand() - 0.5) * 1.8, edge + 3.6 + (rand() - 0.5) * 1.2, y + lift),
          size: [w, h, w],
          paper: k++,
          ribbon: rand() > 0.5 ? 'gold' : 'red',
          yaw: rand() * 3,
        })
      }
    }
    return out
  }, [])
  const benches = useMemo(() => [PLATFORM.s0 + 27, PLATFORM.s0 + 52].map((s) => ({ p: at(s, edge + 5.2, y), yaw: facingTrack(s) })), [])
  return (
    <>
      {gifts.map((g, i) => (
        <GiftBox key={i} position={g.p} rotation={[0, g.yaw, 0]} size={g.size} paper={g.paper} ribbon={g.ribbon} />
      ))}
      {benches.map((b, i) => (
        <group key={i} position={b.p} rotation={[0, b.yaw, 0]}>
          {[0.42, 0.52, 0.62].map((yy, k) => (
            <mesh key={k} material={SM.timber} position={[0, yy + (k > 0 ? 0.12 : 0), k === 0 ? 0 : -0.22]} rotation={[k > 0 ? -0.2 : 0, 0, 0]}>
              <boxGeometry args={[1.9, 0.06, k === 0 ? 0.42 : 0.12]} />
            </mesh>
          ))}
          {[0.8, -0.8].map((x) => (
            <mesh key={x} material={MAT.iron} position={[x, 0.25, -0.05]}>
              <boxGeometry args={[0.06, 0.5, 0.4]} />
            </mesh>
          ))}
          <mesh material={SM.roofSnow} position={[0, 0.47, 0]}>
            <boxGeometry args={[1.7, 0.05, 0.34]} />
          </mesh>
        </group>
      ))}
    </>
  )
}

/** Warm real lights under the canopy and at the station door (few, unshadowed). */
function StationLights({ count }: { count: number }) {
  const refs = useRef<(THREE.PointLight | null)[]>([])
  const spots = useMemo(() => {
    const all = [PLATFORM.s0 + 30, PLATFORM.s0 + 46, PLATFORM.s0 + 14, PLATFORM.s1 - 8]
    return all.slice(0, count).map((s) => at(s, PLATFORM.edge + 3.2, PLATFORM.height + 3.2))
  }, [count])
  useFrame(() => {
    refs.current.forEach((l) => l && (l.intensity = 42 * stage.track))
    const on = stage.track * (0.4 + 0.6 * stage.exposure)
    SM.window.emissiveIntensity = 2.3 * on
    SM.clock.emissiveIntensity = 1.5 * on
    SM.star.emissiveIntensity = 4 * on
  })
  return (
    <>
      {spots.map((p, i) => (
        <pointLight
          key={i}
          ref={(l) => {
            refs.current[i] = l
          }}
          position={p}
          color="#ffb26b"
          distance={26}
          decay={1.7}
          intensity={0}
        />
      ))}
    </>
  )
}

/** Snow berm hiding the platform's rear foundation and blending it into the terrain. */
function Berm() {
  const g = useMemo(() => {
    const off = PLATFORM.edge + PLATFORM.depth
    const steps = 40
    const pos: number[] = []
    const idx: number[] = []
    for (let i = 0; i <= steps; i++) {
      const s = PLATFORM.s0 - 6 + ((PLATFORM.s1 - PLATFORM.s0 + 12) * i) / steps
      for (const [o, yy] of [[off - 0.3, PLATFORM.height + 0.1], [off + 3, PLATFORM.height * 0.95], [off + 9, 0.6], [off + 16, 0]] as const) {
        const p = at(s, o)
        const gy = groundHeight(p.x, p.z)
        const endFade = Math.min(1, Math.min(i, steps - i) / 4)
        pos.push(p.x, Math.max(gy - 0.15, THREE.MathUtils.lerp(gy - 0.3, yy, endFade)), p.z)
      }
    }
    for (let i = 0; i < steps; i++)
      for (let k = 0; k < 3; k++) {
        const a = i * 4 + k
        idx.push(a, a + 1, a + 4, a + 1, a + 5, a + 4)
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }, [])
  const m = useMemo(() => {
    const mm = SM.roofSnow.clone()
    mm.side = THREE.DoubleSide
    return mm
  }, [])
  return <mesh geometry={g} material={m} receiveShadow />
}

export function Station({ pointLights = 2 }: { pointLights?: number }) {
  return (
    <group>
      <Baked>
        <Platform />
        <Berm />
        <Canopy />
        <StationHouse />
        <ChristmasTree s={PLATFORM.s0 + 9} off={PLATFORM.edge + 4.2} />
        <PlatformProps />
      </Baked>
      <StationLights count={pointLights} />
    </group>
  )
}
