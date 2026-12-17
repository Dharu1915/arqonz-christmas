import { Html } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import * as THREE from 'three'
import { ALL_DESTINATIONS, destinationById, type DestinationId } from '../../data/destinations'
import { openPlaces, useExperience } from '../../state/experienceStore'
import { Baked } from '../Baked'
import { stage, visit } from '../director/director'
import { Santa } from '../santa/Santa'
import { awake } from '../finale/finaleState'
import { BULB_COLORS, DYNAMIC, FairyLights, GiftBox } from '../train/parts'
import { PAD_RADIUS, padPath, padSites, type PadSite } from '../world'
import { AqiqAmbient, AqiqBuilding, AqiqShow } from './Aqiq'
import { DesignIQAmbient, DesignIQBuilding, DesignIQShow } from './DesignIQ'
import { C, DM } from './kit'
import { MarketplaceAmbient, MarketplaceBuilding, MarketplaceShow } from './Marketplace'
import { ProcurementBuilding, ProcurementShow } from './Procurement'
import { SecretGift } from './SecretGift'
import { SkillProBuilding, SkillProShow } from './SkillPro'
import { AgenticAmbient, AgenticBuilding, AgenticShow, LandAmbient, LandBuilding, LandShow } from './Upcoming'
import { VastuAmbient, VastuBuilding, VastuShow } from './Vastu'

/** Building (baked), always-on motion, and the story that plays while visiting. */
const PARTS: Record<DestinationId, { Building: ComponentType; Ambient?: ComponentType; Show: ComponentType }> = {
  designiq: { Building: DesignIQBuilding, Ambient: DesignIQAmbient, Show: DesignIQShow },
  procurement: { Building: ProcurementBuilding, Show: ProcurementShow },
  aqiq: { Building: AqiqBuilding, Ambient: AqiqAmbient, Show: AqiqShow },
  vastuiq: { Building: VastuBuilding, Ambient: VastuAmbient, Show: VastuShow },
  skillpro: { Building: SkillProBuilding, Show: SkillProShow },
  marketplace: { Building: MarketplaceBuilding, Ambient: MarketplaceAmbient, Show: MarketplaceShow },
  agentic: { Building: AgenticBuilding, Ambient: AgenticAmbient, Show: AgenticShow },
  land: { Building: LandBuilding, Ambient: LandAmbient, Show: LandShow },
}

const beamVertex = /* glsl */ `
  varying float vY;
  void main() { vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
const beamFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uLevel;
  varying float vY;
  void main() {
    float y = 1.0 - clamp(vY, 0.0, 1.0);
    gl_FragColor = vec4(uColor * y * y * uLevel, 1.0);
  }
`

/** Glowing interaction point: a giant gift in a column of light; turquoise once visited. */
function Marker({ id, number }: { id: DestinationId; number: number }) {
  const onMap = useExperience((s) => s.phase === 'map')
  const finale = useExperience((s) => s.phase === 'finale')
  const site = useMemo(() => padSites().find((s) => s.id === id)!, [id])
  const selected = useExperience((s) => s.selected === id)
  const visited = useExperience((s) => s.visited.includes(id))
  const select = useExperience((s) => s.select)
  const gift = useRef<THREE.Group>(null)
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: beamVertex,
        fragmentShader: beamFragment,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: new THREE.Color() }, uLevel: { value: 0 } },
      }),
    [],
  )
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 4)
    mat.uniforms.uColor.value.set(visited && !finale ? '#00b9ae' : '#ffc266')
    mat.uniforms.uLevel.value += ((onMap ? (selected ? 0.75 : 0.28) : finale ? awake(site.x, site.z) * 0.42 : 0) - mat.uniforms.uLevel.value) * k
    if (gift.current) {
      const s = THREE.MathUtils.lerp(gift.current.scale.x, onMap ? (selected ? 7.5 : 5) : 0.001, k)
      gift.current.scale.setScalar(s)
      gift.current.visible = s > 0.05
      gift.current.rotation.y = t * 0.5 + number
      gift.current.position.y = 15.5 + Math.sin(t * 1.4 + number) * 0.6
    }
  })
  const d = destinationById(id)
  return (
    <group userData={DYNAMIC}>
      <mesh material={mat} position={[0, 17, 0]} renderOrder={7}>
        <cylinderGeometry args={[2.2, 3.4, 34, 24, 1, true]} />
      </mesh>
      <group ref={gift} scale={0.001}>
        <GiftBox size={[0.7, 0.6, 0.7]} paper={number} ribbon={number % 2 ? 'gold' : 'red'} />
      </group>
      {onMap && (
        <Html position={[0, 23, 0]} center zIndexRange={[6, 1]}>
          {/* The navigation panel is the keyboard route; pins are for pointer and touch. */}
          <button
            className={`pin${selected ? ' is-selected' : ''}${visited ? ' is-visited' : ''}`}
            tabIndex={-1}
            onClick={() => (selected ? visit(id) : select(id))}
            onPointerEnter={(e) => e.pointerType === 'mouse' && select(id)}
            aria-label={`${d.place}${visited ? ', visited' : ''}`}
          >
            <span>{d.place}</span>
          </button>
        </Html>
      )}
    </group>
  )
}

function Plot({ site, number }: { site: PadSite; number: number }) {
  const { Building, Ambient, Show } = PARTS[site.id]
  const open = useExperience((s) => s.phase === 'destination' && s.selected === site.id)
  const onMap = useExperience((s) => s.phase === 'map')
  const select = useExperience((s) => s.select)
  const path = useMemo(() => {
    const pts: THREE.Vector3[] = []
    const p = padPath(site)
    for (let i = 0; i < p.length - 1; i += 2) {
      const n = new THREE.Vector3(p[i].z - p[i + 1].z, 0, p[i + 1].x - p[i].x).normalize()
      for (const sd of [1.3, -1.3]) pts.push(p[i].clone().addScaledVector(n, sd).setY(p[i].y + 0.5))
    }
    return pts
  }, [site])
  // The two previews rise out of the snow when they are unlocked.
  const rise = useRef<THREE.Group>(null)
  const up = useRef(destinationById(site.id).upcoming && !useExperience.getState().reducedMotion ? 0 : 1)
  useFrame((_, dt) => {
    if (up.current >= 1 || !rise.current) return
    rise.current.visible = up.current > 0
    const { phase, selected } = useExperience.getState()
    // Slow reveal on the map; quick when the visitor is already on the way here.
    const heading = phase === 'destination' && selected === site.id
    if (phase !== 'map' && phase !== 'finale' && !heading) return
    if (phase === 'finale' && awake(site.x, site.z) < 0.5) return // rises as the light arrives
    up.current = Math.min(1, up.current + Math.min(dt, 0.05) / (heading ? 1.2 : 3.5))
    rise.current.position.y = -18 * (1 - THREE.MathUtils.smootherstep(up.current, 0, 1))
  })
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return // that was a drag
    e.stopPropagation()
    if (useExperience.getState().selected === site.id) visit(site.id)
    else select(site.id)
  }
  return (
    <>
      <FairyLights points={path} palette={BULB_COLORS.warm} size={1.5} seed={number + 100} driver={() => stage.village} />
      <group position={[site.x, site.y, site.z]} rotation={[0, site.yaw, 0]}>
        <group ref={rise} visible={up.current > 0} position={[0, up.current < 1 ? -18 : 0, 0]}>
        <Baked>
          <C m={DM.stone} a={[PAD_RADIUS, PAD_RADIUS + 0.6, 5, 56]} p={[0, -2.62, 0]} />
          <C m={DM.snow} a={[PAD_RADIUS - 0.15, PAD_RADIUS, 0.16, 56]} p={[0, -0.09, 0]} />
          <Building />
        </Baked>
        {Ambient && <Ambient />}
        </group>
        <Marker id={site.id} number={number} />
        {open && <Show />}
        {open && <SecretGift id={site.id} number={number} city={site.id === 'marketplace'} />}
        {open && site.id !== 'marketplace' && (
          <group position={[4.6, 0.02, 7.2]} rotation={[0, -0.3, 0]} scale={1.45}>
            <Santa role="guide" />
          </group>
        )}
        {onMap && (
          <mesh position={[0, 6, 0]} onClick={onClick}>
            <cylinderGeometry args={[15, 16, 13, 10]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} />
          </mesh>
        )}
      </group>
    </>
  )
}

/** One warm light that moves to the open plot. Always mounted, so shaders never recompile. */
function HostLight() {
  const ref = useRef<THREE.PointLight>(null)
  useFrame((_, dt) => {
    const l = ref.current
    if (!l) return
    const { phase, selected } = useExperience.getState()
    const on = phase === 'destination'
    if (on) {
      const s = padSites().find((p) => p.id === selected)!
      l.position.set(s.x + Math.sin(s.yaw) * 13, s.y + 6.5, s.z + Math.cos(s.yaw) * 13)
    }
    l.intensity += ((on ? 190 : 0) - l.intensity) * (1 - Math.exp(-Math.min(dt, 0.05) * 2))
  })
  return <pointLight ref={ref} color="#ffd9a8" distance={34} decay={1.8} intensity={0} />
}

/**
 * The six destinations, then the two previews. Plots are added one at a time once the train is at
 * the station, so neither the opening titles nor the journey pay for them.
 */
export function Village() {
  const phase = useExperience((s) => s.phase)
  const wanted = phase === 'station' || phase === 'map' || phase === 'destination' || phase === 'wish' || phase === 'finale'
  const total = useExperience((s) => openPlaces(s).length)
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!wanted || count >= total) return
    const id = setTimeout(() => setCount(count + 1), count === 0 && phase === 'station' ? 900 : 160)
    return () => clearTimeout(id)
  }, [wanted, count, phase, total])
  return (
    <>
      <HostLight />
      {ALL_DESTINATIONS.slice(0, count).map((d, i) => (
        <Plot key={d.id} site={padSites().find((s) => s.id === d.id)!} number={i} />
      ))}
    </>
  )
}
