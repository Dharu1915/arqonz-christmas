import * as THREE from 'three'

/**
 * Smooth, sculpted forms for Santa. Units are metres; he stands 1.95 m to the
 * top of his hat, about half of it head and beard. Forward is +Z.
 */
export const WAIST = 0.72
export const NECK = 1.2
/** The body is a little shallower than it is wide. */
export const DEPTH = 0.88

const { smoothstep, lerp } = THREE.MathUtils

/** Pear-shaped coat; pivot at the waist. */
const COAT: [number, number][] = [
  [0.001, 0.47], [0.41, 0.47], [0.43, 0.55], [0.428, 0.66], [0.42, 0.74], [0.414, 0.82], [0.395, 0.93],
  [0.355, 1.04], [0.295, 1.13], [0.21, 1.2], [0.11, 1.25], [0.001, 1.27],
]
export function coatGeometry() {
  const curve = new THREE.SplineCurve(COAT.slice(1).map(([r, y]) => new THREE.Vector2(r, y - WAIST)))
  const g = new THREE.LatheGeometry([new THREE.Vector2(0.001, 0.47 - WAIST), ...curve.getPoints(36)], 48)
  g.scale(1, 1, DEPTH)
  g.computeVertexNormals()
  return g
}

/** Puffy band of fur (or a belt) around Y, with a rounded cross-section. */
export function band(radius: number, thickness: number, height: number, depth = 1) {
  const pts: THREE.Vector2[] = []
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * Math.PI * 2
    const c = Math.cos(a)
    const s = Math.sin(a)
    // a squared-off circle reads as a stuffed roll rather than a ring
    pts.push(new THREE.Vector2(radius + (Math.sign(c) * Math.pow(Math.abs(c), 0.75) * thickness) / 2, (Math.sign(s) * Math.pow(Math.abs(s), 0.75) * height) / 2))
  }
  const g = new THREE.LatheGeometry(pts, 48)
  g.scale(1, 1, depth)
  g.computeVertexNormals()
  return g
}

/** A tube whose thickness changes along its length: [x, y, z, radius] per knot. */
export function taper(knots: [number, number, number, number][], around = 20, steps = 40) {
  const curve = new THREE.CatmullRomCurve3(knots.map(([x, y, z]) => new THREE.Vector3(x, y, z)))
  const g = new THREE.TubeGeometry(curve, steps, 1, around, false)
  const p = g.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (around + 1)) / steps
    const c = curve.getPointAt(t)
    // radii are given per knot, so find where this point sits between knots
    const u = curve.getUtoTmapping(t, 0) * (knots.length - 1)
    const k = Math.min(knots.length - 2, Math.floor(u))
    const r = lerp(knots[k][3], knots[k + 1][3], smoothstep(u - k, 0, 1))
    v.fromBufferAttribute(p, i).sub(c).multiplyScalar(r).add(c)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

/** Cream strip down the front of the coat, following the belly. */
export function frontTrimGeometry() {
  const pts = COAT.filter(([r, y]) => y > 0.5 && r > 0.15).map(([r, y]) => new THREE.Vector3(0, y - WAIST, r * DEPTH))
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.042, 14, false)
  g.scale(1.45, 1, 1)
  g.computeVertexNormals()
  return g
}

/**
 * Full beard, local to the head: wraps up to the ears at the sides, dips below
 * the moustache in the middle and falls in soft locks to a rounded point.
 */
export function beardGeometry() {
  const g = new THREE.SphereGeometry(1, 96, 64)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const nx = p.getX(i), ny = p.getY(i), nz = p.getZ(i)
    const down = Math.max(0, -ny)
    const narrow = 1 - 0.3 * Math.pow(down, 1.6)
    let x = nx * 0.262 * narrow
    let y = 0.05 + ny * (ny > 0 ? 0.26 : 0.34)
    // the lower half rests forward on his belly
    let z = 0.045 + nz * 0.225 * (1 - 0.12 * down) + 0.27 * Math.pow(down, 1.15)
    // locks: shallow valleys that sweep inward toward the tip
    const a = Math.atan2(nx, Math.max(nz, 0.02))
    const lock = Math.abs(Math.sin(a * 6 + Math.sin(ny * 3) * 0.35 * Math.sign(a)))
    const show = smoothstep(down, 0.02, 0.45) * smoothstep(nz, -0.2, 0.3)
    const cut = (1 - Math.pow(lock, 0.55)) * 0.15 * show
    x *= 1 - cut
    z -= cut * 0.28 * Math.max(nz, 0)
    y += down * cut * 0.5
    // open the top for the face
    const line = lerp(0.1, 0.27, smoothstep(Math.abs(x), 0.1, 0.225))
    if (y > line) y = line + (y - line) * 0.06
    p.setXYZ(i, x, y, z)
  }
  g.computeVertexNormals()
  return g
}

/** One half of the moustache, sweeping out from under the nose and curling up. */
export function moustacheGeometry(side: 1 | -1) {
  return taper(
    [
      [side * -0.004, 0.158, 0.262, 0.016],
      [side * 0.045, 0.152, 0.272, 0.042],
      [side * 0.105, 0.128, 0.25, 0.045],
      [side * 0.165, 0.128, 0.205, 0.03],
      [side * 0.205, 0.165, 0.165, 0.004],
    ],
    18,
    30,
  )
}

/** Velvet cap that rises, folds over and droops to one side. */
export function hatGeometry() {
  return taper([
    [0, -0.01, 0, 0.232],
    [0.005, 0.08, -0.01, 0.215],
    [0.04, 0.17, -0.02, 0.165],
    [0.14, 0.215, -0.02, 0.115],
    [0.25, 0.165, -0.005, 0.075],
    [0.32, 0.05, 0.01, 0.04],
  ], 28, 48)
}
export const HAT_TIP = new THREE.Vector3(0.335, 0.005, 0.012)

/** Rounded rectangular belt buckle with an open middle. */
export function buckleGeometry() {
  const rect = (w: number, h: number, r: number, s: THREE.Shape | THREE.Path) => {
    s.moveTo(-w + r, -h)
    s.lineTo(w - r, -h)
    s.quadraticCurveTo(w, -h, w, -h + r)
    s.lineTo(w, h - r)
    s.quadraticCurveTo(w, h, w - r, h)
    s.lineTo(-w + r, h)
    s.quadraticCurveTo(-w, h, -w, h - r)
    s.lineTo(-w, -h + r)
    s.quadraticCurveTo(-w, -h, -w + r, -h)
    return s
  }
  const shape = rect(0.1, 0.085, 0.03, new THREE.Shape()) as THREE.Shape
  shape.holes.push(rect(0.062, 0.047, 0.012, new THREE.Path()))
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelOffset: -0.004, bevelSegments: 3, curveSegments: 6 })
  g.center()
  return g
}
