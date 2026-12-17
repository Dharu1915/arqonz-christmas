import * as THREE from 'three'
import { RAIL_GAUGE, TRACK_Y, TRAIN_INTRO_S, sToU, trackCurve } from '../world'

/** Height of the rail head: wheels sit here. */
export const RAIL_TOP = TRACK_Y + 0.07 + 0.16
export const WHEEL_X = RAIL_GAUGE / 2 + 0.03

/**
 * Live train kinematics. `s` is the arc-length position of the locomotive's
 * front buffer; the train runs toward decreasing s. Written by the Director's
 * timelines, read by every train component each frame.
 */
export const train = {
  s: TRAIN_INTRO_S,
  speed: 0, // m/s, derived each frame
  distance: 0, // odometer, drives wheel rotation
  lights: 0, // headlamp + decoration brightness (0..1)
  cabGlow: 1,
}

/** Consist, front to back. `bogies` are offsets (m) from the car's front face. */
export interface CarSpec {
  id: string
  length: number
  bogies: [number, number]
}
export const CONSIST: CarSpec[] = [
  { id: 'loco', length: 12.4, bogies: [2.2, 9.6] },
  { id: 'tender', length: 6.6, bogies: [1.4, 5.2] },
  { id: 'coach-a', length: 14, bogies: [2.4, 11.6] },
  { id: 'coach-b', length: 14, bogies: [2.4, 11.6] },
]
export const CAR_GAP = 0.9

/** Arc-length of each car's front face given the train's front position. */
export function carFrontS(index: number, frontS = train.s) {
  let s = frontS
  for (let i = 0; i < index; i++) s += CONSIST[i].length + CAR_GAP
  return s
}

const a = new THREE.Vector3()
const b = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)
const m = new THREE.Matrix4()

/**
 * Pose a car on the curved track from its two bogie points, exactly as a real
 * car sits on rails. The car's local +Z faces the direction of travel.
 */
export function poseCar(obj: THREE.Object3D, spec: CarSpec, frontS: number) {
  const sf = frontS + spec.bogies[0]
  const sr = frontS + spec.bogies[1]
  trackCurve.getPointAt(sToU(sf), a)
  trackCurve.getPointAt(sToU(sr), b)
  // centre of the car body sits between bogies, shifted so the body length is honoured
  const mid = (spec.bogies[0] + spec.bogies[1]) / 2
  const dir = a.clone().sub(b).normalize() // rear → front
  obj.position.copy(a).add(b).multiplyScalar(0.5).addScaledVector(dir, mid - spec.length / 2)
  obj.position.y = RAIL_TOP
  m.lookAt(a, b, UP) // Matrix4.lookAt aims +Z from target to eye: rear → front
  obj.quaternion.setFromRotationMatrix(m)
}
