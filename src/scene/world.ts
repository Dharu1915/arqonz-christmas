import * as THREE from 'three'
import type { DestinationId } from '../data/destinations'
import { fbm, ridged, smoothstep } from '../lib/noise'

/**
 * Single source of truth for the world layout. Terrain, forest, railway,
 * camera paths (and later the train and destinations) all read from here
 * so everything sits on the same ground.
 */

export const TRACK_START_Z = 60
export const TRACK_END_Z = -760
export const RAIL_GAUGE = 1.44
export const TRACK_Y = 0.32

/** Centre-line of the railway as a function of depth. Gentle, cinematic S-curves. */
export function trackX(z: number) {
  return 26 * Math.sin(z * 0.0062 + 0.4) + 8 * Math.sin(z * 0.017 + 1.1) - 18.3
}

const trackPoints: THREE.Vector3[] = []
for (let z = TRACK_START_Z; z >= TRACK_END_Z; z -= 10) {
  trackPoints.push(new THREE.Vector3(trackX(z), TRACK_Y, z))
}
export const trackCurve = new THREE.CatmullRomCurve3(trackPoints, false, 'centripetal')
export const trackLength = trackCurve.getLength()

/** Approximate horizontal distance from a point to the track centre-line. */
export function distToTrack(x: number, z: number) {
  // The track is a function of z, so sample a small z window for a good estimate.
  let best = Infinity
  for (let dz = -24; dz <= 24; dz += 4) {
    const zz = z + dz
    const dx = x - trackX(zz)
    const d = dx * dx + dz * dz
    if (d < best) best = d
  }
  return Math.sqrt(best)
}

function rawGroundHeight(x: number, z: number, dTrack: number) {
  const drifts = fbm(x * 0.045, z * 0.045, 4) * 0.9 + fbm(x * 0.18, z * 0.18, 2) * 0.18
  const bed = smoothstep(2.6, 9, dTrack)
  const hills =
    smoothstep(14, 180, dTrack) * (fbm(x * 0.006 + 3.1, z * 0.006 - 1.7, 5) * 22 + 7) +
    smoothstep(90, 320, dTrack) * ridged(x * 0.004, z * 0.004, 4) * 46
  // Raise ground ever so slightly toward the horizon so the snowfield reads as a valley.
  const valley = smoothstep(-200, -700, z) * 6
  return bed * (drifts + hills + valley) - (1 - bed) * 0.02
}

/** Height of the snowy ground. Flat railway bed, soft drifts, rising hills away from the line. */
export function groundHeight(x: number, z: number, dTrack = distToTrack(x, z)) {
  let h = rawGroundHeight(x, z, dTrack)
  const offRails = smoothstep(4, 11, dTrack) // never lift ground over the line
  // level building plots, blended into the slope around them
  for (const p of padSites()) {
    const d = Math.hypot(x - p.x, z - p.z)
    if (d < PAD_BLEND) h = p.y + (h - p.y) * (1 - (1 - smoothstep(PAD_FLAT, PAD_BLEND, d)) * offRails)
  }
  return h
}

/**
 * Train & station layout in arc-length metres from the near end of the line.
 * The train travels toward decreasing s (toward the viewer) and stops at the station.
 */
export const STATION_STOP_S = 140 // locomotive front buffer when stopped
export const PLATFORM = { s0: 126, s1: 196, edge: 2.35, depth: 6.6, height: 1.05 }
export const STATION_HOUSE = { s: 166, offset: 13.4, width: 15, depth: 7.5 }
export const TRAIN_WAIT_S = trackLength * 0.6 // where the train idles while the title shows
export const TRAIN_INTRO_S = trackLength * 0.7 // where its headlights first appear
export const HERO_EYE = { x: 7.5, z: 22 }


/** Village plots: arc length along the line, and offset (negative = station side). */
const PAD_LAYOUT: Record<DestinationId, { s: number; off: number }> = {
  designiq: { s: 224, off: -50 },
  procurement: { s: 196, off: 44 },
  aqiq: { s: 290, off: 63 },
  vastuiq: { s: 312, off: -66 },
  skillpro: { s: 372, off: -30 },
  marketplace: { s: 350, off: 46 },
  // previews, revealed once the six above have been visited
  agentic: { s: 268, off: -29 },
  land: { s: 243, off: 29 },
}
export const PAD_RADIUS = 16
const PAD_FLAT = 22
const PAD_BLEND = 40
/** Where the map camera hangs above the valley. */
export const MAP_EYE = { s: 92, off: 8, y: 76 }

export interface PadSite {
  id: DestinationId
  x: number
  y: number
  z: number
  yaw: number // faces the map camera
  path: THREE.Vector3[] // lit footpath from the railway to the front gate
}
let pads: PadSite[] | null = null
export function padSites(): PadSite[] {
  if (pads) return pads
  const m = trackFrame(MAP_EYE.s)
  const mx = m.p.x + m.side.x * MAP_EYE.off
  const mz = m.p.z + m.side.z * MAP_EYE.off
  pads = (Object.keys(PAD_LAYOUT) as DestinationId[]).map((id) => {
    const l = PAD_LAYOUT[id]
    const f = trackFrame(l.s)
    const x = f.p.x + f.side.x * l.off
    const z = f.p.z + f.side.z * l.off
    const y = rawGroundHeight(x, z, distToTrack(x, z)) + 0.4
    return { id, x, y, z, yaw: Math.atan2(mx - x, mz - z), path: [] }
  })
  return pads
}
/** Footpath points, resolved once the ground exists. */
export function padPath(p: PadSite) {
  if (p.path.length) return p.path
  const l = PAD_LAYOUT[p.id]
  const f = trackFrame(l.s - 16)
  const sgn = Math.sign(l.off)
  const a = new THREE.Vector3(f.p.x + f.side.x * 4.5 * sgn, 0, f.p.z + f.side.z * 4.5 * sgn)
  const front = new THREE.Vector3(p.x + Math.sin(p.yaw) * PAD_RADIUS, 0, p.z + Math.cos(p.yaw) * PAD_RADIUS)
  const mid = a.clone().lerp(front, 0.55)
  mid.z += 7
  p.path = new THREE.CatmullRomCurve3([a, mid, front]).getPoints(40)
  for (const q of p.path) q.y = groundHeight(q.x, q.z)
  return p.path
}

/** The great Christmas tree at the heart of the village. */
export const TREE_HEIGHT = 31
let tree: THREE.Vector3 | null = null
export function treePlace() {
  if (!tree) {
    const f = trackFrame(322)
    const x = f.p.x - f.side.x * 25
    const z = f.p.z - f.side.z * 25
    tree = new THREE.Vector3(x, groundHeight(x, z) - 0.6, z)
  }
  return tree
}

/** Where wishes are made: a quiet spot by the line, looking up at the Christmas star. */
let wish: { eye: THREE.Vector3; star: THREE.Vector3 } | null = null
export function wishPlace() {
  if (!wish) {
    const f = trackFrame(318)
    const eye = new THREE.Vector3(f.p.x + f.side.x * 7, 4.5, f.p.z + f.side.z * 7)
    wish = { eye, star: eye.clone().add(new THREE.Vector3(0.16, 0.4, -0.9).normalize().multiplyScalar(170)) }
  }
  return wish
}

export const sToU = (s: number) => THREE.MathUtils.clamp(s / trackLength, 0, 1)

/** Track frame at arc length s: point, unit tangent (toward +s), and right-hand side vector. */
export function trackFrame(s: number, out = { p: new THREE.Vector3(), t: new THREE.Vector3(), side: new THREE.Vector3() }) {
  const u = sToU(s)
  trackCurve.getPointAt(u, out.p)
  trackCurve.getTangentAt(u, out.t)
  out.side.set(-out.t.z, 0, out.t.x).normalize() // t × up
  return out
}

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const vx = bx - ax, vz = bz - az
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz)))
  const dx = px - (ax + vx * t), dz = pz - (az + vz * t)
  return Math.sqrt(dx * dx + dz * dz)
}

/** True if a tall object here would block the hero shot of the approaching train. */
export function blocksHeroSightline(x: number, z: number) {
  for (const s of [TRAIN_INTRO_S, (TRAIN_INTRO_S + TRAIN_WAIT_S) / 2, TRAIN_WAIT_S]) {
    const p = trackCurve.getPointAt(sToU(s))
    if (distToSegment(x, z, HERO_EYE.x, HERO_EYE.z, p.x, p.z) < 6) return true
  }
  return false
}

/** True inside the station's footprint (platform, building, forecourt) the tracking camera's lane, or a village plot. */
let stationCentres: [number, number, number][] | null = null
export function inStationArea(x: number, z: number) {
  if (!stationCentres) {
    stationCentres = []
    for (let s = PLATFORM.s0 - 14; s <= PLATFORM.s1 + 14; s += 6) {
      const f = trackFrame(s)
      // station sits on the left (−side) of the line
      stationCentres.push([f.p.x - f.side.x * 12, f.p.z - f.side.z * 12, 15])
    }
    // lane where the tracking camera runs alongside the train
    for (let s = PLATFORM.s1; s <= PLATFORM.s1 + 100; s += 5) {
      const f = trackFrame(s)
      stationCentres.push([f.p.x - f.side.x * 8.5, f.p.z - f.side.z * 8.5, 9])
    }
  }
  const t = treePlace()
  if ((x - t.x) ** 2 + (z - t.z) ** 2 < 15 * 15) return true
  for (const p of padSites()) {
    if ((x - p.x) ** 2 + (z - p.z) ** 2 < 25 * 25) return true
    for (let i = 0; i < 41; i += 4) if ((x - padPath(p)[i].x) ** 2 + (z - padPath(p)[i].z) ** 2 < 16) return true
  }
  for (const [cx, cz, r] of stationCentres) if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return true
  return false
}

/** Moon direction (also the key light direction). */
export const MOON_DIR = new THREE.Vector3(-0.36, 0.3, -0.88).normalize()

export const COLORS = {
  deepTeal: '#003D40',
  brandGreen: '#299474',
  charcoal: '#171B1B',
  turquoise: '#00B9AE',
  white: '#FFFFFF',
  gold: '#D9B77A',
  horizon: '#0b3337',
  warmLight: '#ffb466',
} as const
