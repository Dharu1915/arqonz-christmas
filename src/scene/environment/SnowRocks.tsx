import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mulberry32, simplex2 } from '../../lib/noise'
import { distToTrack, groundHeight, inStationArea } from '../world'

/**
 * Snow-capped boulders and low snowy shrubs that dress the foreground
 * and give the open snowfield scale. Low enough never to block the
 * hero sightline to the approaching train.
 */
function boulderGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 3)
  const p = g.attributes.position as THREE.BufferAttribute
  const col = new Float32Array(p.count * 3)
  const rock = new THREE.Color('#2c3538')
  const snow = new THREE.Color('#eef5f8')
  const c = new THREE.Color()
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const n = simplex2(v.x * 1.7 + v.z, v.y * 1.7) * 0.22 + simplex2(v.x * 4, v.z * 4) * 0.08
    v.multiplyScalar(1 + n)
    v.y *= 0.62
    p.setXYZ(i, v.x, v.y, v.z)
    // snow settles on the upper, outward-facing surface
    const snowAmt = THREE.MathUtils.smoothstep(v.y + n * 0.6, -0.05, 0.3)
    c.copy(rock).lerp(snow, snowAmt)
    col.set([c.r, c.g, c.b], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

export function SnowRocks({ count = 160 }: { count?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geometry = useMemo(() => boulderGeometry(), [])

  const matrices = useMemo(() => {
    const rand = mulberry32(17)
    const out: THREE.Matrix4[] = []
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    let tries = 0
    while (out.length < count && tries < count * 40) {
      tries++
      const z = 40 - Math.pow(rand(), 1.8) * 420
      const x = (rand() - 0.5) * 220
      const d = distToTrack(x, z)
      if (d < 4.5 || inStationArea(x, z)) continue
      const near = d < 16 ? 1 : 0.55
      const s = (0.35 + Math.pow(rand(), 2.2) * 1.6) * near
      const y = groundHeight(x, z, d) - s * 0.25
      e.set((rand() - 0.5) * 0.3, rand() * Math.PI * 2, (rand() - 0.5) * 0.3)
      q.setFromEuler(e)
      out.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s * (1 + rand() * 0.6), s, s)))
    }
    return out
  }, [count])

  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    matrices.forEach((mat, i) => m.setMatrixAt(i, mat))
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [matrices])

  return (
    <instancedMesh ref={ref} args={[geometry, undefined, matrices.length]} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.85} envMapIntensity={0.35} />
    </instancedMesh>
  )
}
