import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { fbm, mulberry32 } from '../../lib/noise'
import { blocksHeroSightline, distToTrack, groundHeight, inStationArea } from '../world'
import { GROUND_SIZE } from './SnowTerrain'

/**
 * Procedural snow-laden spruce. Stacked, slightly drooping tiers; the upper
 * face of each tier is coloured with settled snow, the underside stays deep
 * green. One geometry, rendered as a single InstancedMesh.
 * (Production: swap for an optimised GLB spruce with the same pivot/scale.)
 */
export function buildSpruce(seed: number, snowAmount = 1) {
  const rand = mulberry32(seed)
  const parts: THREE.BufferGeometry[] = []
  const green = new THREE.Color('#14352c')
  const greenLight = new THREE.Color('#2a5a47')
  const snow = new THREE.Color('#f4f9fb')
  const trunkCol = new THREE.Color('#2b1d16')

  const trunk = new THREE.CylinderGeometry(0.12, 0.2, 1.6, 6, 1)
  trunk.translate(0, 0.8, 0)
  paint(trunk, () => trunkCol)
  parts.push(trunk)

  const tiers = 6
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1)
    const radius = THREE.MathUtils.lerp(2.3, 0.55, k) * (0.92 + rand() * 0.16)
    const height = THREE.MathUtils.lerp(2.6, 1.5, k)
    const y = 1.1 + t * 1.25
    const cone = new THREE.ConeGeometry(radius, height, 9, 3, true)
    // droop & jag the rim so silhouettes are not perfect cones
    const p = cone.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const vy = p.getY(i)
      if (vy < -height / 2 + 0.01) {
        const jag = 0.82 + rand() * 0.32
        p.setXYZ(i, p.getX(i) * jag, vy - rand() * 0.35, p.getZ(i) * jag)
      }
    }
    cone.translate(0, y + height / 2, 0)
    const base = y
    paint(cone, (vx, vy, vz) => {
      const rel = (vy - base) / height // 0 bottom .. 1 top
      const sn = THREE.MathUtils.smoothstep(rel, 0.05, 0.42) * (0.8 + 0.2 * Math.sin(vx * 7 + vz * 5))
      return green.clone().lerp(greenLight, rel * 0.6).lerp(snow, Math.min(1, sn) * snowAmount)
    })
    parts.push(cone)
  }
  const tip = new THREE.ConeGeometry(0.28, 1.1, 6, 1)
  tip.translate(0, 1.1 + tiers * 1.25 + 0.9, 0)
  paint(tip, () => green.clone().lerp(snow, snowAmount))
  parts.push(tip)

  const merged = mergeGeometries(parts.map((g) => g.toNonIndexed()))!
  merged.computeVertexNormals()
  return merged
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
      if (d < 7 + rand() * 6) continue
      if (blocksHeroSightline(x, z) || inStationArea(x, z)) continue
      // Clustered groves with clearings.
      const grove = fbm(x * 0.012 + 4, z * 0.012 - 9, 3)
      const nearTrackBoost = d < 40 ? 0.15 : 0
      if (grove + nearTrackBoost < -0.08 + rand() * 0.25) continue
      const y = groundHeight(x, z, d)
      const scale = (0.65 + rand() * 0.75) * (d < 25 ? 0.85 : 1.05)
      pos.set(x, y - 0.25, z)
      q.setFromAxisAngle(up, rand() * Math.PI * 2)
      s.set(scale * (0.9 + rand() * 0.2), scale * (0.9 + rand() * 0.3), scale * (0.9 + rand() * 0.2))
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
      <meshStandardMaterial vertexColors roughness={0.9} metalness={0} envMapIntensity={0.3} side={THREE.DoubleSide} />
    </instancedMesh>
  )
}
