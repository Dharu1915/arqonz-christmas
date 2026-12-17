import gsap from 'gsap'
import * as THREE from 'three'
import { DESTINATIONS, destinationById, type DestinationId } from '../../data/destinations'
import { mixer, score, trainAudio, type Mood } from '../../lib/audio'
import { allVisited, openPlaces, useExperience, WISH_LENGTH, type Phase } from '../../state/experienceStore'
import { resetShow, show, tickShow } from '../destinations/showcase'
import { fin, wake, WAVE_FULL } from '../finale/finaleState'
import { playGesture, santa, setRest, tickSanta, type SantaAction } from '../santa/santaState'
import { train } from '../train/trainState'
import { launchWish } from '../wishes/wishState'
import { HERO_EYE, MAP_EYE, padSites, STATION_STOP_S, TRAIN_INTRO_S, TRAIN_WAIT_S, trackFrame, trackX, treePlace, wishPlace } from '../world'

/**
 * The Director owns cinematic timing. Scene components read these mutable
 * values inside useFrame; UI only ever sees coarse phase changes via the store.
 */
export const stage = {
  exposure: 0, // global brightness fade-in from black
  stars: 0,
  snow: 0,
  mist: 0,
  track: 0, // railway lanterns & station lights igniting
  headlight: 0, // train lights
  village: 0,
}

/** Camera rig targets. The CameraRig damps toward these and layers parallax on top. */
export const cam = {
  px: 3.2, py: 1.25, pz: 34,
  tx: trackX(-60) - 2, ty: 1.6, tz: -60,
  fov: 38,
  drift: 0, // 0 = locked, 1 = gentle handheld breathing
  rate: 3.2, // damping rate (higher = tighter follow, for moving subjects)
  shake: 0, // ground rumble as the engine thunders past
  parallax: 1, // pointer look-around strength; close-ups need far less
  cut: 0, // increment for a hard cut instead of a glide
}

/* ------------------------------------------------------------------ */
/* Shots                                                               */
/* ------------------------------------------------------------------ */

type ShotName = 'static' | 'trackside' | 'tracking' | 'arrival' | 'station' | 'map' | 'visit' | 'wish' | 'rise' | 'tree' | 'greeting' | 'together'
let shot: ShotName = 'static'
let shotTime = 0

const STATIC = {
  start: { px: 3.2, py: 1.25, pz: 34, tx: trackX(-60) - 2, ty: 1.6, tz: -60, fov: 38 },
  hero: { px: HERO_EYE.x, py: 3.4, pz: HERO_EYE.z, tx: trackX(-160) - 6, ty: 4.2, tz: -160, fov: 42 },
}

const TRACKSIDE_S = STATION_STOP_S + 150
const frame = () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), side: new THREE.Vector3() })
const f1 = frame()
const f2 = frame()

/** Place the camera relative to the track: `s` along the line, `off` to the right (negative = station side). */
function eye(s: number, off: number, y: number) {
  trackFrame(s, f1)
  cam.px = f1.p.x + f1.side.x * off
  cam.py = y
  cam.pz = f1.p.z + f1.side.z * off
}
function aim(s: number, off: number, y: number) {
  trackFrame(s, f2)
  cam.tx = f2.p.x + f2.side.x * off
  cam.ty = y
  cam.tz = f2.p.z + f2.side.z * off
}
/** Portrait screens pull back so the engine and Santa stay in frame. */
const portrait = () => window.innerWidth / window.innerHeight < 0.8

const SHOTS: Record<Exclude<ShotName, 'static'>, (time: number) => void> = {
  // Low beside the rails: the engine grows out of the dark and thunders past.
  trackside: () => {
    cam.fov = 34
    cam.rate = 5
    cam.parallax = 0.3
    eye(TRACKSIDE_S, portrait() ? 8 : 6.2, 1.9)
    aim(train.s + 3, 0, 2.6)
    const d = Math.abs(train.s + 6 - TRACKSIDE_S)
    cam.shake = THREE.MathUtils.clamp(1 - d / 45, 0, 1) * Math.min(1, train.speed / 12)
  },
  // Running alongside on the station side, drifting from front quarter to wheels.
  tracking: (time) => {
    cam.fov = portrait() ? 44 : 40
    cam.rate = 12
    cam.shake = 0.15
    cam.parallax = 0.3
    const k = THREE.MathUtils.smoothstep(time, 0, 3.2)
    eye(train.s + THREE.MathUtils.lerp(-7, 2, k), THREE.MathUtils.lerp(-8.5, -11, k), THREE.MathUtils.lerp(2.2, 3.6, k))
    aim(train.s + THREE.MathUtils.lerp(4, 7, k), 0, 2.5)
  },
  // High wide: the train glides into the glowing station.
  arrival: () => {
    cam.fov = 44
    cam.rate = 1.6
    cam.shake = 0
    cam.parallax = 0.5
    eye(STATION_STOP_S - 26, 9.5, 7.5)
    aim(STATION_STOP_S + 16, -3, 3.2)
  },
  // Hero close-up: Santa at the cab window, locomotive stretching away.
  station: () => {
    cam.fov = 34
    cam.rate = 1.8
    cam.shake = 0
    cam.parallax = 0.25
    // Santa stands at STATION_STOP_S + 8.95; keep him clear of the copy panel.
    if (portrait()) {
      eye(STATION_STOP_S + 7.6, -5.4, 3.9)
      aim(STATION_STOP_S + 9, -0.7, 3)
    } else {
      eye(STATION_STOP_S + 6.4, -5.4, 3.95)
      aim(STATION_STOP_S + 10, -0.7, 3.5)
    }
  },
  // Above the valley: the whole village as a living map.
  map: () => placeCamera(mapPose()),
  visit: () => placeCamera(visitPose(store().selected)),
  // Looking up at the Christmas star, with room below for the wish.
  wish: () => placeCamera(wishPose()),

  // Finale 1: up from the snow, then a slow drift over the waking village.
  rise: (time) => placeCamera(aerialPose(time)),
  // Finale 2: craning up the great tree as its lights climb.
  tree: (time) => {
    const t = treePlace()
    const k = THREE.MathUtils.smoothstep(time, 0, 4.8)
    eye(THREE.MathUtils.lerp(292, 284, k), THREE.MathUtils.lerp(17, 21, k), THREE.MathUtils.lerp(5, 25, k))
    cam.tx = t.x
    cam.ty = t.y + THREE.MathUtils.lerp(11, 18, k)
    cam.tz = t.z
    cam.fov = portrait() ? 44 : 46
    cam.rate = 6
    cam.parallax = 0.4
  },
  // Finale 3: beside the cab as the train runs through the village, Santa waving to us.
  greeting: (time) => {
    const k = THREE.MathUtils.smoothstep(time, 0, 4.6)
    cam.fov = portrait() ? 34 : 32
    cam.rate = 40
    cam.parallax = 0.25
    cam.shake = 0.1
    eye(train.s + THREE.MathUtils.lerp(6.6, 5, k), THREE.MathUtils.lerp(-4.7, -6.6, k), THREE.MathUtils.lerp(3.9, 4.2, k))
    aim(train.s + (portrait() ? 9.1 : 9.7), -0.6, 3.5)
  },
  // Finale 4: the whole valley, connected; then up into the night.
  together: (time) => {
    const k = THREE.MathUtils.smootherstep(time, 0, 8.5)
    const up = THREE.MathUtils.smoothstep(time, 7.4, 10)
    eye(THREE.MathUtils.lerp(196, 104, k), THREE.MathUtils.lerp(-4, 4, k), THREE.MathUtils.lerp(40, 74, k))
    // the village fills the lower frame; the closing line hangs in the sky above it
    aim(330, THREE.MathUtils.lerp(0, -4, k), (portrait() ? 10 : 34) + up * up * 130)
    cam.fov = portrait() ? 52 : 50
    cam.rate = 6
    cam.parallax = 0.6
    cam.shake = 0
  },
}

/** High over the valley, drifting slowly sideways. */
function aerialPose(time: number): Pose {
  const e = trackFrame(98, frame())
  const c = trackFrame(280, frame())
  const p = e.p.clone().addScaledVector(e.side, THREE.MathUtils.lerp(34, -16, THREE.MathUtils.smoothstep(time, 0, 15))).setY(86)
  return { p, t: c.p.clone().addScaledVector(c.side, -3).setY(0), fov: portrait() ? 50 : 46 }
}

/* ---- village cameras: poses, and a flight that eases between them ---- */

interface Pose {
  p: THREE.Vector3
  t: THREE.Vector3
  fov: number
}
const padOf = (id: DestinationId) => padSites().find((s) => s.id === id)!

/** How far the visitor has dragged the map (metres) and scrolled in (0–1). */
const roam = { x: 0, z: 0, zoom: 0 }
export function panMap(dx: number, dy: number) {
  const metres = (160 * (1 - roam.zoom * 0.5)) / window.innerHeight
  roam.x = THREE.MathUtils.clamp(roam.x - dx * metres, -70, 70)
  roam.z = THREE.MathUtils.clamp(roam.z + dy * metres * 1.4, -40, 90)
}
export function zoomMap(by: number) {
  roam.zoom = THREE.MathUtils.clamp(roam.zoom + by, 0, 1)
}
export function centreMap() {
  gsap.to(roam, { x: 0, z: 0, zoom: 0, duration: store().reducedMotion ? 0 : 0.9, ease: 'power2.out' })
}

function wishPose(): Pose {
  const { eye: p, star } = wishPlace()
  const t = star.clone()
  t.y -= portrait() ? 34 : 30
  return { p: p.clone(), t, fov: portrait() ? 36 : 46 }
}

function mapPose(): Pose {
  const site = padOf(store().selected)
  const e = trackFrame(MAP_EYE.s, frame())
  const p = e.p.clone().addScaledVector(e.side, MAP_EYE.off).setY(MAP_EYE.y)
  if (portrait()) {
    // Phones see one destination at a time, framed above the card.
    const dir = p.clone().setY(0).sub(new THREE.Vector3(site.x, 0, site.z)).normalize()
    return {
      p: new THREE.Vector3(site.x, site.y + 46, site.z).addScaledVector(dir, 74),
      t: new THREE.Vector3(site.x, site.y - 8, site.z),
      fov: 34,
    }
  }
  const aspect = window.innerWidth / window.innerHeight
  const a = trackFrame(258, frame())
  const t = a.p.clone().addScaledVector(a.side, -33 - Math.max(0, 1.69 - aspect) * 45).setY(0)
  // lean gently toward whatever is highlighted
  t.lerp(new THREE.Vector3(site.x, site.y, site.z), 0.06)
  // drag and scroll
  const ahead = t.clone().sub(p).setY(0).normalize()
  const move = new THREE.Vector3(-ahead.z, 0, ahead.x).multiplyScalar(roam.x).addScaledVector(ahead, roam.z)
  p.add(move)
  t.add(move)
  p.lerp(t, roam.zoom * 0.5)
  return { p, t, fov: 46 * THREE.MathUtils.clamp(1.75 / aspect, 1, 1.32) }
}

/** Local camera inside a plot: [eye, look, fov], landscape then portrait. */
type LocalView = [[number, number, number], [number, number, number], number]
const VIEW: { wide: LocalView; tall: LocalView } = { wide: [[-0.4, 3.9, 21.5], [-1.3, 3.4, 4], 40], tall: [[1.4, 4.6, 24.5], [1.6, -0.9, 5], 36] }
const CITY: { wide: LocalView; tall: LocalView } = { wide: [[-5, 19, 33], [-5.5, 4.2, 0], 41], tall: [[0, 26, 44], [0, -5, 0], 36] }

function visitPose(id: DestinationId): Pose {
  const s = padOf(id)
  const [e, l, fov] = (id === 'marketplace' ? CITY : VIEW)[portrait() ? 'tall' : 'wide']
  const world = (v: [number, number, number]) =>
    new THREE.Vector3(...v).applyAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw).add(new THREE.Vector3(s.x, s.y, s.z))
  return { p: world(e), t: world(l), fov }
}

const flight = { k: 1, arc: 0, from: { p: new THREE.Vector3(), t: new THREE.Vector3(), fov: 40 } as Pose }
function placeCamera(to: Pose) {
  const { k, arc, from } = flight
  cam.px = THREE.MathUtils.lerp(from.p.x, to.p.x, k)
  cam.py = THREE.MathUtils.lerp(from.p.y, to.p.y, k) + Math.sin(k * Math.PI) * arc
  cam.pz = THREE.MathUtils.lerp(from.p.z, to.p.z, k)
  // turn toward the goal early so the viewer sees where they are going
  const a = 1 - (1 - k) * (1 - k)
  cam.tx = THREE.MathUtils.lerp(from.t.x, to.t.x, a)
  cam.ty = THREE.MathUtils.lerp(from.t.y, to.t.y, a)
  cam.tz = THREE.MathUtils.lerp(from.t.z, to.t.z, a)
  cam.fov = THREE.MathUtils.lerp(from.fov, to.fov, k)
  cam.rate = k < 1 ? 7 : 3
  cam.shake = 0
  // brighter moonlight for the overview, back to night at eye level
  if (shot !== 'rise') stage.exposure = THREE.MathUtils.lerp(stage.exposure, shot === 'map' ? 1.7 : 1, 0.04)
  cam.parallax = shot === 'visit' ? 0.5 : 1
}

function fly(name: 'map' | 'visit' | 'wish' | 'rise', seconds: number, arc = 0) {
  pendingShot?.kill()
  if (store().reducedMotion) {
    flight.k = 1
    setShot(name, true)
    return
  }
  flight.from = { p: new THREE.Vector3(cam.px, cam.py, cam.pz), t: new THREE.Vector3(cam.tx, cam.ty, cam.tz), fov: cam.fov }
  flight.k = 0
  flight.arc = arc
  setShot(name)
  pendingShot = gsap.to(flight, { k: 1, duration: seconds, ease: 'power2.inOut' })
}

function setShot(name: ShotName, cut = false) {
  shot = name
  shotTime = 0
  if (name === 'static') {
    cam.rate = 3.2
    cam.shake = 0
    cam.parallax = 1
  } else SHOTS[name](0)
  if (cut) cam.cut++
}

/** Called once per frame by the CameraRig, before it reads `cam`. */
export function tickDirector(dt: number) {
  shotTime += dt
  if (shot !== 'static') SHOTS[shot](shotTime)
  tickSanta(dt)
  trackFrame(train.s, f1)
  mixer.setTrainDistance(Math.hypot(cam.px - f1.p.x, cam.py - 2, cam.pz - f1.p.z))
  if (store().phase === 'destination') {
    tickShow(dt)
    // The story plays by itself until the visitor takes over.
    const last = destinationById(store().selected).steps.length - 1
    if (autoPlay && show.step < last && show.t > (show.step + 1) * STEP_SECONDS) setStep(show.step + 1)
  }
}

const STEP_SECONDS = 5.2
let autoPlay = true
function setStep(i: number) {
  show.step = i
  store().setStep(i)
}

/* ------------------------------------------------------------------ */
/* Timelines                                                           */
/* ------------------------------------------------------------------ */

let master: gsap.core.Timeline | null = null
let pendingShot: gsap.core.Tween | null = null
let sayTimer: ReturnType<typeof setTimeout> | null = null

const store = () => useExperience.getState()
const MOOD: Partial<Record<Phase, Mood>> = { intro: 'title', journey: 'journey', station: 'village', map: 'village', destination: 'village', wish: 'wish', finale: 'dusk', reveal: 'reveal' }
const setPhase = (p: Phase) => {
  store().setPhase(p)
  const mood = MOOD[p]
  if (mood) score.setMood(mood)
}

function stopTimelines() {
  master?.kill()
  pendingShot?.kill()
}

function say(line: string | null, seconds = 3.6) {
  if (sayTimer) clearTimeout(sayTimer)
  store().setSantaSays(line)
  if (line) sayTimer = setTimeout(() => store().setSantaSays(null), seconds * 1000)
}

const lightsOn = { exposure: 1, stars: 1, snow: 1, mist: 1, track: 1, headlight: 1, village: 1 }

export function startIntro() {
  stopTimelines()
  say(null)
  Object.assign(cam, STATIC.start, { drift: 0 })
  setShot('static', true)
  Object.assign(stage, { exposure: 0, stars: 0, snow: 0, mist: 0, track: 0, headlight: 0, village: 0 })
  train.s = TRAIN_INTRO_S
  train.lights = 1
  Object.assign(santa, { look: 0.2, smile: 0.5, pointTarget: null, timer: 0 })
  setRest('idle')
  setPhase('intro')

  if (store().reducedMotion) {
    Object.assign(stage, lightsOn)
    Object.assign(cam, STATIC.hero)
    cam.cut++
    train.s = TRAIN_WAIT_S
    setPhase('ready')
    return
  }

  const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } })
  // 1. dark screen → 2. stars → 3. snow → 4. track & station → 5. distant train headlights
  tl.to(stage, { exposure: 1, duration: 4.6, ease: 'power2.in' }, 0.8)
    .to(stage, { stars: 1, duration: 3.6, ease: 'power1.inOut' }, 0.4)
    .to(stage, { village: 1, duration: 3 }, 2.2)
    .to(stage, { snow: 1, duration: 2.8 }, 1.8)
    .to(stage, { mist: 1, duration: 4 }, 2.2)
    .to(stage, { track: 1, duration: 3.6, ease: 'power1.inOut' }, 3.4)
    .to(stage, { headlight: 1, duration: 2.6, ease: 'power2.out' }, 5.6)
    .to(train, { s: TRAIN_WAIT_S, duration: 12, ease: 'power2.out' }, 5.6)
    .to(cam, { ...STATIC.hero, duration: 9.5, ease: 'power2.inOut' }, 0.2)
    .to(cam, { drift: 1, duration: 3 }, 6.5)
    .call(() => setPhase('ready'), [], 7.6)
  master = tl
}

export function skipIntro() {
  if (store().phase !== 'intro' || !master) return
  master.progress(1)
  setPhase('ready')
}

/** Everything that must be true once the train is standing at the platform. */
function settleAtStation() {
  Object.assign(stage, lightsOn)
  train.s = STATION_STOP_S
  Object.assign(santa, { look: 1, smile: 1, pointTarget: null })
  cam.drift = 0.35
  setPhase('station')
  setRest('idle')
  playGesture('wave', 6)
}

export function enterExperience() {
  if (store().phase !== 'ready') return
  stopTimelines()
  setPhase('journey')
  Object.assign(stage, lightsOn)
  Object.assign(santa, { look: 0.9, smile: 1 })

  if (store().reducedMotion) {
    settleAtStation()
    setShot('station', true)
    return
  }

  const RUN = 19
  trainAudio.whistle(1.5, 0.1)
  trainAudio.whistle(0.5, 2.0)

  const tl = gsap.timeline()
  // One continuous run: pull away, speed up past the camera, brake into the station.
  tl.to(train, { s: STATION_STOP_S, duration: RUN, ease: 'sine.inOut' }, 0.4)
    .to(cam, { drift: 0.25, duration: 1 }, 0)
    .call(() => setShot('trackside', true), [], 0.9)
    .call(() => setShot('tracking', true), [], RUN * 0.585)
    .call(() => playGesture('wave', 7), [], RUN * 0.59)
    .call(() => trainAudio.whistle(1.1), [], RUN * 0.7)
    // cut wide before the tracking camera would run in under the platform canopy
    .call(() => setShot('arrival', true), [], RUN * 0.735)
    .call(() => trainAudio.bell(3), [], RUN * 0.88)
    .call(() => trainAudio.hiss(), [], RUN * 0.97)
    .call(() => setShot('station'), [], RUN + 0.9)
    .call(settleAtStation, [], RUN + 2.4)
    .call(() => say('Ho ho ho! Merry Christmas!'), [], RUN + 3.4)
  master = tl
}

/** Jump straight to the platform. */
export function skipJourney() {
  if (store().phase !== 'journey') return
  stopTimelines()
  settleAtStation()
  setShot('station', true)
  trainAudio.bell(1)
}

/* ------------------------------------------------------------------ */
/* Santa interactions                                                  */
/* ------------------------------------------------------------------ */

const ROUTINE: { action: SantaAction; line: string }[] = [
  { action: 'present', line: 'I have a very special gift for you…' },
  { action: 'point', line: 'A whole world of connections awaits!' },
  { action: 'wave', line: 'Ho ho ho! Merry Christmas!' },
]
let routine = 0

/** World point down the valley that Santa gestures toward. */
function valleyPoint() {
  const f = trackFrame(STATION_STOP_S - 60, frame())
  return new THREE.Vector3(f.p.x - f.side.x * 18, 3, f.p.z - f.side.z * 18)
}

/** Click/tap on Santa (or the button equivalent): he answers with the next gesture. */
export function santaInteract() {
  if (store().phase === 'destination') {
    playGesture(routine++ % 2 ? 'present' : 'wave', 4)
    say(routine % 2 ? 'Ho ho ho! Merry Christmas!' : destinationById(store().selected).santa, 4)
    trainAudio.sparkle()
    return
  }
  if (store().phase !== 'station') return
  const r = ROUTINE[routine++ % ROUTINE.length]
  santa.pointTarget = r.action === 'point' ? valleyPoint() : null
  playGesture(r.action, 4)
  say(r.line, 4)
  trainAudio.sparkle()
}

/** Hovering or focusing the CTA makes Santa point the way. */
export function hintExplore() {
  if (store().phase !== 'station') return
  santa.pointTarget = valleyPoint()
  playGesture('point', 2.5)
}

/** EXPLORE THE WORLD: hand-off into the interactive village map. */
export function exploreWorld() {
  if (store().phase !== 'station') return
  stopTimelines()
  say(null)
  santa.pointTarget = valleyPoint()
  playGesture('point', 4)
  trainAudio.sparkle()
  trainAudio.whistle(0.9, 0.4)
  store().select(DESTINATIONS.find((d) => !store().visited.includes(d.id))?.id ?? DESTINATIONS[0].id)
  setPhase('map')
  if (store().reducedMotion) fly('map', 0)
  else pendingShot = gsap.delayedCall(0.9, () => fly('map', 4.2, 10))
}

/** Travel to a destination, from the map or straight from another one. */
export function visit(id: DestinationId) {
  const from = store().phase
  if (from !== 'map' && from !== 'destination' && from !== 'wish') return
  if (from === 'destination' && store().selected === id) return
  stopTimelines()
  say(null)
  store().select(id)
  setPhase('destination')
  resetShow()
  autoPlay = !store().reducedMotion
  setStep(0)
  Object.assign(santa, { look: 1, smile: 1, pointTarget: null })
  setRest('idle')
  trainAudio.sparkle()
  roam.x = roam.z = roam.zoom = 0
  const travel = store().reducedMotion ? 0 : from === 'map' ? 3.2 : 4
  show.t = travel ? -travel * 0.75 : 10
  fly('visit', travel, from === 'map' ? 0 : 30)
  master = gsap
    .timeline()
    .call(() => store().markVisited(id), [], Math.max(0.01, travel * 0.8))
    .call(() => playGesture('present', 5), [], travel + 0.01)
    .call(() => say(destinationById(id).santa, 4.5), [], travel + 0.3)
}

/** The visitor picks a story step (panel button or a city district). */
export function selectStep(i: number) {
  if (store().phase !== 'destination') return
  autoPlay = false
  setStep(i)
  if (store().reducedMotion) show.pos = i
  trainAudio.sparkle()
}

/** Open the gift beside the open destination. */
export function openGift() {
  const { phase, selected, gifts } = store()
  if (phase !== 'destination' || gifts.includes(selected)) return
  // Opening it counts as having arrived, even if the visitor is very quick.
  store().markVisited(selected)
  store().openGift(selected)
  playGesture('wave', 4)
  say(destinationById(selected).gift.line, 5)
  trainAudio.sparkle()
  trainAudio.bell(1, 0.25)
}

/** Step to the neighbouring place on the map. */
export function selectNeighbour(by: number) {
  const places = openPlaces(store())
  const i = places.findIndex((d) => d.id === store().selected)
  store().select(places[(i + by + places.length) % places.length].id)
}

/** Story step forward or back, clamped to the ends. */
export function nudgeStep(by: number) {
  const last = destinationById(store().selected).steps.length - 1
  const i = THREE.MathUtils.clamp(show.step + by, 0, last)
  if (i !== show.step) selectStep(i)
}

/** Travel to the Christmas star. */
export function goWish() {
  const from = store().phase
  if (from !== 'map' && from !== 'destination') return
  stopTimelines()
  say(null)
  store().setWishStage('writing')
  roam.x = roam.z = roam.zoom = 0
  setPhase('wish')
  trainAudio.sparkle()
  fly('wish', from === 'map' ? 3.6 : 4.2, from === 'map' ? 0 : 20)
}

/** Turn the words into light. They are kept in this browser tab and sent nowhere. */
export function sendWish(text: string) {
  const wish = text.replace(/\s+/g, ' ').trim().slice(0, WISH_LENGTH)
  if (!wish || store().phase !== 'wish' || store().wishStage === 'sending') return
  const done = () => {
    store().addWish(wish)
    store().setWishStage('sent')
    trainAudio.bell(1)
  }
  if (store().reducedMotion) return done()
  store().setWishStage('sending')
  trainAudio.sparkle()
  trainAudio.sparkle(2.6)
  pendingShot?.kill()
  flight.k = 1
  master = gsap.timeline().call(done, [], launchWish(wish))
}
export const newWish = () => store().setWishStage('writing')

export function backToMap() {
  if (store().phase !== 'destination' && store().phase !== 'wish') return
  stopTimelines()
  say(null)
  setPhase('map')
  fly('map', 3)
}

/* ------------------------------------------------------------------ */
/* The Grand Transformation                                             */
/* ------------------------------------------------------------------ */

/** Everything as the finale leaves it: lit, connected, and the train home again. */
function settleFinale() {
  Object.assign(stage, lightsOn)
  Object.assign(fin, { net: 1, flow: 1, tree: 1 })
  wake.uWave.value = WAVE_FULL
  wake.uRing.value = 0
  train.s = STATION_STOP_S
  train.lights = 1
  Object.assign(santa, { look: 1, smile: 1, pointTarget: null })
  setRest('idle')
  cam.drift = 0.35
  say(null)
  store().setFinale({ finaleLine: false })
}

/** Once all six places are visited: one continuous film, about 33 seconds, skippable. */
export function startFinale() {
  const from = store().phase
  if (!['map', 'destination', 'wish'].includes(from) || !allVisited(store().visited)) return
  stopTimelines()
  say(null)
  roam.x = roam.z = roam.zoom = 0
  store().setFinale({ finaleSeen: true, finaleLine: false })
  setPhase('finale')

  if (store().reducedMotion) {
    // No flights or waves: the finished village, the line, then the greeting.
    settleFinale()
    stage.exposure = 1.1
    fly('rise', 0)
    store().setFinale({ finaleLine: true })
    master = gsap.timeline().call(reveal, [], 8)
    return
  }

  Object.assign(santa, { look: 1, smile: 1, pointTarget: null })
  fin.burst = 99
  fly('rise', 6, 12)
  trainAudio.swell(4.6, 1.6)

  const tl = gsap.timeline()
  // 1. The camera rises, and the lights draw back toward the station.
  tl.to(stage, { exposure: 0.5, track: 0, village: 0, duration: 2.6, ease: 'sine.inOut' }, 0.2)
    .to(fin, { net: 0, flow: 0, tree: 0, duration: 1.6 }, 0)
    .to(train, { lights: 0, duration: 1.2 }, 0.4)
    .to(wake.uWave, { value: -14, duration: 2.8, ease: 'sine.in' }, 0.2)
    .set(train, { s: 448 }, 3.4) // unseen, in the dark, beyond the village
    // 2. A ring of light runs out across the snow and every building wakes.
    .call(() => score.setMood('finale'), [], 6.2)
    .call(() => trainAudio.bloom(), [], 6.2)
    .set(wake.uRing, { value: 1 }, 6.2)
    .to(wake.uWave, { value: WAVE_FULL, duration: 8, ease: 'sine.in' }, 6.2)
    .to(wake.uRing, { value: 0, duration: 2 }, 12.4)
    .to(stage, { exposure: 1.05, duration: 7, ease: 'sine.inOut' }, 6.4)
    .to(stage, { track: 1, village: 1, duration: 5, ease: 'sine.inOut' }, 6.6)
    // 3–4. Pathways draw themselves, golden light begins to travel.
    .to(fin, { net: 1, duration: 5.2, ease: 'sine.inOut' }, 8.8)
    .to(fin, { flow: 1, duration: 3 }, 10)
    .call(() => trainAudio.sparkle(), [], 9)
    .call(() => trainAudio.sparkle(), [], 10.6)
    // 6. The train sets off through the village…
    .set(train, { lights: 1 }, 11)
    .to(train, { s: 246, duration: 12.8, ease: 'none' }, 11.4)
    .to(train, { s: STATION_STOP_S, duration: 13.4, ease: 'power1.out' }, 24.2)
    // 5. …while the great tree lights from the ground up.
    .call(() => setShot('tree', true), [], 14.6)
    .to(stage, { exposure: 0.9, duration: 0.6 }, 14.6)
    .to(fin, { tree: 1, duration: 3, ease: 'power1.in' }, 14.8)
    .call(() => trainAudio.bloom(), [], 17.6)
    .set(fin, { burst: 0 }, 17.6)
    // 7. Santa waves from the cab as he passes.
    .call(() => playGesture('wave', 7), [], 18.6)
    .call(() => trainAudio.whistle(0.5), [], 18.9)
    .call(() => trainAudio.whistle(1.1), [], 19.7)
    .call(() => setShot('greeting', true), [], 19.2)
    .call(() => say('Merry Christmas!', 3), [], 20)
    // 8. One connected ecosystem.
    .call(() => setShot('together', true), [], 23.8)
    .to(stage, { exposure: 1.05, duration: 0.8 }, 23.8)
    .call(() => store().setFinale({ finaleLine: true }), [], 25)
    .call(reveal, [], 32.4)
  master = tl
}

/** The official brand reveal. The train finishes its run behind the curtain. */
export function reveal() {
  if (store().phase !== 'finale') return
  setPhase('reveal')
  store().setFinale({ finaleLine: false })
  trainAudio.bloom(1.5)
}

export function skipFinale() {
  if (store().phase !== 'finale') return
  stopTimelines()
  settleFinale()
  setShot('rise', true)
  reveal()
}

/** From the brand reveal back to the connected village. */
export function returnToVillage() {
  if (store().phase !== 'reveal') return
  stopTimelines()
  settleFinale()
  store().setFinale({ covered: false })
  flight.k = 1
  setPhase('map')
  setShot('map', true)
}

/** Replay the whole experience, with every gift wrapped again. */
export function restart() {
  stopTimelines()
  settleFinale()
  store().setFinale({ covered: false })
  store().resetProgress()
  Object.assign(fin, { net: 0, flow: 0, tree: 0 })
  replay()
}

/** Back from the map to the platform. */
export function returnToStation() {
  if (store().phase !== 'map') return
  stopTimelines()
  settleAtStation()
  setShot('station', store().reducedMotion)
}

/** Replay from the opening titles. */
export function replay() {
  routine = 0
  startIntro()
}

if (import.meta.env.DEV) {
  // Dev-only handle for visual QA from the browser console.
  ;(window as unknown as Record<string, unknown>).__arq = {
    stage, cam, train, santa, setShot, startIntro, skipIntro, enterExperience, skipJourney, santaInteract, exploreWorld, returnToStation, replay, visit, selectStep, backToMap, openGift, startFinale, skipFinale, reveal, returnToVillage, restart, fin, wake, mixer, score, trainAudio, flight, master: () => master, goWish, sendWish, panMap, zoomMap, show, store: useExperience,
  }
}
