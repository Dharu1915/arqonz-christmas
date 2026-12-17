import { Html } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useExperience } from '../../state/experienceStore'
import { santaInteract } from '../director/director'
import { BULB_COLORS, FairyLights, GiftBox } from '../train/parts'
import {
  band, beardGeometry, buckleGeometry, coatGeometry, DEPTH, frontTrimGeometry, HAT_TIP, hatGeometry, moustacheGeometry, NECK, WAIST,
} from './santaGeometry'
import { santa, type SantaAction } from './santaState'

const cloth = (color: string, sheen: string, roughness = 0.75) =>
  new THREE.MeshPhysicalMaterial({ color, roughness, sheen: 0.8, sheenColor: new THREE.Color(sheen), sheenRoughness: 0.5 })
const SM = {
  velvet: cloth('#c41518', '#ff8a6a'),
  fur: cloth('#ffdfb4', '#fff0d8', 0.95),
  hair: cloth('#ffecd2', '#fff6e8', 0.7),
  skin: cloth('#f7b48a', '#ffb08a', 0.5),
  blush: cloth('#f58f6c', '#ff9a7a', 0.5),
  leather: new THREE.MeshPhysicalMaterial({ color: '#6b3520', roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5 }),
  sole: new THREE.MeshStandardMaterial({ color: '#33180f', roughness: 0.7 }),
  gold: new THREE.MeshStandardMaterial({ color: '#f5ab22', metalness: 0.35, roughness: 0.32 }),
  lash: new THREE.MeshStandardMaterial({ color: '#4a2416', roughness: 0.5 }),
  lip: new THREE.MeshStandardMaterial({ color: '#b8322a', roughness: 0.5 }),
}

/** Joint angles (radians) the rig is damped toward every frame. */
interface Pose {
  spineX: number; spineY: number; spineZ: number
  headX: number; headY: number; headZ: number
  rShX: number; rShZ: number; rElX: number; rElZ: number; rWrZ: number
  lShX: number; lShZ: number; lElX: number; lElZ: number
  index: number; fist: number; gift: number; brow: number
}
const REST: Pose = {
  spineX: 0, spineY: 0, spineZ: 0, headX: 0, headY: 0, headZ: 0,
  rShX: -0.12, rShZ: 0.42, rElX: -0.3, rElZ: -0.2, rWrZ: 0,
  // the other hand rests on his hip
  lShX: -0.2, lShZ: 1.2, lElX: -0.75, lElZ: -1.45,
  index: 0.3, fist: 0.35, gift: 0, brow: 0,
}

function targetPose(action: SantaAction, t: number, pointYaw: number): Pose {
  const breathe = Math.sin(t * 1.35)
  const p: Pose = { ...REST, spineX: 0.015 * breathe, headZ: Math.sin(t * 0.5) * 0.02 }
  switch (action) {
    case 'wave': {
      const w = Math.sin(t * 7.2)
      return { ...p, rShX: -0.15, rShZ: 1.3 + 0.05 * w, rElX: -0.15, rElZ: 1.25 + 0.28 * w, rWrZ: 0.2 * Math.sin(t * 7.2 - 0.6), index: 0.05, fist: 0.05, spineZ: 0.04, headZ: -0.07, brow: 1 }
    }
    case 'present':
      return { ...p, rShX: -0.75, rShZ: -0.12, rElX: -0.75, rElZ: -0.25, lShX: -0.75, lShZ: -0.12, lElX: -0.75, lElZ: -0.25, gift: 1, spineX: 0.05, headX: 0.08, brow: 0.8 }
    case 'point':
      return { ...p, rShX: -1.42, rShZ: 0.18 + Math.max(-0.4, -pointYaw * 0.35), rElX: -0.06, rElZ: 0, index: 0, fist: 1.6, spineY: pointYaw * 0.35, headY: pointYaw * 0.45, brow: 0.6 }
    default:
      return p
  }
}

const _v = new THREE.Vector3()
const _c = new THREE.Vector3()

/** `cab` rides the engine; `guide` hosts whichever destination is open. Only one is on stage. */
export function Santa({ role = 'cab' }: { role?: 'cab' | 'guide' }) {
  const root = useRef<THREE.Group>(null)
  const spine = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const hat = useRef<THREE.Group>(null)
  const rSh = useRef<THREE.Group>(null)
  const rEl = useRef<THREE.Group>(null)
  const rWr = useRef<THREE.Group>(null)
  const lSh = useRef<THREE.Group>(null)
  const lEl = useRef<THREE.Group>(null)
  const index = useRef<THREE.Group>(null)
  const gift = useRef<THREE.Group>(null)
  const fist = useRef<THREE.Group>(null)
  const brows = useRef<(THREE.Mesh | null)[]>([])
  const eyes = useRef<(THREE.Mesh | null)[]>([])
  const cheeks = useRef<(THREE.Mesh | null)[]>([])
  const mouth = useRef<THREE.Mesh>(null)
  const pose = useRef<Pose>({ ...REST })
  const smile = useRef(0.4)

  const says = useExperience((s) => ((s.phase === 'destination') === (role === 'guide') ? s.santaSays : null))

  const g = useMemo(
    () => ({
      coat: coatGeometry(),
      trim: frontTrimGeometry(),
      hem: band(0.425, 0.1, 0.15, DEPTH),
      belt: band(0.425, 0.035, 0.1, DEPTH),
      buckle: buckleGeometry(),
      collar: band(0.2, 0.12, 0.1),
      cuff: band(0.092, 0.085, 0.1),
      bootTop: band(0.118, 0.035, 0.06),
      beard: beardGeometry(),
      moustache: [moustacheGeometry(1), moustacheGeometry(-1)],
      hat: hatGeometry(),
      hatBrim: band(0.232, 0.085, 0.125),
    }),
    [],
  )

  const sparkle = useMemo(() => {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2
      pts.push(new THREE.Vector3(Math.cos(a) * (0.28 + (i % 3) * 0.05), 0.12 + (i % 5) * 0.07, Math.sin(a) * (0.28 + (i % 3) * 0.05)))
    }
    return pts
  }, [])

  useFrame(({ clock, camera }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    if (!root.current || !spine.current || !head.current) return
    // too small to see from the title shot: skip drawing him entirely
    root.current.visible = root.current.getWorldPosition(_v).distanceTo(camera.position) < 60
    if (!root.current.visible) return

    // yaw toward a world-space pointing target, in Santa's local frame
    let pointYaw = 0
    if (santa.pointTarget) {
      _v.copy(santa.pointTarget)
      root.current.worldToLocal(_v)
      pointYaw = THREE.MathUtils.clamp(Math.atan2(_v.x, _v.z), -1.2, 1.2)
    }
    const target = targetPose(santa.action, t, pointYaw)

    // watch the visitor: head does most of it, the shoulders follow
    root.current.worldToLocal(_c.copy(camera.position))
    const yaw = THREE.MathUtils.clamp(Math.atan2(_c.x, _c.z), -1.1, 1.1)
    const pitch = THREE.MathUtils.clamp(-Math.atan2(_c.y - 1.45, Math.hypot(_c.x, _c.z)), -0.45, 0.45)
    const look = santa.look * (santa.action === 'point' ? 0.35 : 1)
    target.headY += yaw * 0.68 * look
    target.spineY += yaw * 0.3 * look
    target.headX += pitch * 0.7 * look

    // critically-damped blend; arms move a touch slower than the head
    const P = pose.current
    const kFast = 1 - Math.exp(-dt * 8)
    const kArm = 1 - Math.exp(-dt * 6)
    for (const key of Object.keys(P) as (keyof Pose)[]) {
      const k = key.startsWith('r') || key.startsWith('l') || key === 'gift' ? kArm : kFast
      P[key] += (target[key] - P[key]) * k
    }

    spine.current.rotation.set(P.spineX, P.spineY, P.spineZ)
    spine.current.scale.setScalar(1 + 0.006 * Math.sin(t * 1.35)) // breath
    head.current.rotation.set(P.headX, P.headY, P.headZ)
    if (hat.current) hat.current.rotation.z = -0.05 + Math.sin(t * 1.1) * 0.02 - P.spineZ * 0.6
    rSh.current?.rotation.set(P.rShX, 0, P.rShZ)
    rEl.current?.rotation.set(P.rElX, 0, P.rElZ)
    rWr.current?.rotation.set(0, 0, P.rWrZ)
    lSh.current?.rotation.set(P.lShX, 0, P.lShZ)
    lEl.current?.rotation.set(P.lElX, 0, P.lElZ)
    if (index.current) index.current.rotation.x = P.index
    if (fist.current) fist.current.rotation.x = P.fist
    if (gift.current) {
      gift.current.scale.setScalar(Math.max(0.0001, P.gift))
      gift.current.position.y = 0.0 + Math.sin(t * 2) * 0.012
    }

    // expression: the smile lifts his cheeks, curves the closed eyes and widens the mouth
    smile.current += (santa.smile - smile.current) * (1 - Math.exp(-dt * 4))
    const k = smile.current
    mouth.current?.scale.set(0.9 + k * 0.25, 0.55 + k * 0.4, 1)
    cheeks.current.forEach((c) => c && (c.position.y = 0.205 + k * 0.012))
    eyes.current.forEach((e) => e?.scale.set(1, 0.6 + k * 0.22, 1))
    brows.current.forEach((b) => b && (b.position.y = 0.328 + P.brow * 0.012))
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    santaInteract()
  }

  return (
    <group
      ref={root}
      rotation={[0, role === 'cab' ? -Math.PI / 2 : 0, 0]}
      onClick={onClick}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      {/* he stands on a step in the cab, so his belt clears the window sill */}
      <group position={[0, role === 'cab' ? 0.22 : 0, 0]}>
        {[1, -1].map((sd) => (
          <group key={sd} position={[sd * 0.16, 0, 0]} rotation={[0, sd * 0.2, 0]}>
            <mesh material={SM.velvet} position={[0, 0.4, 0]}>
              <capsuleGeometry args={[0.135, 0.12, 8, 24]} />
            </mesh>
            <mesh geometry={g.bootTop} material={SM.leather} position={[0, 0.265, 0]} />
            <mesh material={SM.leather} position={[0, 0.17, 0]}>
              <cylinderGeometry args={[0.122, 0.115, 0.2, 24]} />
            </mesh>
            <mesh material={SM.leather} position={[0, 0.085, 0.06]} scale={[1, 0.72, 1.45]}>
              <sphereGeometry args={[0.13, 24, 16]} />
            </mesh>
            <mesh material={SM.sole} position={[0, 0.018, 0.06]} scale={[1, 1, 1.45]}>
              <cylinderGeometry args={[0.128, 0.128, 0.036, 28]} />
            </mesh>
          </group>
        ))}

        <group ref={spine} position={[0, WAIST, 0]}>
          <mesh geometry={g.coat} material={SM.velvet} castShadow />
          <mesh geometry={g.trim} material={SM.fur} />
          <mesh geometry={g.hem} material={SM.fur} position={[0, -0.215, 0]} />
          <mesh geometry={g.belt} material={SM.leather} position={[0, 0.02, 0]} />
          <mesh geometry={g.buckle} material={SM.gold} position={[0, 0.02, 0.425]} />
          <mesh material={SM.gold} position={[0.035, 0.02, 0.432]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.01, 0.055, 4, 10]} />
          </mesh>
          <mesh geometry={g.collar} material={SM.fur} position={[0, 0.46, 0]} />

          {/* the arm that waves and points (mirrored, so its joints open outward) */}
          <group scale={[-1, 1, 1]}>
            <group ref={rSh} position={[0.31, 0.35, 0]}>
              <mesh material={SM.velvet} position={[0, -0.09, 0]} castShadow>
                <capsuleGeometry args={[0.112, 0.14, 8, 22]} />
              </mesh>
              <group ref={rEl} position={[0, -0.2, 0]}>
                <mesh material={SM.velvet} position={[0, -0.06, 0]} castShadow>
                  <capsuleGeometry args={[0.104, 0.12, 8, 22]} />
                </mesh>
                <mesh geometry={g.cuff} material={SM.fur} position={[0, -0.17, 0]} />
                <group ref={rWr} position={[0, -0.21, 0]}>
                  <mesh material={SM.leather} position={[0, -0.065, 0]} scale={[1, 1.1, 0.62]}>
                    <sphereGeometry args={[0.083, 22, 16]} />
                  </mesh>
                  {/* thumb */}
                  <mesh material={SM.leather} position={[-0.085, -0.06, 0.012]} rotation={[0, 0, -0.75]}>
                    <capsuleGeometry args={[0.026, 0.05, 6, 14]} />
                  </mesh>
                  <group ref={index} position={[-0.047, -0.125, 0]}>
                    <mesh material={SM.leather} position={[-0.006, -0.035, 0]} rotation={[0, 0, -0.16]}>
                      <capsuleGeometry args={[0.025, 0.06, 6, 14]} />
                    </mesh>
                  </group>
                  <group ref={fist} position={[0, -0.13, 0]}>
                    {[0.0, 0.043, 0.078].map((x, i) => (
                      <mesh key={x} material={SM.leather} position={[x, [-0.04, -0.03, -0.008][i], 0]} rotation={[0, 0, [0.02, 0.18, 0.38][i]]}>
                        <capsuleGeometry args={[0.025 - i * 0.001, 0.06 - i * 0.01, 6, 14]} />
                      </mesh>
                    ))}
                  </group>
                </group>
              </group>
            </group>
          </group>

          {/* the arm that rests on his hip */}
          <group ref={lSh} position={[0.31, 0.35, 0]}>
            <mesh material={SM.velvet} position={[0, -0.09, 0]} castShadow>
              <capsuleGeometry args={[0.112, 0.14, 8, 22]} />
            </mesh>
            <group ref={lEl} position={[0, -0.2, 0]}>
              <mesh material={SM.velvet} position={[0, -0.06, 0]} castShadow>
                <capsuleGeometry args={[0.104, 0.12, 8, 22]} />
              </mesh>
              <mesh geometry={g.cuff} material={SM.fur} position={[0, -0.17, 0]} />
              <mesh material={SM.leather} position={[0, -0.285, 0]} scale={[0.85, 1.25, 0.8]}>
                <sphereGeometry args={[0.088, 22, 16]} />
              </mesh>
              <mesh material={SM.leather} position={[-0.06, -0.265, 0.045]} rotation={[0, 0, -0.5]}>
                <capsuleGeometry args={[0.027, 0.045, 6, 14]} />
              </mesh>
            </group>
          </group>

          {/* the golden gift he presents */}
          <group ref={gift} position={[0, 0, 0.6]} scale={0.0001}>
            <GiftBox size={[0.36, 0.28, 0.32]} paper={4} ribbon="red" />
            <FairyLights points={sparkle} palette={BULB_COLORS.gold} size={0.18} seed={4} driver={() => pose.current.gift} />
          </group>

          {/* ---------- head ---------- */}
          <group ref={head} position={[0, NECK - WAIST - 0.02, 0.03]} scale={1.16}>
            <mesh material={SM.skin} position={[0, 0.23, 0]} scale={[1.04, 1, 1]} castShadow>
              <sphereGeometry args={[0.235, 40, 30]} />
            </mesh>
            <mesh material={SM.hair} position={[0, 0.2, -0.055]} scale={[1.06, 1, 0.95]}>
              <sphereGeometry args={[0.235, 32, 24]} />
            </mesh>
            <mesh material={SM.blush} position={[0, 0.205, 0.262]} scale={[1.12, 1, 0.95]}>
              <sphereGeometry args={[0.05, 24, 18]} />
            </mesh>
            {[1, -1].map((sd, i) => (
              <group key={sd}>
                <mesh material={SM.skin} position={[sd * 0.252, 0.265, 0.02]} rotation={[0, 0, sd * -0.15]} scale={[0.55, 1, 0.75]}>
                  <sphereGeometry args={[0.055, 18, 14]} />
                </mesh>
                <mesh
                  ref={(m) => {
                    cheeks.current[i] = m
                  }}
                  material={SM.blush}
                  position={[sd * 0.118, 0.205, 0.186]}
                  rotation={[0.1, sd * 0.55, 0]}
                  scale={[1.1, 0.85, 0.5]}
                >
                  <sphereGeometry args={[0.06, 22, 16]} />
                </mesh>
                {/* happy closed eye */}
                <mesh
                  ref={(m) => {
                    eyes.current[i] = m
                  }}
                  material={SM.lash}
                  position={[sd * 0.09, 0.262, 0.212]}
                  rotation={[-0.12, sd * 0.4, 0]}
                >
                  <torusGeometry args={[0.035, 0.007, 10, 24, Math.PI]} />
                </mesh>
                {/* bushy brow */}
                <mesh
                  ref={(m) => {
                    brows.current[i] = m
                  }}
                  material={SM.hair}
                  position={[sd * 0.1, 0.328, 0.196]}
                  rotation={[0, sd * 0.45, Math.PI / 2 - sd * 0.28]}
                >
                  <capsuleGeometry args={[0.023, 0.05, 8, 16]} />
                </mesh>
              </group>
            ))}
            <mesh geometry={g.beard} material={SM.hair} castShadow />
            {g.moustache.map((m, i) => (
              <mesh key={i} geometry={m} material={SM.hair} />
            ))}
            <mesh ref={mouth} material={SM.lip} position={[0, 0.108, 0.25]}>
              <sphereGeometry args={[0.032, 20, 14]} />
            </mesh>

            {/* hat */}
            <group ref={hat} position={[0, 0.385, -0.02]} rotation={[-0.14, 0, -0.05]}>
              <mesh geometry={g.hat} material={SM.velvet} castShadow />
              <mesh geometry={g.hatBrim} material={SM.fur} />
              <mesh material={SM.fur} position={HAT_TIP}>
                <sphereGeometry args={[0.072, 26, 18]} />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {says && (
        <Html position={[0, 2.5, 0.2]} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
          <div className={`santa-bubble${role === 'guide' ? ' is-guide' : ''}`} key={says}>{says}</div>
        </Html>
      )}
    </group>
  )
}
