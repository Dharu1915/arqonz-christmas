import * as THREE from 'three'

/**
 * The animated-film look, shared by every lit model in the world:
 *  - light wraps softly around forms instead of ending in a hard line;
 *  - a gentle rim picks shapes out from the night.
 * Patching the shader chunks here (before any material compiles) keeps all
 * models consistent and costs no extra draw calls. Import before the scene.
 */
const chunk = THREE.ShaderChunk as Record<string, string>

const swap = (name: string, from: string, to: string) => {
  if (!chunk[name].includes(from)) {
    console.warn(`look: ${name} has changed in this version of three; soft light skipped`)
    return
  }
  chunk[name] = chunk[name].replace(from, to)
}

if (!chunk.opaque_fragment.includes('filmRim')) {
  swap(
    'lights_physical_pars_fragment',
    'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
    // Diffuse only: highlights must still vanish at the true edge of the light.
    `float softWrap = saturate( ( dot( geometryNormal, directLight.direction ) + 0.32 ) / 1.32 ) - dotNL;
	reflectedLight.directDiffuse += ( irradiance + softWrap * directLight.color ) * diffuseBRDF * ( 1.0 - F );`,
  )
  // Scaled by the sky light, so it fades in and out with the scene's exposure.
  swap(
    'opaque_fragment',
    'gl_FragColor = vec4(',
    `#ifdef STANDARD
  float filmRim = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 );
  outgoingLight += reflectedLight.indirectDiffuse * filmRim * vec3( 1.0, 1.15, 1.3 ) * 0.9;
#endif
gl_FragColor = vec4(`,
  )
}

/* ---------------- rounded shapes ---------------- */

/** Box with pillowy edges. Normals blend across the bevel, so few triangles look smooth. */
export function softBox(w: number, h: number, d: number, radius = 0.22, steps = 1) {
  const half = [w / 2, h / 2, d / 2]
  const r = Math.min(radius, Math.min(...half) * 0.62)
  const n = steps * 2 + 1
  const g = new THREE.BoxGeometry(1, 1, 1, n, n, n)
  const p = g.attributes.position as THREE.BufferAttribute
  const nor = g.attributes.normal as THREE.BufferAttribute
  const at = (v: number, size: number) => {
    // grid lines: the first and last `steps` cells form the bevel, the middle cell the flat face
    const i = Math.round((v + 0.5) * n)
    return i <= steps ? { core: -(size - r), k: i / steps - 1 } : { core: size - r, k: (i - steps - 1) / steps }
  }
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    const a = [at(p.getX(i), half[0]), at(p.getY(i), half[1]), at(p.getZ(i), half[2])]
    v.set(a[0].k, a[1].k, a[2].k)
    // spread grid steps evenly around the arc
    v.set(Math.tan((v.x * Math.PI) / 4), Math.tan((v.y * Math.PI) / 4), Math.tan((v.z * Math.PI) / 4)).normalize()
    p.setXYZ(i, a[0].core + v.x * r, a[1].core + v.y * r, a[2].core + v.z * r)
    nor.setXYZ(i, v.x, v.y, v.z)
  }
  return g
}

/** Solid of revolution with rounded rims, matching CylinderGeometry's frame. */
export function softCylinder(top: number, bottom: number, h: number, segments: number, radius = 0.2) {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0.0001, -h / 2)]
  const rim = (r: number, y: number, dir: 1 | -1) => {
    const b = Math.min(radius, h * 0.4, r * 0.5)
    const arc = [0, 0.5, 1].map((k) => {
      const a = (k * Math.PI) / 2
      return new THREE.Vector2(r - b + Math.sin(a) * b, y + dir * (b - Math.cos(a) * b))
    })
    return [new THREE.Vector2(Math.max(0.0002, (r - b) * 0.96), y), ...arc]
  }
  pts.push(...rim(bottom, -h / 2, 1), ...rim(top, h / 2, -1).reverse(), new THREE.Vector2(0.0001, h / 2))
  return new THREE.LatheGeometry(pts, segments)
}

/** Puffy five-pointed star, facing +Z. */
export function softStar(radius: number, depth: number) {
  const shape = new THREE.Shape()
  const pt = (i: number) => {
    const a = Math.PI / 2 + (i * Math.PI) / 5
    const r = radius * (i % 2 ? 0.56 : 1)
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)
  }
  // Start on an edge and curve through every corner, so no point is sharp.
  for (let i = 0; i < 10; i++) {
    const a = pt(i)
    const before = pt(i + 9).lerp(a, 0.68)
    const after = a.clone().lerp(pt(i + 1), 0.32)
    if (i === 0) shape.moveTo(before.x, before.y)
    else shape.lineTo(before.x, before.y)
    shape.quadraticCurveTo(a.x, a.y, after.x, after.y)
  }
  shape.closePath()
  const b = depth * 0.45
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth * 0.1, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 4 })
  g.center()
  return g
}

const _a = new THREE.Vector3()
/** Tree-top stars turn toward the visitor with a gentle sway, so they never show edge-on. */
export function faceViewer(o: THREE.Object3D, camera: THREE.Camera, t: number) {
  o.getWorldPosition(_a)
  o.rotation.y = Math.atan2(camera.position.x - _a.x, camera.position.z - _a.z) + Math.sin(t * 0.8) * 0.35
}

/** Weak GPUs: round only the parts large enough to notice, with fewer segments. */
let fine = true
export function simplifyShapes() {
  fine = false
}

const cache = new Map<string, THREE.BufferGeometry>()
const near = (a: number, b: number) => Math.abs(a - b) < 1e-3

/** Rounded stand-in for a plain box or cylinder; anything else passes through untouched. */
export function soften(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = (g as THREE.BoxGeometry).parameters as unknown as Record<string, number | boolean> | undefined
  if (!p || (g.type !== 'BoxGeometry' && g.type !== 'CylinderGeometry')) return g
  // Geometry that was moved or turned after creation no longer matches its parameters.
  if (!g.boundingBox) g.computeBoundingBox()
  const size = g.boundingBox!.getSize(new THREE.Vector3())
  const mid = g.boundingBox!.getCenter(new THREE.Vector3())
  if (mid.length() > 1e-3 && g.type === 'BoxGeometry') return g
  const key = `${g.type}:${Object.values(p).join()}`
  const hit = cache.get(key)
  if (hit) return hit
  let out: THREE.BufferGeometry = g
  if (g.type === 'BoxGeometry') {
    const [w, h, d] = [p.width as number, p.height as number, p.depth as number]
    if (!near(size.x, w) || !near(size.y, h) || !near(size.z, d)) return g
    if (Math.min(w, h, d) >= (fine ? 0.07 : 0.2)) out = softBox(w, h, d, 0.24, fine && Math.min(w, h, d) > 0.9 ? 2 : 1)
  } else {
    const [t, b, h, seg] = [p.radiusTop as number, p.radiusBottom as number, p.height as number, p.radialSegments as number]
    if (!near(size.y, h) || Math.abs(mid.y) > 1e-3 || p.openEnded || (p.thetaLength as number) < 6.28) return g
    const r = Math.max(t, b)
    if (seg >= 6 && r >= (fine ? 0.09 : 0.2) && h >= (fine ? 0.07 : 0.2)) out = softCylinder(t, b, h, Math.max(Math.min(seg, fine ? 99 : 32), r > 1 ? 28 : 14), 0.22)
  }
  cache.set(key, out)
  return out
}
