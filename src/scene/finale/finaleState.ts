import * as THREE from 'three'
import type { DestinationId } from '../../data/destinations'
import { useExperience } from '../../state/experienceStore'
import { padSites, STATION_HOUSE, trackFrame, treePlace } from '../world'

/**
 * Grand Transformation controls, animated by the director and read by the
 * scene each frame. After the finale they simply stay at their final values,
 * so the village remains lit and connected.
 */
const seen = useExperience.getState().finaleSeen ? 1 : 0
export const fin = {
  net: seen, // turquoise pathways drawn, 0..1
  flow: seen, // golden particles travelling
  tree: seen, // great tree lit from the ground up
  burst: 99, // seconds since the tree's star ignited
}

/** Everything lit. Larger than the village, so the wave is well past. */
export const WAVE_FULL = 340

const station = trackFrame(STATION_HOUSE.s)
/** Where the light starts: the station, where the visitor's journey began. */
export const waveFrom = new THREE.Vector2(station.p.x - station.side.x * STATION_HOUSE.offset, station.p.z - station.side.z * STATION_HOUSE.offset)

/** Shared by building materials and the snow: a circle of light that grows from the station. */
export const wake = {
  uWave: { value: WAVE_FULL },
  uWaveFrom: { value: waveFrom },
  uRing: { value: 0 }, // brightness of the wavefront on the snow
}

const VERTEX = `#include <project_vertex>
  vWake = distance((modelMatrix * vec4(transformed, 1.0)).xz, uWaveFrom);`

/** Let a glowing building material be switched on by the passing wave. */
export function wakeable(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wake)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uWaveFrom;\nvarying float vWake;')
      .replace('#include <project_vertex>', VERTEX)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWave;\nvarying float vWake;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float behind = uWave - vWake;
         totalEmissiveRadiance *= mix(0.04, 1.0, smoothstep(0.0, 12.0, behind)) + 1.6 * smoothstep(0.0, 8.0, behind) * exp(-max(behind, 0.0) / 14.0);`,
      )
  }
  mat.customProgramCacheKey = () => 'wake'
  return mat
}

/** Has the light reached this spot? 0..1 */
export const awake = (x: number, z: number) => THREE.MathUtils.smoothstep(wake.uWave.value - Math.hypot(x - waveFrom.x, z - waveFrom.y), 0, 14)

type Node = DestinationId | 'tree' | 'station'
/** Who is connected to whom. The two previews are not part of the network yet. */
export const LINKS: [Node, Node][] = [
  ['station', 'designiq'], ['station', 'procurement'], ['designiq', 'procurement'],
  ['designiq', 'vastuiq'], ['procurement', 'aqiq'], ['vastuiq', 'tree'], ['aqiq', 'tree'],
  ['vastuiq', 'skillpro'], ['aqiq', 'marketplace'], ['tree', 'skillpro'], ['tree', 'marketplace'], ['skillpro', 'marketplace'],
]
/** Centre and clear radius of a node. */
export function nodeAt(n: Node): { x: number; y: number; z: number; r: number } {
  if (n === 'tree') return { ...pick(treePlace()), r: 12 }
  if (n === 'station') return { x: waveFrom.x, y: 1, z: waveFrom.y, r: 11 }
  return { ...pick(padSites().find((p) => p.id === n)!), r: 16.5 }
}
const pick = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y, z: p.z })
