import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { fbm, mulberry32 } from '../../lib/noise'
import { blocksHeroSightline, distToTrack, groundHeight, inStationArea } from '../world'
import { GROUND_SIZE } from './SnowTerrain'

const TIERS = 4
/** [radius, height] up one skirt: tucked underside, fat rounded hem, then a soft shoulder. */
const skirt: [number, number][] = [[0.5, 0.1], [0.94, 0], [1, 0.13], [0.8, 0.4], [0.46, 0.74], [0.02, 1]]
const tier = (t: number) => {
  const k = t / (TIERS - 1)
  return { radius: THREE.MathUtils.lerp(2.75, 1.05, k), height: THREE.MathUtils.lerp(3.5, 2.75, k), base: 1.15 + t * 1.98 }
}
export const SPRUCE_HEIGHT = tier(TIERS - 1).base + tier(TIERS - 1).height

/** Outer radius of the tree at height y (model units), for hanging lights and baubles on it. */
export function spruceRadius(y: number) {
  let out = 0.05
  for (let t = 0; t < TIERS; t++) {
    const { radius, height, base } = tier(t)
    const v = (y - base) / height
    for (let i = 1; i < skirt.length - 1; i++) {
      const [r0, y0] = skirt[i]
      const [r1, y1] = skirt[i + 1]
      if (v >= y0 && v <= y1) out = Math.max(out, radius * THREE.MathUtils.lerp(r0, r1, (v - y0) / (y1 - y0)))
    }
  }
  return out
}

/**
 * Storybook spruce: plump, overlapping skirts with scalloped hems, each
 * wearing a thick pillow of snow. One geometry, rendered as a single
 * InstancedMesh. `detail` adds segments for trees seen up close.
 */
export function buildSpruce(seed: number, snowAmount = 1, detail = 1) {
  const rand = mulberry32(seed)
  const parts: THREE.BufferGeometry[] = []
  const deep = new THREE.Color('#0d5a55')
  const bright = new THREE.Color('#2fa37c')
  const snow = new THREE.Color('#f6fbff')
  const trunkCol = new THREE.Color('#7a4a30')

  const trunk = new THREE.CylinderGeometry(0.3, 0.42, 1.7, 8, 1, true)
  trunk.translate(0, 0.8, 0)
  paint(trunk, () => trunkCol)
  parts.push(trunk)

  const scallops = 6
  for (let t = 0; t < TIERS; t++) {
    const { radius, height, base } = tier(t)
    const turn = rand() * Math.PI
    const g = new THREE.LatheGeometry(skirt.map(([r, y]) => new THREE.Vector2(r, y)), 12 * detail)
    const p = g.attributes.position as THREE.BufferAttribute
    const n = g.attributes.normal as THREE.BufferAttribute
    const col = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const lobe = Math.cos(Math.atan2(z, x) * scallops + turn)
      const hem = 1 - THREE.MathUtils.smoothstep(y, 0.1, 0.75)
      const r = radius * (1 + lobe * 0.07 * hem)
      p.setXYZ(i, x * r, base + y * height - lobe * 0.17 * hem, z * r)
      // the snow pillow stops above the hem and drips lower between the lobes
      const sn = THREE.MathUtils.smoothstep(y + lobe * 0.05, 0.14, 0.38) * snowAmount
      const c = deep.clone().lerp(bright, THREE.MathUtils.smoothstep(y, 0, 0.16)).lerp(snow, sn)
      col.set([c.r, c.g, c.b], i * 3)
      // normals stay those of the smooth skirt, so the tree shades like one soft form
      const v = new THREE.Vector3(n.getX(i), n.getY(i) * (radius / height), n.getZ(i)).normalize()
      n.setXYZ(i, v.x, v.y, v.z)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    parts.push(g)
  }
  return mergeGeometries(parts)!
}

function paint(geo: THREE.BufferGeometry, fn: (x: number, y: number, z: number) => THREE.Color) {
  const p = geo.attributes.position as THREE.BufferAttribute
  const col = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const c = fn(p.getX(i), p.getY(i), p.getZ(i))
    col.set([c.r, c.g, c.b], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
}

export function PineForest({ count, castShadow }: { count: number; castShadow: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geometry = useMemo(() => buildSpruce(5), [])

  const matrices = useMemo(() => {
    const rand = mulberry32(99)
    const out: THREE.Matrix4[] = []
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3()
    const pos = new THREE.Vector3()
    const up = new THREE.Vector3(0, 1, 0)
    const { width, depth, centerZ } = GROUND_SIZE
    let tries = 0
    while (out.length < count && tries < count * 30) {
      tries++
      // Bias sampling toward the near/mid ground where trees are visible.
      const z = centerZ + depth / 2 - 30 - Math.pow(rand(), 1.5) * (depth - 60)
      const x = (rand() - 0.5) * width * 0.92
      const d = distToTrack(x, z)
      if (d < 8 + rand() * 6) continue
      if (blocksHeroSightline(x, z) || inStationArea(x, z)) continue
      // Clustered groves with clearings.
      const grove = fbm(x * 0.012 + 4, z * 0.012 - 9, 3)
      const nearTrackBoost = d < 40 ? 0.15 : 0
      if (grove + nearTrackBoost < -0.08 + rand() * 0.25) continue
      const y = groundHeight(x, z, d)
      const scale = (0.65 + rand() * 0.75) * (d < 25 ? 0.85 : 1.05)
      pos.set(x, y - 0.25, z)
      q.setFromAxisAngle(up, rand() * Math.PI * 2)
      const girth = scale * (0.9 + rand() * 0.35)
      s.set(girth, scale * (0.8 + rand() * 0.4), girth)
      out.push(m.compose(pos, q, s).clone())
    }
    return out
  }, [count])

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    matrices.forEach((mat, i) => mesh.setMatrixAt(i, mat))
    mesh.count = matrices.length
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [matrices])

  return (
    <instancedMesh ref={ref} args={[geometry, undefined, matrices.length]} castShadow={castShadow} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.85} metalness={0} envMapIntensity={0.5} side={THREE.DoubleSide} />
    </instancedMesh>
  )
}
