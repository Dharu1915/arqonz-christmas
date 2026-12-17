import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mulberry32 } from '../../lib/noise'
import { selectStep } from '../director/director'
import { DYNAMIC } from '../train/parts'
import { B, C, card, DM, Gable, Holo, MAT, text, type Draw } from './kit'
import { opened, show } from './showcase'

/** Five districts around a central plaza, in the order of the panel's steps. */
const DISTRICTS: { name: string; p: [number, number]; h: number }[] = [
  { name: 'Products', p: [-7.2, 4.2], h: 5 },
  { name: 'Professionals', p: [-7.4, -5], h: 9.5 },
  { name: 'Projects', p: [0.4, -8.6], h: 12 },
  { name: 'Properties', p: [7.8, -4.2], h: 9 },
  { name: 'Services', p: [6.8, 5], h: 5.2 },
]
const HUB = new THREE.Vector3(0, 1.6, 0)

/** Tower body plus a merged grid of lit windows on all four sides. */
function Tower({ p, w, d, h, m, seed }: { p: [number, number, number]; w: number; d: number; h: number; m: THREE.Material; seed: number }) {
  const win = useMemo(() => {
    const r = mulberry32(seed)
    const out: THREE.BufferGeometry[][] = [[], []]
    const rows = Math.floor((h - 0.8) / 0.75)
    const sides: [number, number, number][] = [
      [w, d, 0],
      [w, d, Math.PI],
      [d, w, Math.PI / 2],
      [d, w, -Math.PI / 2],
    ]
    for (const [len, depth, rot] of sides) {
      const cols = Math.max(2, Math.floor(len / 0.62))
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const v = r()
          if (v < 0.28) continue
          const g = new THREE.PlaneGeometry(0.36, 0.46)
          g.translate(((x + 0.5) / cols - 0.5) * (len - 0.3), 0.75 + y * 0.75, depth / 2 + 0.02)
          g.rotateY(rot)
          out[v > 0.8 ? 1 : 0].push(g)
        }
    }
    return out.map((g) => mergeGeometries(g)!)
  }, [])
  return (
    <group position={p}>
      <B m={m} s={[w, h, d]} p={[0, h / 2, 0]} cast />
      <mesh geometry={win[0]} material={DM.warm} />
      <mesh geometry={win[1]} material={DM.turq} />
      <B m={DM.snow} s={[w + 0.12, 0.18, d + 0.12]} p={[0, h + 0.08, 0]} />
    </group>
  )
}

const HOMES: [number, number, number][] = [
  [-2.2, 1.6, 0.3],
  [0.6, 2.2, -0.2],
  [2.4, 0.6, -0.7],
]

export function MarketplaceBuilding() {
  const [prod, prof, proj, prop, serv] = DISTRICTS.map((d) => d.p)
  return (
    <>
      <C m={DM.slate} a={[14, 14.4, 0.5, 64]} p={[0, 0.05, 0]} cast />
      <C m={DM.turq} a={[14.05, 14.05, 0.08, 64]} p={[0, 0.24, 0]} />
      <C m={DM.snow} a={[13.8, 13.8, 0.06, 64]} p={[0, 0.32, 0]} />
      {DISTRICTS.map((d) => (
        <B key={d.name} m={DM.slate} s={[1.1, 0.04, Math.hypot(...d.p)]} p={[d.p[0] / 2, 0.37, d.p[1] / 2]} r={[0, Math.atan2(d.p[0], d.p[1]), 0]} />
      ))}
      <C m={DM.stone} a={[2, 2.2, 0.4, 32]} p={[0, 0.5, 0]} />
      <C m={MAT.brass} a={[0.2, 0.5, 1]} p={[0, 1.1, 0]} />

      {/* products: showroom with display windows and material stacks */}
      <group position={[prod[0], 0.35, prod[1]]}>
        <B m={DM.white} s={[5, 2.4, 3.6]} p={[0, 1.2, 0]} cast />
        <B m={DM.warm} s={[4.4, 1.4, 0.06]} p={[0, 1, 1.82]} />
        <B m={DM.teal} s={[5.4, 0.5, 4]} p={[0, 2.6, 0]} />
        <B m={DM.snow} s={[5.3, 0.16, 3.9]} p={[0, 2.92, 0]} />
        {[DM.clay, MAT.brass, DM.green].map((m, i) => (
          <B key={i} m={m} s={[0.8, 0.8, 0.5]} p={[-1.6 + i * 1.6, 0.5, 2.3]} />
        ))}
        <B m={DM.clay} s={[2.4, 3.8, 2.4]} p={[-1.2, 2, -2.6]} cast />
        <B m={DM.snow} s={[2.5, 0.16, 2.5]} p={[-1.2, 3.95, -2.6]} />
      </group>

      {/* professionals: studios and workspaces */}
      <Tower p={[prof[0], 0.35, prof[1]]} w={3} d={3} h={8.6} m={DM.teal} seed={3} />
      <Tower p={[prof[0] + 2.7, 0.35, prof[1] - 1.8]} w={2.2} d={2.2} h={5.6} m={DM.slate} seed={4} />
      <Tower p={[prof[0] - 2, 0.35, prof[1] + 2.7]} w={2.4} d={2} h={4} m={DM.white} seed={5} />

      {/* projects: a tower rising behind its scaffold */}
      <group position={[proj[0], 0.35, proj[1]]}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <B key={i} m={DM.concrete} s={[4, 0.22, 3.4]} p={[0, 0.2 + i * 1.5, 0]} cast />
        ))}
        {[-1.8, 0, 1.8].flatMap((x) => [-1.5, 1.5].map((z) => <B key={`${x}${z}`} m={DM.concrete} s={[0.24, 8, 0.24]} p={[x, 4, z]} />))}
        {[-2.3, -0.8, 0.8, 2.3].map((x) => (
          <B key={x} m={MAT.brass} s={[0.06, 8.6, 0.06]} p={[x, 4.3, 2.1]} />
        ))}
        {[2, 3.5, 5, 6.5, 8].map((y) => (
          <B key={y} m={DM.oak} s={[4.8, 0.07, 0.5]} p={[0, y, 2]} />
        ))}
        {[1, 2.5].map((y) => (
          <B key={y} m={DM.warmDim} s={[3.4, 0.9, 0.05]} p={[0, y, 1.4]} />
        ))}
        <B m={DM.hiVis} s={[0.35, 12, 0.35]} p={[3.4, 6, -0.6]} cast />
      </group>

      {/* properties: homes and an apartment block */}
      <Tower p={[prop[0], 0.35, prop[1] - 1.6]} w={3.2} d={2.6} h={8} m={DM.white} seed={8} />
      {HOMES.map(([x, z, r]) => (
        <group key={x} position={[prop[0] + x, 0.35, prop[1] + z]} rotation={[0, r, 0]}>
          <B m={DM.plaster} s={[1.9, 1.3, 1.6]} p={[0, 0.65, 0]} cast />
          <B m={DM.warm} s={[0.5, 0.5, 0.05]} p={[-0.45, 0.75, 0.82]} />
          <B m={DM.clay} s={[0.4, 0.8, 0.05]} p={[0.4, 0.4, 0.82]} />
          <Gable w={1.9} d={1.6} h={0.9} p={[0, 1.3, 0]} />
        </group>
      ))}

      {/* services: supplier depot with a delivery truck */}
      <group position={[serv[0], 0.35, serv[1]]}>
        <B m={DM.green} s={[4.6, 2.8, 3.6]} p={[0, 1.4, 0]} cast />
        {[-1.4, 0, 1.4].map((x) => (
          <B key={x} m={DM.warm} s={[1, 1.7, 0.06]} p={[x, 0.95, 1.83]} />
        ))}
        <Gable w={4.6} d={3.6} h={1.3} p={[0, 2.8, 0]} />
        <B m={MAT.red} s={[1.7, 0.9, 0.9]} p={[-0.4, 0.75, 3]} />
        <B m={DM.white} s={[0.7, 0.75, 0.9]} p={[0.85, 0.65, 3]} />
        {[-0.8, 0.8].map((x) => (
          <C key={x} m={DM.slate} a={[0.22, 0.22, 1, 14]} p={[x, 0.25, 3]} r={[Math.PI / 2, 0, 0]} />
        ))}
      </group>
    </>
  )
}

/** Crane slews and little cars circle the plaza even when nobody is visiting. */
export function MarketplaceAmbient() {
  const jib = useRef<THREE.Group>(null)
  const cars = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (jib.current) jib.current.rotation.y = Math.sin(t * 0.18) * 1.1 + 0.5
    cars.current?.children.forEach((c, i) => {
      const a = t * 0.22 + (i / 5) * Math.PI * 2
      c.position.set(Math.cos(a) * 12.4, 0.55, Math.sin(a) * 12.4)
      c.rotation.y = -a
    })
  })
  const [x, z] = DISTRICTS[2].p
  return (
    <>
      <group ref={jib} position={[x + 3.4, 12.2, z - 0.6]} userData={DYNAMIC}>
        <B m={DM.hiVis} s={[7.5, 0.28, 0.28]} p={[-2.4, 0, 0]} />
        <B m={DM.concrete} s={[0.9, 0.7, 0.6]} p={[1.7, -0.2, 0]} />
        <B m={MAT.iron} s={[0.04, 3, 0.04]} p={[-4.8, -1.5, 0]} />
        <B m={MAT.brass} s={[0.8, 0.4, 0.4]} p={[-4.8, -3.1, 0]} />
      </group>
      <group ref={cars} userData={DYNAMIC}>
        {[DM.teal, MAT.red, DM.white, MAT.brass, DM.green].map((m, i) => (
          <group key={i}>
            <B m={m} s={[0.5, 0.36, 1]} />
            <B m={DM.warm} s={[0.4, 0.1, 0.04]} p={[0, 0, 0.52]} />
          </group>
        ))}
      </group>
    </>
  )
}

const tag =
  (s: string): Draw =>
  (c, w, h) => {
    card(c, w, h)
    text(c, s, w / 2, h / 2, h * 0.36, '#e9fffc', 600, 'center')
  }

/** Connection arcs run hub → district; the chosen district lifts its sign. Districts are clickable. */
export function MarketplaceShow() {
  const signs = useRef<(THREE.Group | null)[]>([])
  const ring = useRef<THREE.Mesh>(null)
  const pulse = useRef<THREE.Group>(null)
  const goal = useMemo(() => new THREE.Vector3(), [])
  const arcs = useMemo(
    () =>
      DISTRICTS.map((d) => {
        const end = new THREE.Vector3(d.p[0], d.h, d.p[1])
        const mid = HUB.clone().lerp(end, 0.5).setY(d.h + 3)
        const curve = new THREE.QuadraticBezierCurve3(HUB, mid, end)
        const mat = new THREE.MeshBasicMaterial({ color: '#14d6ca', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
        return { curve, mat, geo: new THREE.TubeGeometry(curve, 30, 0.045, 6) }
      }),
    [],
  )
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime
    const k = opened(0.6, 1.4)
    const e = 1 - Math.exp(-Math.min(delta, 0.05) * 5)
    arcs.forEach((a, i) => {
      const active = show.step === i
      a.mat.opacity += ((active ? 1 : 0.28) * k - a.mat.opacity) * e
      const s = signs.current[i]
      if (s) s.scale.setScalar(THREE.MathUtils.lerp(s.scale.x, (active ? 1.35 : 0.85) * k + 0.001, e))
      const b = pulse.current?.children[i]
      if (b) a.curve.getPoint((t * 0.28 + i * 0.2) % 1, b.position)
    })
    if (ring.current) {
      const d = DISTRICTS[show.step] ?? DISTRICTS[0]
      ring.current.position.lerp(goal.set(d.p[0], 0.45, d.p[1]), e)
      ring.current.scale.setScalar(k * (1 + 0.04 * Math.sin(t * 3)) + 0.001)
    }
  })
  const click = (i: number) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    selectStep(i)
  }
  return (
    <group userData={DYNAMIC}>
      {arcs.map((a, i) => (
        <mesh key={i} geometry={a.geo} material={a.mat} />
      ))}
      <group ref={pulse}>
        {DISTRICTS.map((d) => (
          <mesh key={d.name} material={DM.gold}>
            <sphereGeometry args={[0.17, 12, 8]} />
          </mesh>
        ))}
      </group>
      <mesh ref={ring} material={DM.cyan} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[3.9, 0.07, 6, 64]} />
      </mesh>
      {DISTRICTS.map((d, i) => (
        <group key={d.name} position={[d.p[0], 0, d.p[1]]}>
          <group
            ref={(g) => {
              signs.current[i] = g
            }}
            position={[0, d.h + 1.2, 0]}
          >
            <Holo draw={tag(d.name)} size={[3.4, 1]} />
          </group>
          <mesh
            position={[0, d.h / 2, 0]}
            onClick={click(i)}
            onPointerOver={() => (document.body.style.cursor = 'pointer')}
            onPointerOut={() => (document.body.style.cursor = '')}
          >
            <cylinderGeometry args={[3.6, 3.6, d.h + 1, 12]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
