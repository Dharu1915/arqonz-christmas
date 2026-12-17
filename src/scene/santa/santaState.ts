import * as THREE from 'three'

/**
 * Santa's performance controls. The Director (and clicks on Santa) set the
 * action and expression; the Santa component blends poses toward them.
 */
export type SantaAction = 'idle' | 'wave' | 'present' | 'point'

export const santa = {
  action: 'idle' as SantaAction,
  look: 0.3, // 0..1 how strongly he watches the visitor
  smile: 0.4, // 0..1
  pointTarget: null as THREE.Vector3 | null, // world-space target for 'point'
  timer: 0,
  rest: 'idle' as SantaAction, // action to fall back to after a timed gesture
}

/** Play a gesture for `seconds`, then return to the resting action. */
export function playGesture(action: SantaAction, seconds = 3.4) {
  santa.action = action
  santa.timer = seconds
  santa.smile = 1
}

export function setRest(action: SantaAction) {
  santa.rest = action
  if (santa.timer <= 0) santa.action = action
}

export function tickSanta(dt: number) {
  if (santa.timer > 0) {
    santa.timer -= dt
    if (santa.timer <= 0) santa.action = santa.rest
  }
}
