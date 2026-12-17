import { Html } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useExperience } from '../../state/experienceStore'
import { santaInteract } from '../director/director'
import { MAT } from '../train/materials'
import { BULB_COLORS, FairyLights, GiftBox } from '../train/parts'
import {
  beardGeometry, coatGeometry, frontTrimGeometry, furify, furTorus, hairGeometry, hatGeometry, moustacheGeometry,
} from './santaGeometry'
import { santa, type SantaAction } from './santaState'

const SM = {
  velvet: new THREE.MeshPhysicalMaterial({ color: '#c8141f', roughness: 0.72, sheen: 1, sheenColor: new THREE.Color('#ff7d78'), sheenRoughness: 0.45 }),
  fur: new THREE.MeshPhysicalMaterial({ color: '#fffaf2', roughness: 1, sheen: 0.6, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.8 }),
  hair: new THREE.MeshPhysicalMaterial({ color: '#fffaf4', roughness: 0.75, sheen: 0.8, sheenColor: new THREE.Color('#fff8ee'), sheenRoughness: 0.5 }),
  skin: new THREE.MeshPhysicalMaterial({ color: '#f5b592', roughness: 0.52, sheen: 0.5, sheenColor: new THREE.Color('#ff9a86'), sheenRoughness: 0.5 }),
  blush: new THREE.MeshPhysicalMaterial({ color: '#f08a78', roughness: 0.5, sheen: 0.5, sheenColor: new THREE.Color('#ff8f80') }),
  leather: new THREE.MeshPhysicalMaterial({ color: '#3a2a2c', roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
  mitten: new THREE.MeshPhysicalMaterial({ color: '#1f9c78', roughness: 0.8, sheen: 0.8, sheenColor: new THREE.Color('#9fe8cf'), sheenRoughness: 0.6 }),
  sclera: new THREE.MeshPhysicalMaterial({ color: '#f7f4ef', roughness: 0.15, clearcoat: 1 }),
  iris: new THREE.MeshPhysicalMaterial({ color: '#3f8fd0', roughness: 0.1, clearcoat: 1 }),
  pupil: new THREE.MeshBasicMaterial({ color: '#05070a' }),
  glint: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  lip: new THREE.MeshStandardMaterial({ color: '#b5443f', roughness: 0.5 }),
}

/** Joint angles (radians) the rig is damped toward every frame. */
interface Pose {
  spineX: number; spineY: number; spineZ: number
  headX: number; headY: number; headZ: number
  rShX: number; rShZ: number; rElX: number; rElZ: number; rWrZ: number
  lShX: number; lShZ: number; lElX: number
  index: number; gift: number; brow: number
}
const REST: Pose = {
  spineX: 0, spineY: 0, spineZ: 0, headX: 0, headY: 0, headZ: 0,
  rShX: -0.12, rShZ: 0.16, rElX: -0.35, rElZ: 0, rWrZ: 0,
  lShX: -0.12, lShZ: -0.16, lElX: -0.35,
  index: 1.35, gift: 0, brow: 0,
}

function targetPose(action: SantaAction, t: number, pointYaw: number): Pose {
  const breathe = Math.sin(t * 1.35)
  const p: Pose = { ...REST, spineX: 0.015 * breathe, headZ: Math.sin(t * 0.5) * 0.02 }
  switch (action) {
    case 'wave': {
      const w = Math.sin(t * 7.2)
      return { ...p, rShX: -0.22, rShZ: 2.25 + 0.06 * w, rElX: 0, rElZ: 0.35 + 0.42 * w, rWrZ: 0.22 * Math.sin(t * 7.2 - 0.6), index: 0.3, spineZ: -0.05, headZ: 0.07, brow: 1 }
    }
    case 'present':
      return { ...p, rShX: -1.02, rShZ: -0.16, rElX: -0.72, lShX: -1.02, lShZ: 0.16, lElX: -0.72, gift: 1, spineX: 0.09, headX: 0.12, brow: 0.8 }
    case 'point':
      return { ...p, rShX: -1.42, rShZ: 0.18 + Math.max(-0.4, pointYaw * 0.35), rElX: -0.06, index: 0, spineY: pointYaw * 0.35, headY: pointYaw * 0.45, brow: 0.6 }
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
  const lids = useRef<(THREE.Mesh | null)[]>([])
  const brows = useRef<(THREE.Mesh | null)[]>([])
  const cheeks = useRef<(THREE.Mesh | null)[]>([])
  const mouth = useRef<THREE.Mesh>(null)
  const pose = useRef<Pose>({ ...REST })
  const blink = useRef({ next: 2, t: 0 })
  const smile = useRef(0.4)

  const says = useExperience((s) => ((s.phase === 'destination') === (role === 'guide') ? s.santaSays : null))

  const g = useMemo(() => {
    const hatG = hatGeometry()
    return {
      coat: coatGeometry(),
      trim: frontTrimGeometry(),
      hem: furTorus(0.375, 0.075),
      collar: furTorus(0.14, 0.06),
      cuff: furTorus(0.085, 0.045),
      bootCuff: furTorus(0.1, 0.04),
      beard: beardGeometry(),
      moustache: moustacheGeometry(),
      hair: hairGeometry(),
      hat: hatG.geo,
      hatTip: hatG.tip,
      hatBrim: furTorus(0.134, 0.047),
      pom: furify(new THREE.SphereGeometry(0.068, 22, 16), 0.012),
    }
  }, [])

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
    const pitch = THREE.MathUtils.clamp(-Math.atan2(_c.y - 1.68, Math.hypot(_c.x, _c.z)), -0.45, 0.45)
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
    if (hat.current) hat.current.rotation.z = -0.08 + Math.sin(t * 1.1) * 0.02 - P.spineZ * 0.6
    rSh.current?.rotation.set(P.rShX, 0, P.rShZ)
    rEl.current?.rotation.set(P.rElX, 0, P.rElZ)
    rWr.current?.rotation.set(0, 0, P.rWrZ)
    lSh.current?.rotation.set(P.lShX, 0, P.lShZ)
    lEl.current?.rotation.set(P.lElX, 0, 0)
    if (index.current) index.current.rotation.x = P.index
    if (gift.current) {
      gift.current.scale.setScalar(Math.max(0.0001, P.gift))
      gift.current.position.y = 0.16 + Math.sin(t * 2) * 0.012
    }

    // expression: smile lifts cheeks, squints the eyes, widens the mouth
    smile.current += (santa.smile - smile.current) * (1 - Math.exp(-dt * 4))
    const s = smile.current
    mouth.current?.scale.set(0.8 + s * 0.65, 0.6 + s * 0.9, 1)
    cheeks.current.forEach((c, i) => c?.position.set((i ? -1 : 1) * 0.068, 0.092 + s * 0.012, 0.098))
    brows.current.forEach((b) => b && (b.position.y = 0.036 + P.brow * 0.01))

    // natural blinking, plus a light happy squint
    const b = blink.current
    b.next -= dt
    if (b.next <= 0) {
      b.t = 0.16
      b.next = 2.2 + Math.random() * 3.5
    }
    b.t = Math.max(0, b.t - dt)
    const blinkAmt = b.t > 0 ? Math.sin((1 - b.t / 0.16) * Math.PI) : 0
    const lid = -0.5 + s * 0.24 + blinkAmt * 1.4
    lids.current.forEach((l) => l && (l.rotation.x = lid))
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
      {/* legs & boots (mostly hidden by the cab wall) */}
      {[0.12, -0.12].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh material={SM.velvet} position={[0, 0.42, 0]}>
            <cylinderGeometry args={[0.11, 0.1, 0.4, 16]} />
          </mesh>
          <mesh geometry={g.bootCuff} material={SM.fur} position={[0, 0.27, 0]} rotation={[Math.PI / 2, 0, 0]} />
          <mesh material={SM.leather} position={[0, 0.14, 0]}>
            <cylinderGeometry args={[0.09, 0.1, 0.24, 16]} />
          </mesh>
          <mesh material={SM.leather} position={[0, 0.05, 0.07]} scale={[1, 0.6, 1.7]}>
            <sphereGeometry args={[0.09, 16, 10]} />
          </mesh>
        </group>
      ))}

      {/* spine pivots at the waist (y = 1.0) */}
      <group ref={spine} position={[0, 1.0, 0]}>
        <mesh geometry={g.coat} material={SM.velvet} castShadow />
        <mesh geometry={g.trim} material={SM.fur} />
        <mesh geometry={g.hem} material={SM.fur} position={[0, -0.43, 0]} rotation={[Math.PI / 2, 0, 0]} />
        {/* belt & buckle */}
        <mesh material={SM.leather} position={[0, 0.02, 0.0625]} scale={[1.005, 1, 1.005]}>
          <cylinderGeometry args={[0.458, 0.46, 0.1, 40, 1, true]} />
        </mesh>
        <mesh material={MAT.brass} position={[0, 0.02, 0.578]}>
          <boxGeometry args={[0.13, 0.1, 0.02]} />
        </mesh>
        <mesh material={SM.leather} position={[0, 0.02, 0.587]}>
          <boxGeometry args={[0.085, 0.058, 0.01]} />
        </mesh>
        <mesh material={MAT.brass} position={[0, 0.02, 0.592]}>
          <boxGeometry args={[0.012, 0.058, 0.01]} />
        </mesh>
        <mesh geometry={g.collar} material={SM.fur} position={[0, 0.53, 0.02]} rotation={[Math.PI / 2 - 0.15, 0, 0]} />

        {/* right arm (visitor's right) — waves and points */}
        <group ref={rSh} position={[0.29, 0.4, 0]}>
          <mesh material={SM.velvet} position={[0, -0.13, 0]} castShadow>
            <capsuleGeometry args={[0.1, 0.16, 8, 18]} />
          </mesh>
          <group ref={rEl} position={[0, -0.27, 0]}>
            <mesh material={SM.velvet}>
              <sphereGeometry args={[0.098, 18, 12]} />
            </mesh>
            <mesh material={SM.velvet} position={[0, -0.1, 0]} castShadow>
              <capsuleGeometry args={[0.09, 0.13, 8, 18]} />
            </mesh>
            <mesh geometry={g.cuff} material={SM.fur} position={[0, -0.22, 0]} rotation={[Math.PI / 2, 0, 0]} />
            <group ref={rWr} position={[0, -0.25, 0]}>
              <mesh material={SM.mitten} position={[0, -0.05, 0]} scale={[0.95, 1.15, 0.7]}>
                <sphereGeometry args={[0.075, 18, 12]} />
              </mesh>
              <mesh material={SM.mitten} position={[-0.055, -0.035, 0.01]} rotation={[0, 0, 0.7]}>
                <capsuleGeometry args={[0.026, 0.04, 6, 12]} />
              </mesh>
              <group ref={index} position={[0, -0.1, 0]}>
                <mesh material={SM.mitten} position={[0, -0.035, 0]}>
                  <capsuleGeometry args={[0.024, 0.055, 6, 12]} />
                </mesh>
              </group>
              {[0.022, -0.022].map((x) => (
                <mesh key={x} material={SM.mitten} position={[x, -0.105, 0.008]} rotation={[0.35, 0, 0]}>
                  <capsuleGeometry args={[0.025, 0.02, 6, 12]} />
                </mesh>
              ))}
            </group>
          </group>
        </group>

        {/* left arm */}
        <group ref={lSh} position={[-0.29, 0.4, 0]}>
          <mesh material={SM.velvet} position={[0, -0.13, 0]} castShadow>
            <capsuleGeometry args={[0.1, 0.16, 8, 18]} />
          </mesh>
          <group ref={lEl} position={[0, -0.27, 0]}>
            <mesh material={SM.velvet}>
              <sphereGeometry args={[0.098, 18, 12]} />
            </mesh>
            <mesh material={SM.velvet} position={[0, -0.1, 0]} castShadow>
              <capsuleGeometry args={[0.09, 0.13, 8, 18]} />
            </mesh>
            <mesh geometry={g.cuff} material={SM.fur} position={[0, -0.22, 0]} rotation={[Math.PI / 2, 0, 0]} />
            <mesh material={SM.mitten} position={[0, -0.3, 0]} scale={[0.95, 1.15, 0.7]}>
              <sphereGeometry args={[0.075, 18, 12]} />
            </mesh>
            <mesh material={SM.mitten} position={[0.05, -0.285, 0.01]} rotation={[0, 0, -0.7]}>
              <capsuleGeometry args={[0.026, 0.04, 6, 12]} />
            </mesh>
          </group>
        </group>

        {/* the golden gift he presents */}
        <group ref={gift} position={[0, 0.16, 0.6]} scale={0.0001}>
          <GiftBox size={[0.34, 0.28, 0.34]} paper={4} ribbon="red" />
          <FairyLights points={sparkle} palette={BULB_COLORS.gold} size={0.18} seed={4} driver={() => pose.current.gift} />
        </group>

        {/* ---------- head ---------- */}
        <group ref={head} position={[0, 0.54, 0.03]} scale={1.32}>
          <mesh material={SM.skin} position={[0, 0.115, 0]} scale={[0.95, 1.06, 0.98]} castShadow>
            <sphereGeometry args={[0.125, 32, 24]} />
          </mesh>
          <mesh material={SM.blush} position={[0, 0.102, 0.14]} scale={[1.5, 1.2, 1.25]}>
            <sphereGeometry args={[0.025, 18, 12]} />
          </mesh>
          {[0, 1].map((i) => (
            <mesh
              key={i}
              ref={(m) => {
                cheeks.current[i] = m
              }}
              material={SM.blush}
              scale={[1.25, 1.05, 0.62]}
            >
              <sphereGeometry args={[0.034, 18, 12]} />
            </mesh>
          ))}
          {/* eyes */}
          {[1, -1].map((sd, i) => (
            <group key={sd} position={[sd * 0.046, 0.148, 0.094]} scale={1.5}>
              <mesh material={SM.sclera}>
                <sphereGeometry args={[0.019, 18, 14]} />
              </mesh>
              <mesh material={SM.iris} position={[0, 0, 0.0105]} scale={[1, 1, 0.75]}>
                <sphereGeometry args={[0.0145, 18, 14]} />
              </mesh>
              <mesh material={SM.pupil} position={[0, 0, 0.0172]} scale={[1, 1, 0.5]}>
                <sphereGeometry args={[0.0092, 14, 10]} />
              </mesh>
              {/* catchlight */}
              <mesh material={SM.glint} position={[0.005, 0.006, 0.0212]}>
                <sphereGeometry args={[0.0026, 8, 6]} />
              </mesh>
              <mesh
                ref={(m) => {
                  lids.current[i] = m
                }}
                material={SM.skin}
              >
                <sphereGeometry args={[0.0232, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
              </mesh>
              {/* round gold spectacles */}
              <mesh material={MAT.brass} position={[0, -0.004, 0.028]}>
                <torusGeometry args={[0.027, 0.0026, 8, 28]} />
              </mesh>
              {/* bushy brow */}
              <mesh
                ref={(m) => {
                  brows.current[i] = m
                }}
                material={SM.hair}
                position={[0, 0.036, 0.018]}
                rotation={[0, 0, Math.PI / 2 + sd * 0.18]}
              >
                <capsuleGeometry args={[0.0115, 0.024, 6, 12]} />
              </mesh>
            </group>
          ))}
          <mesh material={MAT.brass} position={[0, 0.143, 0.137]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.003, 0.003, 0.03, 8]} />
          </mesh>
          <mesh ref={mouth} material={SM.lip} position={[0, 0.054, 0.2]} rotation={[0.1, 0, Math.PI]}>
            <torusGeometry args={[0.024, 0.0085, 10, 24, Math.PI]} />
          </mesh>
          <mesh geometry={g.hair} material={SM.hair} />
          <mesh geometry={g.beard} material={SM.hair} castShadow />
          <mesh geometry={g.moustache} material={SM.hair} />

          {/* hat */}
          <group ref={hat} position={[0, 0.2, -0.012]} rotation={[-0.12, 0, -0.08]}>
            <mesh geometry={g.hat} material={SM.velvet} castShadow />
            <mesh geometry={g.hatBrim} material={SM.fur} position={[0, 0.012, 0]} rotation={[Math.PI / 2, 0, 0]} />
            <mesh geometry={g.pom} material={SM.fur} position={[g.hatTip.x + 0.02, g.hatTip.y - 0.03, g.hatTip.z]} />
          </group>
        </group>
      </group>

      {says && (
        <Html position={[0, 2.3, 0.2]} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
          <div className={`santa-bubble${role === 'guide' ? ' is-guide' : ''}`} key={says}>{says}</div>
        </Html>
      )}
    </group>
  )
}
