import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mulberry32, simplex2 } from '../../lib/noise'

/** Procedural geometry for Santa. Units are metres; he stands 1.75 m tall. */

export function coatGeometry() {
  // Profile of a belted velvet coat: flared hem, round belly, sloping shoulders.
  const profile: [number, number][] = [
    [0.001, 0.56], [0.37, 0.56], [0.395, 0.64], [0.425, 0.78], [0.445, 0.92], [0.45, 1.02],
    [0.44, 1.12], [0.405, 1.24], [0.35, 1.35], [0.275, 1.45], [0.18, 1.52], [0.09, 1.56], [0.001, 1.57],
  ]
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 48)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    // belly pushes forward; back stays flatter; soft cloth folds
    const belly = THREE.MathUtils.smoothstep(y, 0.75, 1.02) * (1 - THREE.MathUtils.smoothstep(y, 1.1, 1.38))
    const front = Math.max(0, z)
    const fold = simplex2(Math.atan2(z, x) * 3.2, y * 3) * 0.008 + simplex2(x * 14, y * 9 + z * 14) * 0.004
    const k = 1 + fold
    p.setXYZ(i, x * k, y, (z * (z > 0 ? 1.04 : 0.86) + belly * 0.05 * (front > 0 ? 1 : 0)) * k)
  }
  g.computeVertexNormals()
  g.translate(0, -1.0, 0) // pivot at the waist
  return g
}

/** Fluffy white fur: a torus or any base geometry roughened with clumpy noise. */
export function furTorus(R: number, r: number, flattenZ = 1) {
  const g = new THREE.TorusGeometry(R, r, 10, 56)
  return furify(g, r * 0.35, flattenZ)
}
export function furify(g: THREE.BufferGeometry, amount: number, flattenZ = 1) {
  const p = g.attributes.position as THREE.BufferAttribute
  const n = g.attributes.normal as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const k = (simplex2(x * 38 + z * 21, y * 38 - z * 17) * 0.75 + simplex2(x * 70, y * 70 + z * 50) * 0.15) * amount
    p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, (z + n.getZ(i) * k) * flattenZ)
  }
  g.computeVertexNormals()
  return g
}

/** Fur strip running down the front of the coat, following the belly. */
export function frontTrimGeometry() {
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= 14; i++) {
    const y = 0.58 + (i / 14) * 0.94
    const r = y < 1.02 ? 0.385 + (y - 0.58) * 0.148 : 0.45 - Math.pow((y - 1.02) / 0.5, 1.6) * 0.33
    pts.push(new THREE.Vector3(0, y - 1.0, r * 1.04 + 0.02 + (y > 0.75 && y < 1.35 ? 0.045 : 0)))
  }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.05, 10, false)
  return furify(g, 0.011)
}

/** Clumpy curls: many small ellipsoids merged into one fluffy mass. */
function curls(count: number, place: (i: number, rand: () => number) => { p: [number, number, number]; s: [number, number, number] }, seed: number) {
  const rand = mulberry32(seed)
  const geos: THREE.BufferGeometry[] = []
  const e = new THREE.Euler()
  for (let i = 0; i < count; i++) {
    const { p, s } = place(i, rand)
    const g = new THREE.IcosahedronGeometry(1, 2)
    const pos = g.attributes.position as THREE.BufferAttribute
    const seedOff = rand() * 50
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k)
      const q = 1 + simplex2(x * 2.2 + seedOff, y * 2.2 + z * 2) * 0.12
      pos.setXYZ(k, x * q, y * q, z * q)
    }
    e.set((rand() - 0.5) * 0.8, rand() * Math.PI, (rand() - 0.5) * 0.8)
    g.scale(...s)
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(e))
    g.translate(...p)
    geos.push(g) // keeps the analytic smooth normals, so curls shade softly
  }
  return mergeGeometries(geos)!
}

/** Full, wavy beard falling onto the chest (local to the head group). */
export function beardGeometry() {
  return curls(
    92,
    (i, rand) => {
      const v = Math.pow(i / 92, 0.85)
      const u = (rand() - 0.5) * 2 * 1.25 * (1 - v * 0.35)
      const w = 0.135 * (1 - Math.pow(v, 2.2)) + 0.03
      const y = 0.055 - v * 0.33 + (rand() - 0.5) * 0.03
      const z = 0.055 + Math.cos(u) * 0.088 * (1 - v * 0.1) + (rand() - 0.5) * 0.02
      const sz = 0.04 + rand() * 0.016 - v * 0.006
      return { p: [Math.sin(u) * w, y, z], s: [sz, sz * 1.35, sz * 0.9] }
    },
    21,
  )
}

export function moustacheGeometry() {
  return curls(
    22,
    (i, rand) => {
      const side = i % 2 === 0 ? 1 : -1
      const t = Math.floor(i / 2) / 10
      const x = side * (0.012 + t * 0.085)
      const y = 0.088 - t * 0.022 + Math.sin(t * Math.PI) * 0.012 + t * t * 0.022
      const z = 0.135 - t * 0.032
      const sz = 0.021 * (1 - t * 0.45) + rand() * 0.004
      return { p: [x, y, z], s: [sz * 1.15, sz, sz] }
    },
    9,
  )
}

export function hairGeometry() {
  return curls(
    46,
    (i, rand) => {
      const a = THREE.MathUtils.lerp(1.15, Math.PI * 2 - 1.15, i / 46) // behind the ears, around the back
      const y = 0.02 + rand() * 0.14
      return { p: [Math.sin(a) * 0.125, y, Math.cos(a) * 0.122], s: [0.032, 0.036, 0.03] }
    },
    33,
  )
}

/** Soft velvet stocking cap, flopped to one side. Returns cone + tip position. */
export function hatGeometry() {
  const H = 0.36
  const g = new THREE.ConeGeometry(0.142, H, 28, 12, true)
  g.translate(0, H / 2, 0)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const t = y / H
    const wr = 1 + simplex2(Math.atan2(z, x) * 2, y * 14) * 0.05 * t
    p.setXYZ(i, x * wr + 0.17 * t * t, y - 0.13 * t * t, z * wr - 0.05 * t * t)
  }
  g.computeVertexNormals()
  return { geo: g, tip: new THREE.Vector3(0.17, H - 0.13, -0.05) }
}
